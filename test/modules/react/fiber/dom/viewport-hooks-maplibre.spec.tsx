// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The view hooks on the MapLibre root with a real map, overlaid and interleaved. The overlay
// draws when the map renders, so this checks that the hooks follow the map's frames.
import type {MapLibreOverlay} from '@deck.gl/maplibre';
import {Map as MapLibreMap} from 'maplibre-gl';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {describe, expect, test, vi} from 'vitest';

import {DeckGL} from '@deck.gl/react/dom/maplibre';
import {useDeck, useProjection, useViewState} from '@deck.gl/react/dom/viewport-hooks';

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

describe.each([false, true])('view hooks on a MapLibre map (interleaved: %s)', interleaved => {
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
      /** The zoom and the map center's pixel x on each render, as `zoom@x`. */
      const rendered: (string | null)[] = [];
      /** Reads the three hooks. */
      function Probe() {
        decks.push(useDeck<MapLibreOverlay>());
        const viewState = useViewState();
        const projection = useProjection();
        rendered.push(
          viewState &&
            projection &&
            `${viewState.zoom}@${Math.round(projection.project([-122.45, 37.78])[0])}`
        );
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

        // The canvas takes the map's 400px width after its first frame, which is a new viewport too
        await vi.waitFor(() => expect(rendered.at(-1)).toBe('12@200'), {timeout: 10_000});

        // Repaints with a still camera
        const renders = rendered.length;
        await waitForMapFrames(map, 5);
        expect(rendered.length, 'no re-render').toBe(renders);

        // A camera move
        map.jumpTo({zoom: 13});
        await vi.waitFor(() => expect(rendered.at(-1)).toBe('13@200'), {timeout: 10_000});
      } finally {
        await act(async () => reactRoot.unmount());
        map.remove();
        container.remove();
      }
    },
    45_000
  );
});
