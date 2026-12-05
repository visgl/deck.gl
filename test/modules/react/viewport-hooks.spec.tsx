// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The viewport hooks on the standalone root, with a real `Deck`. The map-root tests are in
// `fiber/dom/viewport-hooks.test.tsx`.
import {test, expect, vi} from 'vitest';
import React, {act, createRef, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MapView, type Deck, type MapViewState, type Viewport} from '@deck.gl/core';
import {DeckGL, useDeck, useViewport, useViewportListener} from '@deck.gl/react';

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

/** The camera the tests start from. */
const VIEW_STATE: MapViewState = {longitude: -122.45, latitude: 37.78, zoom: 12};
/** A main view and an inset in its top-right quarter. */
const VIEWS = [
  new MapView({id: 'main'}),
  new MapView({id: 'inset', x: '50%', width: '50%', height: '50%'})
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

test('useViewport follows a view, and re-renders only when its viewport changes', async () => {
  /** The two viewports on each render, as `id:value`. */
  const seen: {main: string | null; inset: string | null}[] = [];
  /** Records both views' viewports. */
  function Probe() {
    const main = useViewport();
    const inset = useViewport('inset');
    seen.push({
      main: main && `${main.id}:${main.zoom}`,
      inset: inset && `${inset.id}:${inset.width}`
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
    await vi.waitUntil(() => seen.at(-1)?.inset === 'inset:100', {timeout: 5000});
    expect(seen.at(-1)).toEqual({main: 'main:12', inset: 'inset:100'});

    // Redraws without a camera change keep the same viewports
    const renders = seen.length;
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(seen.length, 'no re-render while the camera stays still').toBe(renders);

    act(() => app.root.render(<App zoom={10} />));
    await vi.waitUntil(() => seen.at(-1)?.main === 'main:10', {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('useViewportListener gets each new viewport without re-rendering', async () => {
  /** How many times `Follower` rendered. */
  let renders = 0;
  /** The zoom of each viewport the listener got. */
  const zooms: number[] = [];
  /** Follows the main view's camera. */
  function Follower() {
    renders++;
    useViewportListener((viewport: Viewport) => zooms.push(viewport.zoom), 'main');
    return null;
  }
  /** Renders a controlled camera, so the test can move it. */
  function App({zoom}: {zoom: number}) {
    return (
      <DeckGL views={VIEWS} viewState={{...VIEW_STATE, zoom}} width={200} height={200}>
        <Follower />
      </DeckGL>
    );
  }
  const app = renderInto(<App zoom={12} />);
  try {
    await vi.waitUntil(() => zooms.includes(12), {timeout: 5000});
    const rendersBefore = renders;
    // Changing only the camera prop re-renders `App`, but `Follower` is told by the listener
    act(() => app.root.render(<App zoom={11} />));
    await vi.waitUntil(() => zooms.at(-1) === 11, {timeout: 3000});
    expect(renders - rendersBefore, 'one render, from the parent').toBeLessThanOrEqual(1);
    expect(new Set(zooms), 'only the two cameras').toEqual(new Set([12, 11]));
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('the hooks work in StrictMode', async () => {
  const ref = createRef<Deck>();
  /** What `useDeck` returned on each render. */
  const decks: (Deck | null)[] = [];
  /** The zoom `useViewport` returned on each render. */
  const zooms: (number | null)[] = [];
  /** The zoom of each viewport the listener got. */
  const followed: number[] = [];
  /** Reads all three hooks. */
  function Probe() {
    decks.push(useDeck());
    zooms.push(useViewport()?.zoom ?? null);
    useViewportListener(viewport => followed.push(viewport.zoom));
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
    expect(followed.at(-1)).toBe(11);
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});
