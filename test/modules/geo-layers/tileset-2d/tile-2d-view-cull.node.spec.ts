// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Picking regressions for Tile2DView with a loaders.gl Tileset2D and an adapter.
// Tile2DView culls a pick rectangle with the tile's conservative `cullBoundingBox` only in
// a Web Mercator view. Elsewhere, or without that box, it keeps the tile. A sampled outline
// is never used for culling, because a curved tile edge can bulge past it.

import {afterEach, expect, test, vi} from 'vitest';
import {
  _CustomProjectionViewport as CustomProjectionViewport,
  GlobeViewport,
  WebMercatorViewport,
  type Viewport
} from '@deck.gl/core';
import {tile2DDeckAdapter} from '@deck.gl/geo-layers';
import {Tileset2D as SharedTileset, type Tileset2DAdapter} from '@loaders.gl/tiles/tileset-2d';
import {projectionEngine} from '@math.gl/geospatial/projection';
import {Tile2DView} from '../../../../modules/geo-layers/src/tileset-2d/tile-2d-view';

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

/** Selects the adapter's tiles for one viewport, and returns the view and its tiles. */
async function selectTiles(adapter: Partial<Tileset2DAdapter<Viewport>>, viewport: Viewport) {
  const shared = new SharedTileset<any, Viewport>({
    adapter: {...tile2DDeckAdapter, ...adapter} as Tileset2DAdapter<Viewport>,
    getTileData: async () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(shared);
  cleanups.push(
    () => view.finalize(),
    () => shared.finalize()
  );
  view.update(viewport);
  await vi.waitFor(() => expect(view.isLoaded).toBe(true));
  view.update(viewport);
  const tiles = view.selectedTiles!;
  expect(tiles.length).toBeGreaterThan(0);
  return {view, tiles};
}

/** Web Mercator view near the north pole. */
const northPolarViewport = new WebMercatorViewport({
  longitude: 0,
  latitude: 84.5,
  zoom: 6,
  width: 800,
  height: 600
});
/** Pick rectangle at the center of an 800 x 600 view. */
const centerRect = {x: 395, y: 295, width: 10, height: 10};
/** Two tiles with the same projected box, picked by their geographic bounds. */
const twoTiles = () => [
  {x: 0, y: 0, z: 6},
  {x: 1, y: 0, z: 6}
];
const projectedBox = () => ({left: 480000, top: 4320000, right: 520000, bottom: 4280000});

test('Tile2DView ignores a polar outline and keeps a tile without cull bounds', async () => {
  const {view, tiles} = await selectTiles(
    {
      getTileIndices: twoTiles,
      getTileBoundingBox: projectedBox,
      getTileOutline: (_context, {x}) =>
        x === 0 ? Array.from({length: 12}, (_, i) => [i * 30 - 180, 85]) : null
    },
    northPolarViewport
  );
  const [polarTile, tileWithoutOutline] = tiles;
  expect(polarTile.outline).toHaveLength(12);
  expect(view.isTileVisible(tileWithoutOutline, centerRect)).toBe(true);
  expect(view.isTileVisible(polarTile, centerRect)).toBe(true);
});

test.each([
  {name: '-180 to 180', west: -180, east: 180},
  {name: '0 to 360', west: 0, east: 360},
  {name: 'antimeridian-crossing', west: 10, east: 5}
])('Tile2DView culls with $name polar bounds', async ({west, east}) => {
  const {view, tiles} = await selectTiles(
    {
      getTileIndices: twoTiles,
      getTileBoundingBox: projectedBox,
      getTileCullBoundingBox: (_context, {x}) => ({west, east, south: x === 0 ? 84 : 86, north: 90})
    },
    northPolarViewport
  );
  const [polarTile, farTile] = tiles;
  expect(view.isTileVisible(polarTile, centerRect)).toBe(true);
  expect(view.isTileVisible(farTile, centerRect)).toBe(false);
});

/** WGS84 semi-major axis and eccentricity for the EPSG:3031 fixture. */
const WGS84_A = 6378137;
const WGS84_E = Math.sqrt(0.00669437999014);
/** EPSG:3031 latitude of true scale, in radians. */
const EPSG_3031_LATITUDE_OF_TRUE_SCALE = (71 * Math.PI) / 180;

/** Converts an EPSG:3031 (Antarctic polar stereographic) position to [longitude, latitude]. */
function epsg3031ToLngLat([x, y]: number[]): [number, number] {
  const e = WGS84_E;
  const sinTrueScale = Math.sin(EPSG_3031_LATITUDE_OF_TRUE_SCALE);
  const tc =
    Math.tan(Math.PI / 4 - EPSG_3031_LATITUDE_OF_TRUE_SCALE / 2) /
    ((1 - e * sinTrueScale) / (1 + e * sinTrueScale)) ** (e / 2);
  const mc = Math.cos(EPSG_3031_LATITUDE_OF_TRUE_SCALE) / Math.sqrt(1 - e * e * sinTrueScale ** 2);
  const t = (Math.hypot(x, y) * tc) / (WGS84_A * mc);
  let latitude = Math.PI / 2 - 2 * Math.atan(t);
  for (let i = 0; i < 10; i++) {
    const sinLatitude = Math.sin(latitude);
    latitude =
      Math.PI / 2 - 2 * Math.atan(t * ((1 - e * sinLatitude) / (1 + e * sinLatitude)) ** (e / 2));
  }
  return [(Math.atan2(x, y) * 180) / Math.PI, (-latitude * 180) / Math.PI];
}

/** Synthetic EPSG:3031 tile as [left, bottom, right, top]. */
const POLAR_TILE: [number, number, number, number] = [-600000, 600000, 1400000, 2600000];
/** A point 2 km inside the southern edge of the tile. */
const POLAR_POINT = epsg3031ToLngLat([0, 602000]);

/** Samples the tile edges like the loaders.gl tile-matrix adapter, with 4 positions per edge. */
function samplePolarTileOutline(samplesPerEdge = 4): number[][] {
  const [left, bottom, right, top] = POLAR_TILE;
  const corners = [
    [left, bottom],
    [right, bottom],
    [right, top],
    [left, top]
  ];
  const ring: number[][] = [];
  for (let edge = 0; edge < 4; edge++) {
    const [x0, y0] = corners[edge];
    const [x1, y1] = corners[(edge + 1) % 4];
    for (let i = 0; i < samplesPerEdge; i++) {
      const t = i / samplesPerEdge;
      ring.push(epsg3031ToLngLat([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]));
    }
  }
  return ring;
}

/** Web Mercator view centered on the point near the southern tile edge. */
const polarEdgeViewport = new WebMercatorViewport({
  longitude: POLAR_POINT[0],
  latitude: POLAR_POINT[1],
  zoom: 10,
  width: 800,
  height: 600
});

/** One-tile EPSG:3031 adapter whose outline is a sampled ring, not a conservative bound. */
const polarEdgeAdapter: Partial<Tileset2DAdapter<Viewport>> = {
  getTileIndices: () => [{x: 0, y: 0, z: 0}],
  getTileBoundingBox: () => {
    const [left, bottom, right, top] = POLAR_TILE;
    return {left, top, right, bottom};
  },
  getTileOutline: () => samplePolarTileOutline(4)
};
/** Pick rectangle around the point near the southern tile edge. */
const edgeRect = {x: 397, y: 297, width: 6, height: 6};

test('Tile2DView keeps a tile whose curved edge bulges past its sampled outline', async () => {
  expect(POLAR_POINT[0]).toBeCloseTo(0, 6);
  expect(POLAR_POINT[1]).toBeCloseTo(-84.463535, 5);
  // The sampled outline stops north of the point; the true tile edge is south of it.
  const sampledSouth = Math.min(...samplePolarTileOutline(4).map(([, latitude]) => latitude));
  expect(sampledSouth).toBeCloseTo(-84.405901, 5);
  expect(epsg3031ToLngLat([0, 600000])[1]).toBeCloseTo(-84.481901, 5);

  const {view, tiles} = await selectTiles(polarEdgeAdapter, polarEdgeViewport);
  expect(view.isTileVisible(tiles[0], edgeRect)).toBe(true);
});

/** Conservative bounds of the EPSG:3031 tile: corners give the longitudes, x = 0 the south. */
function getPolarTileCullBoundingBox() {
  const [left, bottom, right, top] = POLAR_TILE;
  return {
    west: epsg3031ToLngLat([left, bottom])[0],
    east: epsg3031ToLngLat([right, bottom])[0],
    south: epsg3031ToLngLat([0, bottom])[1],
    north: epsg3031ToLngLat([right, top])[1]
  };
}

test('Tile2DView culls the EPSG:3031 tiles with conservative bounds', async () => {
  const {view, tiles} = await selectTiles(
    {
      ...polarEdgeAdapter,
      getTileIndices: () => [
        {x: 0, y: 0, z: 0},
        {x: 1, y: 0, z: 0}
      ],
      getTileCullBoundingBox: (_context, {x}) => {
        const bbox = getPolarTileCullBoundingBox();
        // The second tile is the same tile turned 120 degrees away from the view.
        return x === 0 ? bbox : {...bbox, west: bbox.west + 120, east: bbox.east + 120};
      }
    },
    polarEdgeViewport
  );
  const [tile, farTile] = tiles;
  expect(view.isTileVisible(tile, edgeRect)).toBe(true);
  expect(view.isTileVisible(farTile, edgeRect)).toBe(false);
});

/** GlobeView looking down on the north pole. */
const globeViewport = new GlobeViewport({
  longitude: 0,
  latitude: 90,
  zoom: 3,
  width: 800,
  height: 600
});
const globeRect = {x: 390, y: 290, width: 20, height: 20};

test.each([
  {name: 'near the antimeridian', west: 170, east: 179, point: [174, 89.94]},
  {name: 'at an interior longitude', west: 0, east: 10, point: [5, 89.94]}
])('Tile2DView keeps a GlobeView pole tile $name', async ({west, east, point}) => {
  // The point is inside the pick rectangle and inside the tile box.
  const [px, py] = globeViewport.project(point);
  expect(px > globeRect.x && px < globeRect.x + globeRect.width).toBe(true);
  expect(py > globeRect.y && py < globeRect.y + globeRect.height).toBe(true);
  // The rectangle corners do not reach the latitude of the point.
  const cornerLatitude = globeViewport.unproject([globeRect.x, globeRect.y], {targetZ: 0})[1];
  expect(cornerLatitude).toBeCloseTo(89.892772, 5);

  const {view, tiles} = await selectTiles(
    {
      getTileIndices: () => [{x: 0, y: 0, z: 0}],
      getTileBoundingBox: () => ({left: 0, top: 0, right: 1, bottom: 1}),
      getTileCullBoundingBox: () => ({west, east, south: 89.93, north: 89.95})
    },
    globeViewport
  );
  expect(view.isTileVisible(tiles[0], globeRect)).toBe(true);
});

test('Tile2DView keeps a GlobeView pole tile with a geographic bounding box', async () => {
  const [px, py] = globeViewport.project([5, 89.94]);
  expect(px > globeRect.x && px < globeRect.x + globeRect.width).toBe(true);
  expect(py > globeRect.y && py < globeRect.y + globeRect.height).toBe(true);
  const bbox = {west: 0, east: 10, south: 89.93, north: 89.95};

  const {view, tiles} = await selectTiles(
    {
      getTileIndices: () => [{x: 0, y: 0, z: 0}],
      getTileBoundingBox: () => bbox,
      getTileCullBoundingBox: () => bbox
    },
    globeViewport
  );
  expect(view.isTileVisible(tiles[0], globeRect)).toBe(true);
});

test('Tile2DView keeps a pole tile in a custom projection', async () => {
  // EPSG:3031, Antarctic polar stereographic.
  const crs = await projectionEngine.getCRS(
    '+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +x_0=0 +y_0=0 +datum=WGS84 +units=m'
  );
  const customViewport = new CustomProjectionViewport({
    crs,
    center: [0, -90, 0],
    width: 800,
    height: 600,
    zoom: 6.29,
    pitch: 0,
    bearing: 0
  });
  // Native EPSG:3031 tile as [left, bottom, right, top], and a native point inside it.
  const [left, bottom, right, top] = [-100, 900, 100, 1100];
  const point = epsg3031ToLngLat([0, 1000]);
  const [px, py] = customViewport.project(point);
  expect(px > globeRect.x && px < globeRect.x + globeRect.width).toBe(true);
  expect(py > globeRect.y && py < globeRect.y + globeRect.height).toBe(true);
  // The rectangle corners do not reach the latitude of the tile.
  const cornerLatitude = customViewport.unproject([globeRect.x, globeRect.y], {targetZ: 0})[1];
  expect(cornerLatitude).toBeCloseTo(-89.869803, 5);
  const cullBoundingBox = {
    west: epsg3031ToLngLat([left, bottom])[0],
    east: epsg3031ToLngLat([right, bottom])[0],
    south: epsg3031ToLngLat([0, bottom])[1],
    north: epsg3031ToLngLat([right, top])[1]
  };

  const {view, tiles} = await selectTiles(
    {
      getTileIndices: () => [{x: 0, y: 0, z: 0}],
      getTileBoundingBox: () => ({left, top, right, bottom}),
      getTileCullBoundingBox: () => cullBoundingBox
    },
    customViewport
  );
  expect(tiles[0].cullBoundingBox).toEqual(cullBoundingBox);
  expect(view.isTileVisible(tiles[0], globeRect)).toBe(true);
});
