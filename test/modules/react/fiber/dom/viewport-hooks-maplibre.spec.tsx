// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The viewport hooks on the MapLibre root with a real map, overlaid and interleaved. The overlay
// draws when the map renders, so this checks that the hooks follow the map's frames.
import type {Viewport} from '@deck.gl/core';
import type {MapLibreOverlay} from '@deck.gl/maplibre';
import {Map as MapLibreMap} from 'maplibre-gl';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {describe, expect, test, vi} from 'vitest';

import {DeckGL} from '@deck.gl/react/dom/maplibre';
import {useDeck, useViewport, useViewportListener} from '@deck.gl/react/dom/viewport-hooks';

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

const webglTest = navigator.userAgent.includes('jsdom') ? test.skip : test;

/** Resolves once `map` has loaded its style. */
function waitForMapLoad(map: MapLibreMap): Promise<void> {
  if (map.loaded()) {
    return Promise.resolve();
  }
  return new Promise(resolve => map.once('load', () => resolve()));
}

/** Resolves after the map has drawn `count` more frames. */
async function waitForMapFrames(map: MapLibreMap, count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    await new Promise<void>(resolve => {
      map.once('render', () => resolve());
      map.triggerRepaint();
    });
  }
}

describe.each([false, true])('viewport hooks on a MapLibre map (interleaved: %s)', interleaved => {
  webglTest(
    'follow the map camera, and stay still while it does',
    async () => {
      const container = document.createElement('div');
      Object.assign(container.style, {height: '300px', width: '400px'});
      document.body.append(container);
      const map = new MapLibreMap({
        attributionControl: false,
        center: [-122.45, 37.78],
        container,
        style: {layers: [{id: 'background', type: 'background'}], sources: {}, version: 8},
        zoom: 12
      });
      await waitForMapLoad(map);

      /** The instance `onDeckChange` reported. */
      let overlay: MapLibreOverlay | null = null;
      /** What `useDeck` returned on each render. */
      const decks: unknown[] = [];
      /** The viewport `useViewport` returned on each render, as `zoom@width`. */
      const rendered: (string | null)[] = [];
      /** The zoom of each viewport the listener got. */
      const followed: number[] = [];
      /** Reads all three hooks. */
      function Probe() {
        decks.push(useDeck<MapLibreOverlay>());
        const viewport = useViewport();
        rendered.push(viewport && `${viewport.zoom}@${viewport.width}`);
        useViewportListener((viewport: Viewport) => followed.push(viewport.zoom));
        return null;
      }

      const reactRoot = createRoot(document.createElement('div'));
      try {
        await act(async () => {
          reactRoot.render(
            <DeckGL
              map={map}
              interleaved={interleaved}
              onDeckChange={instance => {
                overlay = instance;
              }}
            >
              <Probe />
            </DeckGL>
          );
        });
        expect(decks.at(-1), 'the overlay').toBe(overlay);

        // The canvas takes the map's size after its first frame, which is a new viewport too
        await vi.waitFor(() => expect(rendered.at(-1)).toBe('12@400'), {timeout: 10_000});
        expect(followed.at(-1)).toBe(12);

        // Repaints with a still camera
        const renders = rendered.length;
        const calls = followed.length;
        await waitForMapFrames(map, 5);
        expect(rendered.length, 'no re-render').toBe(renders);
        expect(followed.length, 'no listener call').toBe(calls);

        // A camera move
        map.jumpTo({zoom: 13});
        await vi.waitFor(() => expect(rendered.at(-1)).toBe('13@400'), {timeout: 10_000});
        expect(followed.at(-1)).toBe(13);
        // Once from the frame, and once after the re-render `useViewport` causes in this component
        expect(followed.filter(zoom => zoom === 13).length).toBeLessThanOrEqual(2);
      } finally {
        await act(async () => reactRoot.unmount());
        map.remove();
        container.remove();
      }
    },
    45_000
  );
});
