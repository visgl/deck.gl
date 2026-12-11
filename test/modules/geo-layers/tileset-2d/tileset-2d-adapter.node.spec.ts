// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, expect, test, vi} from 'vitest';
import {
  _CustomProjectionViewport as CustomProjectionViewport,
  GlobeViewport,
  WebMercatorViewport,
  type Viewport
} from '@deck.gl/core';
import {Tileset2D, type Tileset2DAdapter} from '@deck.gl/geo-layers';
import {Matrix4} from '@math.gl/core/matrix';
import {projectionEngine} from '@math.gl/geospatial/projection';
import {Tile2DView} from '../../../../modules/geo-layers/src/tileset-2d/tile-2d-view';
import type {TileIndex} from '../../../../modules/geo-layers/src/tileset-2d/types';

/** View centered over the UTM zone 26 fixtures. */
const viewport = new WebMercatorViewport({
  longitude: -27,
  latitude: 38.9,
  zoom: 6,
  width: 800,
  height: 600
});

/** Two projected tiles with geographic footprints at different distances from the center. */
const projectedAdapter: Tileset2DAdapter<Viewport> = {
  getTileIndices: () => [
    {x: 0, y: 0, z: 6},
    {x: 1, y: 0, z: 6}
  ],
  getTileBoundingBox: (_context, {x}) => ({
    left: 480000 + x * 80000,
    top: 4320000,
    right: 520000 + x * 80000,
    bottom: 4280000
  }),
  getTileOutline: (_context, {x}) => {
    const west = -27.2 + x;
    const east = -26.8 + x;
    if (x === 0) {
      return [
        [west, 38.7],
        [east, 38.7],
        [-27, 39.1]
      ];
    }
    return [
      [west, 38.7],
      [east, 38.7],
      [east, 39.0],
      [(west + east) / 2, 39.1],
      [west, 39.0],
      [west, 38.7]
    ];
  },
  getTileCullBoundingBox: (_context, {x}) => ({
    west: -27.2 + x,
    east: -26.8 + x,
    south: 38.7,
    north: 39.1
  })
};

/** Disposes shared views and tilesets after each test. */
const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

test('Tileset2D uses adapter IDs, zoom, parents, and metadata in the cache', async () => {
  const parentIndex = {x: 9, y: 7, z: 0};
  const childIndex = {x: 2, y: 4, z: 0};
  const rootIndex = {x: 3, y: 4, z: 0};
  const bbox = {left: 10, top: 20, right: 30, bottom: 40};
  const getTileMetadata = vi.fn(() => ({bbox, crs: 'EPSG:32626', tileMatrix: 'custom'}));
  const getParentIndex = vi.fn((index: TileIndex) => (index === childIndex ? parentIndex : null));
  const tileset = new Tileset2D({
    adapter: {
      getTileIndices: () => [parentIndex, childIndex, rootIndex],
      getTileBoundingBox: projectedAdapter.getTileBoundingBox,
      getTileId: ({x}) => `custom-${x}`,
      getTileZoom: index => (index === parentIndex ? 3 : 5),
      getParentIndex,
      getTileMetadata
    },
    getTileData: () => [],
    refinementStrategy: 'best-available',
    tileSize: 256
  });
  cleanups.push(() => tileset.finalize());

  tileset.update(viewport);
  const [parent, child, root] = tileset.selectedTiles!;
  expect(child).toMatchObject({
    id: 'custom-2',
    zoom: 5,
    bbox,
    crs: 'EPSG:32626',
    tileMatrix: 'custom'
  });
  expect(child.parent).toBe(parent);
  expect(parent.children).toEqual([child]);
  expect(parent.parent).toBeNull();
  expect(root.parent).toBeNull();
  expect(getParentIndex).toHaveBeenCalledWith(rootIndex);
  expect(getTileMetadata).toHaveBeenCalledWith({viewState: viewport, tileSize: 256}, childIndex);

  await vi.waitFor(() => expect(tileset.isLoaded).toBe(true));
  tileset.update(viewport);
  expect(root.isVisible).toBe(true);
});

test('Tileset2D stops walking default parents when adapter zoom stays constant', () => {
  const tileset = new Tileset2D({
    adapter: {
      ...projectedAdapter,
      getTileIndices: () => [
        {x: 0, y: 0, z: 5},
        {x: 1, y: 0, z: 6}
      ],
      getTileZoom: () => 5
    },
    getTileData: () => []
  });
  cleanups.push(() => tileset.finalize());

  tileset.update(viewport);
  expect(tileset.selectedTiles).toMatchObject([
    {zoom: 5, parent: null, children: []},
    {zoom: 5, parent: null, children: []}
  ]);
});

test('Tileset2D subclass methods take precedence over adapter hooks', () => {
  /** Legacy subclass with its own tile identity and hierarchy. */
  class LegacyTileset extends Tileset2D {
    /** Uses the subclass cache key. */
    override getTileId({x}: TileIndex): string {
      return `legacy-${x}`;
    }

    /** Uses the subclass zoom level. */
    override getTileZoom(): number {
      return 7;
    }

    /** Treats each tile as a root. */
    override getParentIndex(): null {
      return null;
    }
  }

  const tileset = new LegacyTileset({
    adapter: {
      ...projectedAdapter,
      getTileId: () => 'adapter-id',
      getTileZoom: () => 6,
      getParentIndex: () => ({x: 0, y: 0, z: 6})
    },
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  cleanups.push(() => tileset.finalize());
  tileset.update(viewport);

  expect(tileset.selectedTiles).toMatchObject([
    {id: 'legacy-0', zoom: 7, parent: null},
    {id: 'legacy-1', zoom: 7, parent: null}
  ]);
});

test.each([
  {name: 'with outlines', getTileOutline: projectedAdapter.getTileOutline, hasOutline: true},
  {name: 'without outlines', getTileOutline: undefined, hasOutline: false},
  {name: 'with null outlines', getTileOutline: () => null, hasOutline: false}
])('Tileset2D prioritizes projected tiles $name', ({getTileOutline, hasOutline}) => {
  // The adapter always supplies culling bounds, so priority depends only on the outline.
  const tileset = new Tileset2D({
    adapter: {...projectedAdapter, getTileOutline},
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  cleanups.push(() => tileset.finalize());
  tileset.update(viewport);

  const [center, far] = tileset.selectedTiles!;
  const centerPriority = tileset['_getRequestPriority'](center);
  const farPriority = tileset['_getRequestPriority'](far);
  if (hasOutline) {
    expect(centerPriority).toBe(0);
    expect(farPriority).toBeGreaterThan(centerPriority);
    expect(farPriority).toBeLessThan(99999999);
  } else {
    expect(centerPriority).toBe(99999999);
    expect(farPriority).toBe(99999999);
  }
});

test.each([
  {name: 'conservative culling bounds', adapter: projectedAdapter, culled: true},
  {
    name: 'outlines only',
    adapter: {...projectedAdapter, getTileCullBoundingBox: undefined},
    culled: false
  },
  {
    name: 'null culling bounds',
    adapter: {...projectedAdapter, getTileCullBoundingBox: () => null},
    culled: false
  },
  {
    name: 'invalid culling bounds',
    adapter: {
      ...projectedAdapter,
      getTileCullBoundingBox: () => ({west: 0, east: 1, south: 2, north: 1})
    },
    culled: false
  }
])('Tileset2D and Tile2DView cull projected tiles with $name', ({adapter, culled}) => {
  const tileset = new Tileset2D({
    adapter,
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(tileset);
  cleanups.push(
    () => view.finalize(),
    () => tileset.finalize()
  );
  tileset.update(viewport);
  view.update(viewport);

  const [center, far] = tileset.selectedTiles!;
  const cullRect = {x: 395, y: 295, width: 10, height: 10};
  const modelMatrix = new Matrix4().translate([10, 10, 0]);
  expect(center.boundingBox).toEqual([
    [480000, 4320000],
    [520000, 4280000]
  ]);
  expect(tileset.isTileVisible(center, cullRect, modelMatrix)).toBe(true);
  expect(tileset.isTileVisible(far, cullRect, modelMatrix)).toBe(!culled);
  expect(view.isTileVisible(center, cullRect, modelMatrix)).toBe(true);
  expect(view.isTileVisible(far, cullRect, modelMatrix)).toBe(!culled);
});

test.each([
  {name: 'normalized', east: -179},
  {name: 'continuous', east: 181}
])('Tileset2D and Tile2DView wrap $name outlines and bounds at the antimeridian', ({east}) => {
  const tileset = new Tileset2D({
    adapter: {
      ...projectedAdapter,
      getTileIndices: () => [{x: 0, y: 0, z: 6}],
      getTileCullBoundingBox: () => ({west: 179, east, south: -1, north: 1}),
      getTileOutline: () => [
        [179, -1],
        [east, -1],
        [east, 1],
        [179, 1]
      ]
    },
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(tileset);
  cleanups.push(
    () => view.finalize(),
    () => tileset.finalize()
  );

  const cullRect = {x: 395, y: 295, width: 10, height: 10};
  // Far world copies, such as the view of a repeated world centered at 539.5 or -900.5.
  for (const longitude of [179.5, -179.5, 0, 539.5, 899.5, -540.5, -900.5, 720]) {
    const seamViewport = new WebMercatorViewport({
      longitude,
      latitude: 0,
      zoom: 6,
      width: 800,
      height: 600
    });
    tileset.update(seamViewport);
    view.update(seamViewport);

    const [tile] = tileset.selectedTiles!;
    const expectedVisible = longitude % 360 !== 0;
    expect(tileset.isTileVisible(tile, cullRect)).toBe(expectedVisible);
    expect(view.isTileVisible(tile, cullRect)).toBe(expectedVisible);
    const priority = tileset['_getTileDistancePriority'](tile);
    if (expectedVisible) {
      expect(priority).toBe(0);
    } else {
      expect(priority).toBeGreaterThan(0);
    }
  }
});

test('Tileset2D and Tile2DView use bbox behavior for a polar outline', () => {
  const polarViewport = new WebMercatorViewport({
    longitude: 0,
    latitude: 84.5,
    zoom: 6,
    width: 800,
    height: 600
  });
  const tileset = new Tileset2D({
    adapter: {
      ...projectedAdapter,
      getTileBoundingBox: () => ({left: 480000, top: 4320000, right: 520000, bottom: 4280000}),
      getTileOutline: (_context, {x}) =>
        x === 0 ? Array.from({length: 12}, (_, i) => [i * 30 - 180, 85]) : null,
      getTileCullBoundingBox: undefined
    },
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(tileset);
  cleanups.push(
    () => view.finalize(),
    () => tileset.finalize()
  );
  tileset.update(polarViewport);
  view.update(polarViewport);

  const [polarTile, tileWithoutOutline] = tileset.selectedTiles!;
  const cullRect = {x: 395, y: 295, width: 10, height: 10};
  expect(tileset.isTileVisible(tileWithoutOutline, cullRect)).toBe(true);
  expect(tileset.isTileVisible(polarTile, cullRect)).toBe(
    tileset.isTileVisible(tileWithoutOutline, cullRect)
  );
  expect(view.isTileVisible(tileWithoutOutline, cullRect)).toBe(true);
  expect(view.isTileVisible(polarTile, cullRect)).toBe(
    view.isTileVisible(tileWithoutOutline, cullRect)
  );
  expect(tileset['_getTileDistancePriority'](polarTile)).toBe(
    tileset['_getTileDistancePriority'](tileWithoutOutline)
  );
});

test.each([
  {name: '-180 to 180', west: -180, east: 180},
  {name: '0 to 360', west: 0, east: 360},
  {name: 'antimeridian-crossing', west: 10, east: 5}
])('Tileset2D and Tile2DView cull with $name polar bounds', ({west, east}) => {
  const polarViewport = new WebMercatorViewport({
    longitude: 0,
    latitude: 84.5,
    zoom: 6,
    width: 800,
    height: 600
  });
  const tileset = new Tileset2D({
    adapter: {
      ...projectedAdapter,
      getTileOutline: undefined,
      getTileCullBoundingBox: (_context, {x}) => ({west, east, south: x === 0 ? 84 : 86, north: 90})
    },
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(tileset);
  cleanups.push(
    () => view.finalize(),
    () => tileset.finalize()
  );
  tileset.update(polarViewport);
  view.update(polarViewport);

  const [polarTile, farTile] = tileset.selectedTiles!;
  const cullRect = {x: 395, y: 295, width: 10, height: 10};
  expect(tileset.isTileVisible(polarTile, cullRect)).toBe(true);
  expect(tileset.isTileVisible(farTile, cullRect)).toBe(false);
  expect(view.isTileVisible(polarTile, cullRect)).toBe(true);
  expect(view.isTileVisible(farTile, cullRect)).toBe(false);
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
const polarEdgeAdapter: Tileset2DAdapter<Viewport> = {
  getTileIndices: () => [{x: 0, y: 0, z: 0}],
  getTileBoundingBox: () => {
    const [left, bottom, right, top] = POLAR_TILE;
    return {left, top, right, bottom};
  },
  getTileOutline: () => samplePolarTileOutline(4)
};

test('Tileset2D and Tile2DView keep a tile whose curved edge bulges past its sampled outline', () => {
  expect(POLAR_POINT[0]).toBeCloseTo(0, 6);
  expect(POLAR_POINT[1]).toBeCloseTo(-84.463535, 5);
  const sampledSouth = Math.min(...samplePolarTileOutline(4).map(([, latitude]) => latitude));
  expect(sampledSouth).toBeCloseTo(-84.405901, 5);
  expect(epsg3031ToLngLat([0, 600000])[1]).toBeCloseTo(-84.481901, 5);

  const tileset = new Tileset2D({
    adapter: polarEdgeAdapter,
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(tileset);
  cleanups.push(
    () => view.finalize(),
    () => tileset.finalize()
  );
  tileset.update(polarEdgeViewport);
  view.update(polarEdgeViewport);

  const [tile] = tileset.selectedTiles!;
  const cullRect = {x: 397, y: 297, width: 6, height: 6};
  expect(tileset.isTileVisible(tile, cullRect)).toBe(true);
  expect(view.isTileVisible(tile, cullRect)).toBe(true);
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

test('Tileset2D and Tile2DView cull the EPSG:3031 tiles with conservative bounds', () => {
  const tileset = new Tileset2D({
    adapter: {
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
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(tileset);
  cleanups.push(
    () => view.finalize(),
    () => tileset.finalize()
  );
  tileset.update(polarEdgeViewport);
  view.update(polarEdgeViewport);

  const [tile, farTile] = tileset.selectedTiles!;
  const cullRect = {x: 397, y: 297, width: 6, height: 6};
  expect(tileset.isTileVisible(tile, cullRect)).toBe(true);
  expect(view.isTileVisible(tile, cullRect)).toBe(true);
  expect(tileset.isTileVisible(farTile, cullRect)).toBe(false);
  expect(view.isTileVisible(farTile, cullRect)).toBe(false);
  // Request priority still uses the sampled outline, which is north of the view.
  expect(tileset['_getTileDistancePriority'](tile)).toBeGreaterThan(0);
  expect(tileset['_getTileDistancePriority'](tile)).toBeLessThan(99999999);
});

test.each([
  {name: 'near the antimeridian', west: 170, east: 179, point: [174, 89.94]},
  {name: 'at an interior longitude', west: 0, east: 10, point: [5, 89.94]}
])('Tileset2D and Tile2DView keep a GlobeView pole tile $name', ({west, east, point}) => {
  const globeViewport = new GlobeViewport({
    longitude: 0,
    latitude: 90,
    zoom: 3,
    width: 800,
    height: 600
  });
  const cullRect = {x: 390, y: 290, width: 20, height: 20};
  // The point is inside the pick rectangle and inside the tile box.
  const [px, py] = globeViewport.project(point);
  expect(px > cullRect.x && px < cullRect.x + cullRect.width).toBe(true);
  expect(py > cullRect.y && py < cullRect.y + cullRect.height).toBe(true);
  // The rectangle corners do not reach the latitude of the point.
  const cornerLatitude = globeViewport.unproject([cullRect.x, cullRect.y], {targetZ: 0})[1];
  expect(cornerLatitude).toBeCloseTo(89.892772, 5);

  const tileset = new Tileset2D({
    adapter: {
      getTileIndices: () => [{x: 0, y: 0, z: 0}],
      getTileBoundingBox: () => ({left: 0, top: 0, right: 1, bottom: 1}),
      getTileCullBoundingBox: () => ({west, east, south: 89.93, north: 89.95})
    },
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(tileset);
  cleanups.push(
    () => view.finalize(),
    () => tileset.finalize()
  );
  tileset.update(globeViewport);
  view.update(globeViewport);

  const [tile] = tileset.selectedTiles!;
  expect(tileset.isTileVisible(tile, cullRect)).toBe(true);
  expect(view.isTileVisible(tile, cullRect)).toBe(true);
});

test('Tileset2D and Tile2DView keep a pole tile in a custom projection', async () => {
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
  const cullRect = {x: 390, y: 290, width: 20, height: 20};
  // Native EPSG:3031 tile as [left, bottom, right, top], and a native point inside it.
  const [left, bottom, right, top] = [-100, 900, 100, 1100];
  const point = epsg3031ToLngLat([0, 1000]);
  // The point is inside the pick rectangle.
  const [px, py] = customViewport.project(point);
  expect(px > cullRect.x && px < cullRect.x + cullRect.width).toBe(true);
  expect(py > cullRect.y && py < cullRect.y + cullRect.height).toBe(true);
  // The rectangle corners do not reach the latitude of the tile.
  const cornerLatitude = customViewport.unproject([cullRect.x, cullRect.y], {targetZ: 0})[1];
  expect(cornerLatitude).toBeCloseTo(-89.869803, 5);
  // Exact geographic bounds: corners give the longitudes, x = 0 the north edge nearest the pole.
  const cullBoundingBox = {
    west: epsg3031ToLngLat([left, bottom])[0],
    east: epsg3031ToLngLat([right, bottom])[0],
    south: epsg3031ToLngLat([0, bottom])[1],
    north: epsg3031ToLngLat([right, top])[1]
  };
  expect(cullBoundingBox.south).toBeCloseTo(-89.991717, 5);
  expect(cullBoundingBox.north).toBeCloseTo(-89.989834, 5);

  const tileset = new Tileset2D({
    adapter: {
      getTileIndices: () => [{x: 0, y: 0, z: 0}],
      getTileBoundingBox: () => ({left, top, right, bottom}),
      getTileCullBoundingBox: () => cullBoundingBox
    },
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(tileset);
  cleanups.push(
    () => view.finalize(),
    () => tileset.finalize()
  );
  tileset.update(customViewport);
  view.update(customViewport);

  const [tile] = tileset.selectedTiles!;
  expect(tile.cullBoundingBox).toEqual(cullBoundingBox);
  expect(tileset.isTileVisible(tile, cullRect)).toBe(true);
  expect(view.isTileVisible(tile, cullRect)).toBe(true);
});

test('Tileset2D and Tile2DView keep a GlobeView pole tile with a geographic bounding box', () => {
  const globeViewport = new GlobeViewport({
    longitude: 0,
    latitude: 90,
    zoom: 3,
    width: 800,
    height: 600
  });
  const cullRect = {x: 390, y: 290, width: 20, height: 20};
  // The point [5, 89.94] is inside the pick rectangle and inside the tile box.
  const [px, py] = globeViewport.project([5, 89.94]);
  expect(px > cullRect.x && px < cullRect.x + cullRect.width).toBe(true);
  expect(py > cullRect.y && py < cullRect.y + cullRect.height).toBe(true);
  const bbox = {west: 0, east: 10, south: 89.93, north: 89.95};

  const tileset = new Tileset2D({
    adapter: {
      getTileIndices: () => [{x: 0, y: 0, z: 0}],
      getTileBoundingBox: () => bbox,
      getTileCullBoundingBox: () => bbox
    },
    getTileData: () => [],
    refinementStrategy: 'never'
  });
  const view = new Tile2DView(tileset);
  cleanups.push(
    () => view.finalize(),
    () => tileset.finalize()
  );
  tileset.update(globeViewport);
  view.update(globeViewport);

  const [tile] = tileset.selectedTiles!;
  expect(tileset.isTileVisible(tile, cullRect)).toBe(true);
  expect(view.isTileVisible(tile, cullRect)).toBe(true);
});
