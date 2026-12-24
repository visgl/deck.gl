// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {OrthographicViewport, WebMercatorViewport} from '@deck.gl/core';
import {
  _createTileMatrixDeckAdapter as createTileMatrixDeckAdapter,
  _Tile2DLayer as Tile2DLayer,
  _getURLFromTemplate as getURLFromTemplate
} from '@deck.gl/geo-layers';
import {getTile2DURLFromTemplate} from '../../../modules/geo-layers/src/tileset-2d/utils';
import {Tile2DView} from '../../../modules/geo-layers/src/tileset-2d/tile-2d-view';
import {
  Tileset2D,
  type TileLoadProps,
  type TileMatrixSelectionGrid
} from '@loaders.gl/tiles/tileset-2d';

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

test('classic templates retain custom index substitution and XYZ inversion', () => {
  const tile = {id: 'custom', index: {x: 0, y: 0, z: 1, tileMatrix: 'detail a'}};
  expect(getURLFromTemplate('/{tileMatrix}/{-y}/{x}', tile)).toBe('/detail a/1/0');
});

test('TileMatrix headers, source requests, URL templates and refinement retain native identity', async () => {
  const getTileData = vi.fn(async (_request: TileLoadProps) => []);
  const layer = new Tile2DLayer({
    data: '/{tileMatrix}/{y}/{x}',
    adapter,
    getTileData
  });
  const tileset = new Tileset2D(layer._getTilesetOptions());
  const view = new Tile2DView(tileset);

  try {
    view.update(viewport);
    const [tile] = view.selectedTiles!;
    const {index} = tile;
    expect(tileset.getTile({...index, x: 1}, true)).toBe(tile);
    await tile.whenReady();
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
    view.finalize();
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
  // View visibility uses the viewport zoom (-6), independent of the chosen matrix rank (0).
  expect(native.getTileIndices({...context, visibleMinZoom: -5})).toEqual([]);
  expect(native.getTileIndices({...context, visibleMaxZoom: -7})).toEqual([]);
  expect(native.getTileIndices({...context, visibleMinZoom: -6, visibleMaxZoom: -6})).toHaveLength(
    4
  );
  expect(native.getTileIndices({...context, minZoom: 1})).toEqual([]);
  // Validate native options even when the unadjusted viewport is below minZoom.
  expect(() => native.getTileIndices({...context, minZoom: 1, zoomOffset: 0.5})).toThrow(
    'zoomOffset must be an integer'
  );
  expect(native.getTileIndices({...context, minZoom: 1, extent: [0, 0, 256, 256]})).toHaveLength(1);
});

test('native UTM tiles keep approximate outlines separate from conservative bounds', () => {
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
    view.update(viewState);
    const [tile] = view.selectedTiles!;
    expect(tile.outline?.length).toBeGreaterThan(0);
    expect(tile.cullBoundingBox).toBeNull();
    expect(view.isTileVisible(tile, {x: 399, y: 299, width: 2, height: 2})).toBe(true);
    expect(getViewFrame).toHaveBeenCalledTimes(1);
    expect(() => getTile2DURLFromTemplate('/{tileMatrix}/{-y}/{x}', tile)).toThrow('require {y}');
  } finally {
    view.finalize();
    tileset.finalize();
  }
});

test('native geographic grids forward conservative bounds from loaders.gl', () => {
  const native = createTileMatrixDeckAdapter(
    {
      tileMatrixSet: {
        crs: 'EPSG:4326',
        matrices: [
          {
            id: 'root',
            resolution: 1,
            origin: [0, 10],
            cornerOfOrigin: 'topLeft',
            tileSize: [2, 2],
            matrixSize: [1, 1]
          }
        ]
      }
    },
    {
      cacheNamespace: 'geographic',
      getViewFrame: () => ({crs: 'EPSG:4326', extent: [0, 8, 2, 10], resolution: 1}),
      toLngLat: ([x, y]) => [x, y]
    }
  );
  const context = {viewState: viewport, tileSize: 2};
  const [index] = native.getTileIndices(context);
  const box = native.getTileCullBoundingBox!(context, index)!;
  // loaders.gl expands the box slightly to avoid dropping points on the boundary.
  expect(box.west).toBeCloseTo(0, 8);
  expect(box.south).toBeCloseTo(8, 8);
  expect(box.east).toBeCloseTo(2, 8);
  expect(box.north).toBeCloseTo(10, 8);
});
