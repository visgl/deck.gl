// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, MapView} from '@deck.gl/core';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {expect, test} from 'vitest';
import {_Tile2DLayer as Tile2DLayer} from '@deck.gl/geo-layers';

/** Renders a Deck with a main view and a minimap, and resolves when the tile layer has loaded. */
async function renderTwoViews(props: {pickable: boolean; pickInMinimap: boolean}) {
  const parent = document.createElement('div');
  document.body.append(parent);
  const requestedViewIds = new Set<string>();
  let deck: Deck<any> | undefined;
  try {
    const layer = await new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The tile layer did not load')), 20000);
      deck = new Deck({
        parent,
        width: 256,
        height: 128,
        useDevicePixels: false,
        deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
        views: [
          new MapView({id: 'main', x: 0, width: '50%'}),
          new MapView({id: 'minimap', x: '50%', width: '50%'})
        ],
        initialViewState: {longitude: 0, latitude: 0, zoom: 1},
        // The app hides the tile layer in the minimap, except for picking when asked.
        layerFilter: ({layer: rootLayer, viewport, isPicking}) =>
          rootLayer.id !== 'tiles' || viewport.id === 'main' || (isPicking && props.pickInMinimap),
        layers: [
          new Tile2DLayer({
            id: 'tiles',
            data: 'https://example.com/{z}/{x}/{y}.json',
            pickable: props.pickable,
            getTileData: () => [],
            onViewportLoad: (_tiles, viewport) => requestedViewIds.add(viewport.id)
          })
        ],
        onError: error => reject(error),
        onAfterRender: () => {
          const tileLayer = (deck as any)?.layerManager.getLayers().find(l => l.id === 'tiles');
          if (tileLayer?.isLoaded) {
            clearTimeout(timer);
            resolve(tileLayer);
          }
        }
      });
    });
    return {viewIds: [...layer.state.tilesetViews.keys()].sort(), requestedViewIds};
  } finally {
    deck?.finalize();
    parent.remove();
  }
}

test('Tile2DLayer loads no tiles for a view where layerFilter hides it', async () => {
  const {viewIds, requestedViewIds} = await renderTwoViews({pickable: false, pickInMinimap: true});
  expect(viewIds).toEqual(['main']);
  expect([...requestedViewIds]).toEqual(['main']);
});

test('Tile2DLayer loads tiles for a view where layerFilter allows picking only', async () => {
  const {viewIds} = await renderTwoViews({pickable: true, pickInMinimap: true});
  expect(viewIds).toEqual(['main', 'minimap']);
});
