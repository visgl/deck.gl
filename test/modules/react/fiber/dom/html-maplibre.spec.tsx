// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// `<Html>` on the MapLibre root with a real map, overlaid and interleaved.
import {Map as MapLibreMap} from 'maplibre-gl';
import {act, StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {describe, expect, test, vi} from 'vitest';

import {Html} from '@deck.gl/react/dom/html';
import {DeckGL} from '@deck.gl/react/dom/maplibre';

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

const webglTest = navigator.userAgent.includes('jsdom') ? test.skip : test;

/** Where the map starts, and where the marker is pinned. */
const CENTER: [number, number] = [-122.45, 37.78];

/** Resolves once `map` has loaded its style. */
function waitForMapLoad(map: MapLibreMap): Promise<void> {
  if (map.loaded()) {
    return Promise.resolve();
  }
  return new Promise(resolve => map.once('load', () => resolve()));
}

describe.each([false, true])('Html on a MapLibre map (interleaved: %s)', interleaved => {
  webglTest(
    'pins content to a position and moves it with the map, in StrictMode',
    async () => {
      const container = document.createElement('div');
      Object.assign(container.style, {height: '300px', width: '400px'});
      document.body.append(container);
      const map = new MapLibreMap({
        attributionControl: false,
        center: CENTER,
        container,
        style: {layers: [{id: 'background', type: 'background'}], sources: {}, version: 8},
        zoom: 12
      });
      await waitForMapLoad(map);

      const reactRoot = createRoot(document.createElement('div'));
      /** The marker's host element, once it is in the page. */
      const host = () =>
        document.querySelector('#marker')?.closest<HTMLElement>('[data-deck-html]') ?? null;
      /** The marker's position over the map, from its transform. */
      const markerX = () =>
        Number(/translate3d\(([-\d.]+)px/.exec(host()?.style.transform ?? '')?.[1]);
      try {
        await act(async () => {
          reactRoot.render(
            <StrictMode>
              <DeckGL map={map} interleaved={interleaved}>
                <Html position={CENTER} center>
                  <i id="marker" />
                </Html>
              </DeckGL>
            </StrictMode>
          );
        });
        // The map's center is the middle of the 400 x 300 map
        await vi.waitFor(() => expect(markerX()).toBeCloseTo(200, 0), {timeout: 10_000});
        expect(
          document.querySelectorAll('#marker'),
          'one marker after the StrictMode replay'
        ).toHaveLength(1);
        expect(host()!.hidden).toBe(false);

        // Panning the map east moves the marker west, in the frame the map draws
        map.jumpTo({center: [CENTER[0] + 0.01, CENTER[1]]});
        await vi.waitFor(() => expect(markerX()).toBeLessThan(190), {timeout: 10_000});
      } finally {
        await act(async () => reactRoot.unmount());
        await vi.waitFor(() => expect(document.querySelector('#marker')).toBeNull());
        map.remove();
        container.remove();
      }
    },
    45_000
  );
});
