// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Deck} from '@deck.gl/core';
import type {ToggleWidget as DeckToggleWidget} from '@deck.gl/widgets';
import {act, Activity, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test as baseTest} from 'vitest';

import {DeckGL} from '@deck.gl/react/dom/index';
import {ToggleWidget} from '@deck.gl/react/wrappers/widgets';

/** `Activity` arrived in React 19.2; CI's React 19.0 job skips these tests. */
const test = baseTest.skipIf(!Activity);

const webglTest = navigator.userAgent.includes('jsdom') ? test.skip : test;

const INITIAL_VIEW_STATE = {latitude: 37.78, longitude: -122.45, zoom: 12};
const MOVED_LONGITUDE = -100;

// Tells React this test drives updates with `act`, so it does not warn about it.
(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
/** Every instance `onDeckChange` reported, `null` included, in order. */
let reported: (Deck | null)[];

beforeEach(() => {
  container = document.createElement('div');
  Object.assign(container.style, {height: '300px', position: 'relative', width: '400px'});
  document.body.append(container);
  root = createRoot(container);
  reported = [];
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function waitFor(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 240 && !condition(); frame++) {
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  expect(condition()).toBe(true);
}

function isFinalized(deck: Deck): boolean {
  return (deck as unknown as {layerManager: unknown}).layerManager === null;
}

/** Moves the camera as the controller would, through Deck's view state callback. */
function panTo(deck: Deck, longitude: number): void {
  const viewId = deck.getViewports()[0].id;
  (
    deck as unknown as {
      _onViewStateChange: (params: Record<string, unknown>) => void;
    }
  )._onViewStateChange({
    viewId,
    viewState: {...INITIAL_VIEW_STATE, longitude},
    interactionState: {}
  });
}

function getLongitude(deck: Deck): number | undefined {
  return (deck.getViewports()[0] as unknown as {longitude?: number} | undefined)?.longitude;
}

/** The toggle widget that Deck shows, which keeps its state across props updates. */
function getToggle(deck: Deck): DeckToggleWidget | undefined {
  const {widgetManager} = deck as unknown as {widgetManager: {getWidgets: () => unknown[]}};
  return widgetManager.getWidgets().find(widget => (widget as DeckToggleWidget).id === 'toggle') as
    | DeckToggleWidget
    | undefined;
}

/** The distinct instances `onDeckChange` reported, without `null`. */
function reportedDecks(): Deck[] {
  return [...new Set(reported.filter((deck): deck is Deck => Boolean(deck)))];
}

function render(
  mode: 'visible' | 'hidden',
  initialViewState = INITIAL_VIEW_STATE,
  sibling?: ReactNode
): Promise<void> {
  return act(async () =>
    root.render(
      <>
        <Activity mode={mode}>
          <DeckGL
            initialViewState={initialViewState}
            controller
            onDeckChange={deck => reported.push(deck as Deck | null)}
          >
            <ToggleWidget id="toggle" initialChecked={false} />
          </DeckGL>
        </Activity>
        {sibling}
      </>
    )
  );
}

/** Mounts, pans the camera and checks the toggle, then returns the live Deck. */
async function mountAndInteract(): Promise<Deck> {
  await render('visible');
  const deck = reported[0];
  if (!deck) {
    throw new Error('Expected a Deck');
  }
  await waitFor(() => Boolean(deck.isInitialized && deck.getViewports().length && getToggle(deck)));
  panTo(deck, MOVED_LONGITUDE);
  (getToggle(deck) as unknown as {_toggle: () => void})._toggle();
  expect(getToggle(deck)?.checked).toBe(true);
  await waitFor(() => getLongitude(deck) === MOVED_LONGITUDE);
  return deck;
}

webglTest('DeckGL keeps its Deck while an Activity hides it (#9983)', async () => {
  const deck = await mountAndInteract();

  await render('hidden');
  expect(isFinalized(deck)).toBe(false);
  expect(container.querySelectorAll('canvas')).toHaveLength(1);

  await render('visible');
  await waitFor(() => deck.getViewports().length > 0);
  expect(reportedDecks()).toEqual([deck]);
  expect(reported).not.toContain(null);
  expect(isFinalized(deck)).toBe(false);
  // State that deck.gl keeps rather than the app: the uncontrolled camera and widget state
  expect(getLongitude(deck)).toBeCloseTo(MOVED_LONGITUDE);
  expect(getToggle(deck)?.checked).toBe(true);
});

webglTest('DeckGL follows a new initialViewState given while an Activity hides it', async () => {
  const deck = await mountAndInteract();
  const longitude = -80;

  await render('hidden');
  await render('visible', {...INITIAL_VIEW_STATE, longitude});
  await waitFor(() => getLongitude(deck) === longitude);
  expect(reportedDecks()).toEqual([deck]);
});

webglTest('DeckGL releases its Deck when it unmounts while an Activity hides it', async () => {
  const deck = await mountAndInteract();

  await render('hidden');
  await act(async () => root.render(null));
  await waitFor(() => isFinalized(deck));
  expect(reported[reported.length - 1]).toBe(null);
  expect(reportedDecks()).toEqual([deck]);
});

webglTest('DeckGL releases its Deck before a remounted DeckGL reports a new one', async () => {
  const deck = await mountAndInteract();

  // A new `key` mounts a new `DeckGL` in the same commit that unmounts the old one
  await act(async () =>
    root.render(
      <DeckGL
        key="new"
        initialViewState={INITIAL_VIEW_STATE}
        onDeckChange={instance => reported.push(instance as Deck | null)}
      />
    )
  );
  const released = reported.indexOf(null);
  expect(released).toBeGreaterThan(0);
  expect(reported.slice(0, released).every(instance => instance === deck)).toBe(true);
  expect(reportedDecks()).toHaveLength(2);
  const [, next] = reportedDecks();
  expect(reported.slice(released + 1).every(instance => instance === next)).toBe(true);
  expect(isFinalized(deck)).toBe(true);
});

webglTest('DeckGL reports null once when shown again with a supplied canvas', async () => {
  const deck = await mountAndInteract();
  await render('hidden');

  const canvas = document.createElement('canvas');
  container.append(canvas);
  await act(async () =>
    root.render(
      <Activity mode="visible">
        <DeckGL
          canvas={canvas}
          initialViewState={INITIAL_VIEW_STATE}
          onDeckChange={instance => reported.push(instance as Deck | null)}
        />
      </Activity>
    )
  );
  await waitFor(() => isFinalized(deck));
  expect(reported.filter(instance => instance === null)).toHaveLength(1);
  expect(reportedDecks()).toHaveLength(2);
});

webglTest('DeckGL releases its Deck when it unmounts in a shadow root while hidden', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const shadowContainer = document.createElement('div');
  Object.assign(shadowContainer.style, {height: '300px', position: 'relative', width: '400px'});
  host.attachShadow({mode: 'open'}).append(shadowContainer);
  const shadowRoot = createRoot(shadowContainer);
  const app = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <DeckGL
        initialViewState={INITIAL_VIEW_STATE}
        onDeckChange={instance => reported.push(instance as Deck | null)}
      />
    </Activity>
  );
  try {
    await act(async () => shadowRoot.render(app('visible')));
    const deck = reported[0];
    if (!deck) {
      throw new Error('Expected a Deck');
    }
    await waitFor(() => deck.isInitialized);
    await act(async () => shadowRoot.render(app('hidden')));
    expect(isFinalized(deck)).toBe(false);

    await act(async () => shadowRoot.render(null));
    await waitFor(() => isFinalized(deck));
    expect(reported[reported.length - 1]).toBe(null);
  } finally {
    act(() => shadowRoot.unmount());
    host.remove();
  }
});
