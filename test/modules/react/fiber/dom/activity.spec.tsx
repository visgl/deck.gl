// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Deck} from '@deck.gl/core';
import {act, Activity} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {expect, test} from 'vitest';

import {DeckGL} from '@deck.gl/react/dom/index';

const webglTest = navigator.userAgent.includes('jsdom') ? test.skip : test;

const INITIAL_VIEW_STATE = {latitude: 37.78, longitude: -122.45, zoom: 12};
const MOVED_LONGITUDE = -100;

// Tells React this test drives updates with `act`, so it does not warn about it.
(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

function createContainer(): HTMLDivElement {
  const container = document.createElement('div');
  Object.assign(container.style, {height: '300px', position: 'relative', width: '400px'});
  document.body.append(container);
  return container;
}

async function waitFor(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 240 && !condition(); frame++) {
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  expect(condition()).toBe(true);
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

function renderInActivity(
  root: Root,
  mode: 'visible' | 'hidden',
  initialViewState: typeof INITIAL_VIEW_STATE,
  onDeckChange: (deck: Deck | null) => void
): void {
  root.render(
    <Activity mode={mode}>
      <DeckGL initialViewState={initialViewState} controller onDeckChange={onDeckChange} />
    </Activity>
  );
}

async function showAfterPan(initialViewStateWhenShown?: typeof INITIAL_VIEW_STATE) {
  const container = createContainer();
  const root = createRoot(container);
  const decks: Deck[] = [];
  const onDeckChange = (deck: Deck | null) => {
    if (deck && !decks.includes(deck)) decks.push(deck);
  };
  try {
    await act(async () => renderInActivity(root, 'visible', INITIAL_VIEW_STATE, onDeckChange));
    await waitFor(() => Boolean(decks[0]?.isInitialized && decks[0].getViewports().length));
    panTo(decks[0], MOVED_LONGITUDE);
    await waitFor(() => getLongitude(decks[0]) === MOVED_LONGITUDE);

    await act(async () => renderInActivity(root, 'hidden', INITIAL_VIEW_STATE, onDeckChange));
    const shownViewState = initialViewStateWhenShown ?? INITIAL_VIEW_STATE;
    await act(async () => renderInActivity(root, 'visible', shownViewState, onDeckChange));
    const shownDeck = () => decks[decks.length - 1];
    await waitFor(() => Boolean(shownDeck().isInitialized && shownDeck().getViewports().length));
    return getLongitude(shownDeck());
  } finally {
    act(() => root.unmount());
    container.remove();
  }
}

webglTest('DeckGL keeps its camera when an Activity hides and shows it (#9983)', async () => {
  expect(await showAfterPan()).toBeCloseTo(MOVED_LONGITUDE);
});

webglTest('DeckGL follows a new initialViewState given while an Activity hides it', async () => {
  const longitude = -80;
  expect(await showAfterPan({...INITIAL_VIEW_STATE, longitude})).toBeCloseTo(longitude);
});
