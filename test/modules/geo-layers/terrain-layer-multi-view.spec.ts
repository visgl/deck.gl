// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, MapView, OrbitView} from '@deck.gl/core';
import {TerrainLayer} from '@deck.gl/geo-layers';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {expect, test, vi} from 'vitest';

test('TerrainLayer builds tile meshes for the view it is drawn in', async () => {
  const requestedBounds: number[][] = [];
  const loadTerrain = vi
    .spyOn(TerrainLayer.prototype, 'loadTerrain')
    .mockImplementation(({bounds}) => {
      requestedBounds.push([...bounds]);
      // Never resolve, so no mesh is built
      return new Promise(() => {});
    });
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  let deck: Deck | null = null;

  try {
    deck = new Deck({
      parent,
      width: 128,
      height: 128,
      useDevicePixels: false,
      deviceProps: {adapters: [webgl2Adapter], _reuseDevices: false},
      // The OrbitView is drawn last, but the terrain is drawn only in the MapView
      views: [
        new MapView({id: 'map', width: '50%'}),
        new OrbitView({id: 'orbit', x: '50%', width: '50%'})
      ],
      initialViewState: {
        map: {longitude: 0, latitude: 0, zoom: 1},
        orbit: {target: [0, 0, 0], zoom: 0}
      },
      layerFilter: ({layer, viewport}) => layer.id !== 'terrain' || viewport.id === 'map',
      layers: [
        new TerrainLayer({
          id: 'terrain',
          elevationData: 'terrain/{z}/{x}/{y}.png',
          maxRequests: 0
        })
      ]
    });

    await vi.waitFor(() => expect(requestedBounds.length).toBeGreaterThan(0), {timeout: 5000});
    for (const bounds of requestedBounds) {
      // An OrbitView viewport would give NaN bounds for the geographic tile
      for (const value of bounds) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  } finally {
    loadTerrain.mockRestore();
    deck?.finalize();
    parent.remove();
  }
});
