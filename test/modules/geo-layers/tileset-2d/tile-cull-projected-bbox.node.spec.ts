// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, expect, test, vi} from 'vitest';
import {OrthographicViewport, WebMercatorViewport} from '@deck.gl/core';
import {_Tileset2D as Tileset2D, tile2DDeckAdapter} from '@deck.gl/geo-layers';
import {Tileset2D as SharedTileset} from '@loaders.gl/tiles/tileset-2d';
import type {TileIndex} from '@deck.gl/geo-layers/tileset-2d/types';
import {Tile2DView} from '../../../../modules/geo-layers/src/tileset-2d/tile-2d-view';

/** A tileset whose tile boxes are in projected meters, as a UTM tile matrix gives them. */
class ProjectedTileset extends Tileset2D {
  getTileMetadata(index: TileIndex) {
    const size = 25000;
    return {
      bbox: {
        left: 400000 + index.x * size,
        top: 4250000 - index.y * size,
        right: 400000 + (index.x + 1) * size,
        bottom: 4250000 - (index.y + 1) * size
      }
    };
  }
}

/** Geospatial viewport for the projected and OSM tile tests. */
const geospatialViewport = new WebMercatorViewport({
  width: 200,
  height: 100,
  longitude: -27,
  latitude: 38,
  zoom: 5
});
const cullRect = {x: 99, y: 49, width: 3, height: 3};
const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

async function getVisibleTiles(
  tileset: Tileset2D,
  viewport: any,
  options: {tileSize?: number; zoomOffset?: number} = {}
) {
  const shared = new SharedTileset({
    adapter: {
      ...tile2DDeckAdapter,
      getTileBoundingBox: (_, index) => tileset.getTileMetadata(index).bbox
    },
    ...options,
    getTileData: async () => []
  });
  const view = new Tile2DView(shared);
  cleanups.push(
    () => view.finalize(),
    () => shared.finalize(),
    () => tileset.finalize()
  );
  tileset.update(viewport);
  view.update(viewport);
  await vi.waitFor(() => expect(view.isLoaded && tileset.isLoaded).toBe(true));
  tileset.update(viewport);
  view.update(viewport);
  const tiles = tileset.tiles.filter(tile => tile.isVisible);
  expect(tiles.length).toBeGreaterThan(0);
  return {view, tiles, shared};
}

test('Tileset2D#isTileVisible keeps projected tile boxes in a geospatial viewport', async () => {
  const tileset = new ProjectedTileset({getTileData: async () => []});
  const {view, tiles, shared} = await getVisibleTiles(tileset, geospatialViewport);
  for (const tile of tiles) {
    // The cull bounds are degrees and the box is meters: they cannot be compared.
    expect(tileset.isTileVisible(tile, cullRect)).toBe(true);
    expect(view.isTileVisible(shared.getTile(tile.index)!, cullRect)).toBe(true);
  }
});

test('Tileset2D#isTileVisible still culls non-geographic boxes in a non-geospatial viewport', async () => {
  const viewport = new OrthographicViewport({width: 200, height: 100, target: [0, 0, 0], zoom: 0});
  const tileset = new Tileset2D({getTileData: async () => [], tileSize: 64});
  const {view, tiles, shared} = await getVisibleTiles(tileset, viewport, {tileSize: 64});
  const results = tiles.map(tile => tileset.isTileVisible(tile, cullRect));
  expect(results).toContain(true);
  expect(results).toContain(false);
  expect(tiles.map(tile => view.isTileVisible(shared.getTile(tile.index)!, cullRect))).toEqual(
    results
  );
});

test('Tileset2D#isTileVisible still culls OSM tiles in a geospatial viewport', async () => {
  // Select tiles at a higher zoom so that some fall outside the cull rectangle.
  const tileset = new Tileset2D({getTileData: async () => [], zoomOffset: 2});
  const {view, tiles, shared} = await getVisibleTiles(tileset, geospatialViewport, {zoomOffset: 2});
  expect(tiles.length).toBeGreaterThan(1);

  const centerTileId = '54-49-7';
  expect(tiles.filter(tile => tileset.isTileVisible(tile, cullRect)).map(tile => tile.id)).toEqual([
    centerTileId
  ]);
  expect(
    tiles
      .filter(tile => view.isTileVisible(shared.getTile(tile.index)!, cullRect))
      .map(tile => tile.id)
  ).toEqual([centerTileId]);
});

test.each([
  [-30, -24, true],
  [330, 336, true],
  [170, -170, false],
  [170, 190, false],
  [-180, 180, true]
] as const)('Tile2DView uses conservative longitudes %s to %s', async (west, east, expected) => {
  const shared = new SharedTileset({
    adapter: {
      ...tile2DDeckAdapter,
      getTileBoundingBox: () => ({left: 400000, right: 425000, top: 0, bottom: 25000}),
      getTileCullBoundingBox: () => ({west, east, south: 30, north: 45})
    },
    getTileData: async () => []
  });
  const view = new Tile2DView(shared);
  cleanups.push(
    () => view.finalize(),
    () => shared.finalize()
  );
  view.update(geospatialViewport);
  await vi.waitFor(() => expect(view.isLoaded).toBe(true));
  view.update(geospatialViewport);
  expect(view.isTileVisible(view.selectedTiles![0], cullRect)).toBe(expected);
});
