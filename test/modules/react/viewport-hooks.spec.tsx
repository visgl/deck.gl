// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The viewport hooks on the standalone root, with a real `Deck`. The map-root tests are in
// `fiber/dom/viewport-hooks.test.tsx`.
import {test, expect, vi} from 'vitest';
import React, {act, createRef, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MapView, type Deck, type MapViewState} from '@deck.gl/core';
import {DeckGL, useDeck, useProjection, useViewState} from '@deck.gl/react';

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

/** The camera the tests start from. */
const VIEW_STATE: MapViewState = {longitude: -122.45, latitude: 37.78, zoom: 12};
/** A main view and an inset in its top-right quarter, which follows the main camera at zoom 8. */
const VIEWS = [
  new MapView({id: 'main'}),
  new MapView({
    id: 'inset',
    x: '50%',
    width: '50%',
    height: '50%',
    viewState: {id: 'main', zoom: 8}
  })
];

/** Renders `element` into a new React root on a container in the document. */
function renderInto(element: ReactNode): {container: HTMLDivElement; root: Root} {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {container, root};
}

test('useDeck returns the Deck once it exists', async () => {
  /** Receives the root's `Deck`. */
  const ref = createRef<Deck>();
  /** What `useDeck` returned on each render. */
  const seen: (Deck | null)[] = [];
  /** Records what `useDeck` returns. */
  function Probe() {
    seen.push(useDeck());
    return null;
  }
  const app = renderInto(
    <DeckGL ref={ref} initialViewState={VIEW_STATE} width={200} height={200}>
      <Probe />
    </DeckGL>
  );
  try {
    expect(seen[0], 'null before deck.gl renders').toBe(null);
    await vi.waitUntil(() => seen.at(-1), {timeout: 5000});
    expect(seen.at(-1)).toBe(ref.current);
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('useViewState and useProjection follow a view, and re-render only when it changes', async () => {
  /** What the hooks returned on each render. */
  const seen: {main: number | null; inset: number | null; insetCenter: string | null}[] = [];
  /** Records both views' zoom, and where the camera's center is in the inset. */
  function Probe() {
    const main = useViewState();
    const inset = useViewState('inset');
    const insetProjection = useProjection('inset');
    seen.push({
      main: main && main.zoom,
      inset: inset && inset.zoom,
      insetCenter:
        insetProjection &&
        String(insetProjection.project([VIEW_STATE.longitude, VIEW_STATE.latitude]).map(Math.round))
    });
    return null;
  }
  /** Renders a controlled camera, so the test can move it. */
  function App({zoom}: {zoom: number}) {
    return (
      <DeckGL views={VIEWS} viewState={{...VIEW_STATE, zoom}} width={200} height={200}>
        <Probe />
      </DeckGL>
    );
  }
  const app = renderInto(<App zoom={12} />);
  try {
    // The canvas starts at its default size, then fills the 200px root: a resize re-renders too
    await vi.waitUntil(() => seen.at(-1)?.insetCenter === '50,50', {timeout: 5000});
    expect(seen.at(-1), "the inset's own zoom").toEqual({main: 12, inset: 8, insetCenter: '50,50'});

    // Redraws without a camera change keep the same viewports
    const renders = seen.length;
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(seen.length, 'no re-render while the camera stays still').toBe(renders);

    act(() => app.root.render(<App zoom={10} />));
    await vi.waitUntil(() => seen.at(-1)?.main === 10, {timeout: 3000});
    expect(seen.at(-1)?.inset).toBe(8);
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('the hooks work in StrictMode', async () => {
  const ref = createRef<Deck>();
  /** What `useDeck` returned on each render. */
  const decks: (Deck | null)[] = [];
  /** The zoom `useViewState` returned on each render. */
  const zooms: (number | null)[] = [];
  /** Reads both hooks. */
  function Probe() {
    decks.push(useDeck());
    zooms.push(useViewState()?.zoom ?? null);
    return null;
  }
  /** Renders a controlled camera in StrictMode. */
  function App({zoom}: {zoom: number}) {
    return (
      <React.StrictMode>
        <DeckGL ref={ref} viewState={{...VIEW_STATE, zoom}} width={200} height={200}>
          <Probe />
        </DeckGL>
      </React.StrictMode>
    );
  }
  const app = renderInto(<App zoom={12} />);
  try {
    await vi.waitUntil(() => zooms.at(-1) === 12, {timeout: 5000});
    expect(decks.at(-1), 'the Deck that the root kept').toBe(ref.current);
    act(() => app.root.render(<App zoom={11} />));
    await vi.waitUntil(() => zooms.at(-1) === 11, {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});
