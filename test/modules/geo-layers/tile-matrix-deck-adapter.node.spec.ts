// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {OrthographicViewport, WebMercatorViewport} from '@deck.gl/core';
import {
  createTileMatrixDeckAdapter,
  Tileset2D,
  _Tile2DView as Tile2DView,
  _getURLFromTemplate as getURLFromTemplate,
  type TileLoadProps
} from '@deck.gl/geo-layers';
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
    adapter,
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

test('native minZoom skips a coarse unbounded view before enumerating finer tiles', () => {
  const nativeGrid: TileMatrixSelectionGrid = {
    tileMatrixSet: {
      crs: 'EPSG:3857',
      matrices: [64, 1].map((resolution, rank) => ({
        id: String(rank),
        resolution,
        origin: [0, 32768],
        cornerOfOrigin: 'topLeft',
        tileSize: [256, 256],
        matrixSize: rank ? [128, 128] : [2, 2]
      }))
    }
  };
  const frame = {crs: 'EPSG:3857', extent: [0, 0, 32768, 32768] as const, resolution: 64};
  const native = createTileMatrixDeckAdapter(nativeGrid, {
    cacheNamespace: 'ranks',
    getViewFrame: () => frame
  });
  const context = {
    viewState: new OrthographicViewport({width: 800, height: 800, zoom: -6}),
    tileSize: 256
  };
  expect(native.getTileIndices(context)).toHaveLength(4);
  expect(native.getTileIndices({...context, minZoom: 1})).toEqual([]);
  expect(native.getTileIndices({...context, minZoom: 1, extent: [0, 0, 256, 256]})).toHaveLength(1);
});

test('native bounds keep visible tiles pickable and use geographic outlines for request priority', () => {
  const viewState = new WebMercatorViewport({
    width: 800,
    height: 600,
    longitude: 2,
    latitude: 48,
    zoom: 10
  });
  const getViewFrame = vi.fn(() => ({
    crs: 'EPSG:32631',
    extent: [100, 198, 108, 200] as const,
    resolution: 2
  }));
  const native = createTileMatrixDeckAdapter(grid, {
    cacheNamespace: 'projected',
    getViewFrame,
    toLngLat: ([x, y]) => [2 + (x - 104) / 100, 48 + (y - 199) / 100]
  });
  const tileset = new Tileset2D({
    adapter: native,
    refinementStrategy: 'never',
    getTileData: () => null
  });
  const view = new Tile2DView(tileset);
  try {
    tileset.update(viewState);
    const [tile] = tileset.selectedTiles!;
    const pick = {x: 0, y: 0, width: 800, height: 600};
    expect(tileset.isTileVisible(tile, pick)).toBe(true);
    expect(tileset._getRequestPriority(tile)).toBe(0);
    expect(getViewFrame).toHaveBeenCalledTimes(1);
    view.update(viewState);
    expect(view.isTileVisible(tile, pick)).toBe(true);
    expect(getViewFrame).toHaveBeenCalledTimes(2);
    expect(() => getURLFromTemplate('/{tileMatrix}/{-y}/{x}', tile)).toThrow('require {y}');
  } finally {
    view.finalize();
    tileset.finalize();
  }
});

test('coverage and refinement stop when an adapter returns a parent at the same level', () => {
  const tileset = new Tileset2D({
    adapter: {...adapter, getParentIndex: index => index},
    lodStrategy: 'coverage',
    getTileData: () => null
  });
  const view = new Tile2DView(tileset);
  try {
    view.update(viewport);
    expect(view.selectedTiles).toHaveLength(1);
    expect(view.selectedTiles![0].parent).toBeNull();
    expect(tileset.tiles).toHaveLength(1);
  } finally {
    view.finalize();
    tileset.finalize();
  }
});
