// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {Deck, LinearInterpolator} from '@deck.gl/core';
import type {DeckProps} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {device} from '@deck.gl/test-utils/vitest';
import {sleep} from './async-iterator-test-utils';

const TRANSITION_DURATION = 500;
const VIEW_STATE = {longitude: 0, latitude: 0, zoom: 1};

const renderedDecks = new Set<Deck<any>>();

function createDeck(props: DeckProps = {}) {
  const deck: Deck<any> = new Deck({
    device,
    width: 1,
    height: 1,
    initialViewState: VIEW_STATE,
    onAfterRender: () => renderedDecks.add(deck),
    ...props
  });
  return deck;
}

function createLayer(props = {}) {
  return new ScatterplotLayer({
    id: 'points',
    data: [{position: [0, 0]}],
    getPosition: d => d.position,
    ...props
  });
}

/** Polls about once per animation frame for up to two seconds */
async function waitFor(predicate: () => boolean, description: string) {
  for (let frame = 0; frame < 120 && !predicate(); frame++) {
    await sleep(16);
  }
  expect(predicate(), description).toBe(true);
}

/** Waits for a transition to start and then finish */
async function expectTransition(deck: Deck<any>, startTransition: () => void) {
  await waitFor(
    () => renderedDecks.has(deck) && !deck.needsRedraw({clearRedrawFlags: false}),
    'deck rendered and idle before transition'
  );
  expect(deck.hasActiveTransitions(), 'no transition before the change').toBe(false);
  startTransition();
  await waitFor(() => deck.hasActiveTransitions(), 'transition started');
  await waitFor(() => !deck.hasActiveTransitions(), 'transition finished');
}

test('Deck#hasActiveTransitions is false without a Deck or transitions', async () => {
  const deck = createDeck({layers: [createLayer()]});
  expect(deck.hasActiveTransitions(), 'before initialization').toBe(false);
  await waitFor(() => deck.isInitialized, 'deck initialized');
  expect(deck.hasActiveTransitions()).toBe(false);
  deck.finalize();
  expect(deck.hasActiveTransitions(), 'after finalization').toBe(false);
});

test('Deck#hasActiveTransitions detects layer prop transitions', async () => {
  const transitions = {opacity: TRANSITION_DURATION};
  const deck = createDeck({layers: [createLayer({opacity: 1, transitions})]});
  await expectTransition(deck, () =>
    deck.setProps({layers: [createLayer({opacity: 0.5, transitions})]})
  );
  deck.finalize();
});

test('Deck#hasActiveTransitions detects attribute transitions', async () => {
  const transitions = {getRadius: TRANSITION_DURATION};
  const deck = createDeck({layers: [createLayer({getRadius: 1, transitions})]});
  await expectTransition(deck, () =>
    deck.setProps({layers: [createLayer({getRadius: 10, transitions})]})
  );
  deck.finalize();
});

test('Deck#hasActiveTransitions detects view state transitions', async () => {
  const deck = createDeck({controller: true, layers: [createLayer()]});
  await expectTransition(deck, () =>
    deck.setProps({
      initialViewState: {
        ...VIEW_STATE,
        longitude: 10,
        transitionDuration: TRANSITION_DURATION,
        transitionInterpolator: new LinearInterpolator()
      }
    })
  );
  deck.finalize();
});

/** Creates a Deck that counts the frames an app could capture, using the check in the docs. */
function createCaptureDeck(props: DeckProps = {}) {
  const captures = {count: 0};
  const deck: Deck<any> = createDeck({
    ...props,
    onAfterRender: () => {
      const isLoaded = deck.props.layers.flat().every((layer: any) => layer.isLoaded);
      if (isLoaded && !deck.hasActiveTransitions() && !deck.needsRedraw()) {
        captures.count++;
      }
    }
  });
  return {deck, captures};
}

test('Deck#hasActiveTransitions check in onAfterRender waits for async data', async () => {
  let resolveData!: (data: {position: number[]}[]) => void;
  const data = new Promise<{position: number[]}[]>(resolve => {
    resolveData = resolve;
  });
  const {deck, captures} = createCaptureDeck({layers: [createLayer({data})]});
  await waitFor(() => deck.isInitialized, 'deck initialized');
  deck.redraw('test');
  await sleep(100);
  expect(captures.count, 'no capture while data loads').toBe(0);
  resolveData([{position: [0, 0]}]);
  await waitFor(() => captures.count > 0, 'captured after data loads');
  expect((deck.props.layers as any[])[0].getNumInstances()).toBe(1);
  deck.finalize();
});

test.each([
  ['layer prop', {opacity: 1}, {opacity: 0.5}, {opacity: 300}],
  ['attribute', {getRadius: 1}, {getRadius: 10}, {getRadius: 300}]
])(
  'Deck#hasActiveTransitions check in onAfterRender waits for %s transitions',
  async (_name, before, after, transitions) => {
    const {deck, captures} = createCaptureDeck({layers: [createLayer({...before, transitions})]});
    await waitFor(() => captures.count > 0, 'first frame captured');
    captures.count = 0;
    deck.setProps({layers: [createLayer({...after, transitions})]});
    await waitFor(() => deck.hasActiveTransitions(), 'transition started');
    expect(captures.count, 'no capture before the transition').toBe(0);
    while (deck.hasActiveTransitions()) {
      expect(captures.count, 'no capture during the transition').toBe(0);
      await sleep(16);
    }
    await waitFor(() => captures.count > 0, 'last frame captured');
    deck.finalize();
  }
);
