// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {OrthographicViewport} from '@deck.gl/core';
import {createTileMatrixDeckAdapter, Tileset2D, type TileLoadProps} from '@deck.gl/geo-layers';
import {Tile2DLayer} from '@deck.gl/proposals/layers';
import type {TileMatrixSelectionGrid} from '@loaders.gl/tiles/tileset-2d';

const grid: TileMatrixSelectionGrid = {
  tileMatrixSet: {
    crs: 'EPSG:32631',
    matrices: [
      {
        id: 'overview',
        resolution: 4,
        origin: [100, 200],
        cornerOfOrigin: 'topLeft',
        tileSize: [2, 1],
        matrixSize: [2, 2]
      },
      {
        id: 'detail a',
        resolution: 2,
        origin: [100, 200],
        cornerOfOrigin: 'topLeft',
        tileSize: [2, 1],
        matrixSize: [4, 4],
        variableMatrixWidths: [{coalesce: 2, minTileRow: 0, maxTileRow: 3}]
      }
    ]
  }
};

const viewport = new OrthographicViewport({width: 100, height: 100});
const adapter = createTileMatrixDeckAdapter(grid, {
  cacheNamespace: 'orthophoto',
  getViewFrame: () => ({crs: 'EPSG:32631', extent: [100, 198, 108, 200], resolution: 2})
});

test('TileMatrix headers, source requests, URL templates and refinement retain native identity', async () => {
  const getTileData = vi.fn(async (_request: TileLoadProps) => []);
  const layer = new Tile2DLayer({
    data: '/{tileMatrix}/{y}/{x}',
    tilesetAdapter: adapter,
    getTileData
  });
  const tileset = new Tileset2D({
    adapter,
    getTileData: (request: TileLoadProps) => layer.getTileData(request)
  });

  try {
    tileset.update(viewport);
    const [tile] = tileset.selectedTiles!;
    const {index} = tile;
    expect(tileset.getTile({...index, x: 1}, true)).toBe(tile);
    await tile.data;
    expect(tile.boundingBox).toEqual([
      [100, 198],
      [108, 200]
    ]);

    expect(getTileData).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        index: {x: 0, y: 0, z: 1, tileMatrix: 'detail a'},
        id: JSON.stringify(['orthophoto', 'EPSG:32631', 'detail a', 0, 0]),
        bbox: {left: 100, bottom: 198, right: 108, top: 200},
        crs: 'EPSG:32631',
        tileSize: [2, 1],
        tileMatrix: 'detail a',
        url: '/detail%20a/0/0'
      })
    );
    const parent = tileset.getTile({x: 0, y: 0, z: 0, tileMatrix: 'overview'}, true);
    tileset.prepareTiles();
    expect(tile.parent).toBe(parent);
  } finally {
    tileset.finalize();
  }
});
