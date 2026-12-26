// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, describe, expect, test, vi} from 'vitest';
import {LayerManager, _CustomProjectionView as CustomProjectionView} from '@deck.gl/core';
import {GeoJsonLayer, PathLayer, PolygonLayer, SolidPolygonLayer} from '@deck.gl/layers';
import {device} from '@deck.gl/test-utils/vitest';
import {convertGeojsonToBinaryFeatureCollection} from '@loaders.gl/core/geoarrow';
import {getPolygonSignedArea} from '@math.gl/geometry/polygon';
import PolygonTesselator from '@deck.gl/layers/solid-polygon-layer/polygon-tesselator';
import PathTesselator from '@deck.gl/layers/path-layer/path-tesselator';
import {clipPath, clipPolygon, type GeographicClip} from '@deck.gl/layers/utils/geographic-clip';
import type {PolygonGeometry} from '@deck.gl/layers/solid-polygon-layer/polygon';
import type {PathGeometry} from '@deck.gl/layers/path-layer/path';
import antarcticaRing from 'deck.gl-test/data/geographic-clip/ne-110m-antarctica.json';

/** Tesselators whose pooled buffers are released after each case. */
const tesselators: (PolygonTesselator | PathTesselator)[] = [];
afterEach(() => {
  for (const tesselator of tesselators.splice(0)) {
    for (const attribute of Object.values(tesselator.attributes)) {
      tesselator.typedArrayManager.release(attribute);
    }
  }
});

/** Create a tesselator whose CPU transform leaves the source chart visible in the output. */
function tessellatePolygons(
  data: PolygonGeometry[],
  options: Partial<PolygonTesselator['opts']> = {}
): PolygonTesselator {
  const tesselator = new PolygonTesselator({
    data,
    getGeometry: (polygon: PolygonGeometry) => polygon,
    positionFormat: 'XY',
    fp64: true,
    transform: (position: number[]) => position,
    ...options
  });
  tesselators.push(tesselator);
  return tesselator;
}

/** Create a path tesselator with the same source and target charts. */
function tessellatePath(
  path: PathGeometry,
  options: Partial<PathTesselator['opts']>
): PathTesselator {
  const tesselator = new PathTesselator({
    data: [path],
    getGeometry: (geometry: PathGeometry) => geometry,
    positionFormat: 'XY',
    fp64: true,
    transform: (position: number[]) => position,
    ...options
  });
  tesselators.push(tesselator);
  return tesselator;
}

/** Return only the positions used by the draw. */
function getPositions(tesselator: PolygonTesselator | PathTesselator): number[][] {
  const positions = tesselator.get('positions')!;
  return Array.from({length: tesselator.instanceCount}, (_, i) =>
    Array.from(positions.subarray(i * 3, i * 3 + 3))
  );
}

/** Return triangle longitudes in emitted index order. */
function getTriangleLongitudes(tesselator: PolygonTesselator): number[][] {
  const positions = getPositions(tesselator);
  const indices = tesselator.get('indices')!;
  return Array.from({length: indices.length / 3}, (_, i) =>
    Array.from(indices.subarray(i * 3, i * 3 + 3), index => positions[index][0])
  );
}

/** Check which nondegenerate edges remain visible to extruded sides and wireframes. */
function getVisibleEdges(tesselator: PolygonTesselator): number[][][] {
  const positions = getPositions(tesselator);
  const flags = tesselator.get('vertexValid')!;
  return positions.flatMap((position, i) => (flags[i] ? [[position, positions[i + 1]]] : []));
}

/** Rectangle crossing the antimeridian, with a short edge on each side. */
const crossingPolygon: PolygonGeometry = [
  [170, 10],
  [-170, 10],
  [-170, 30],
  [170, 30]
];

/** Boundary winding once around the south pole. */
const southCap: PolygonGeometry = Array.from({length: 36}, (_, i) => [-180 + 10 * i, -60, 12]);

test('clips both halves of an antimeridian polygon into the Equal Earth longitude chart', () => {
  const tesselator = tessellatePolygons([crossingPolygon], {geographicClip: {}});
  const triangles = getTriangleLongitudes(tesselator);
  expect(triangles).toHaveLength(4);
  expect(triangles.filter(part => part.every(x => x >= 170 && x <= 180))).toHaveLength(2);
  expect(triangles.filter(part => part.every(x => x >= -180 && x <= -170))).toHaveLength(2);
  expect(getVisibleEdges(tesselator)).toHaveLength(6);
});

test('densifies the Ross Sea polygon boundary on both sides of the seam', () => {
  const tesselator = tessellatePolygons(
    [
      [
        [160, -72],
        [-150, -72],
        [-150, -80],
        [160, -80]
      ]
    ],
    {
      geographicClip: {},
      resolution: 10
    }
  );
  const positions = getPositions(tesselator);
  expect(positions.every(([x]) => (x >= 160 && x <= 180) || (x >= -180 && x <= -150))).toBe(true);
  const flags = tesselator.get('vertexValid')!;
  for (const [min, max, count] of [
    [160, 180, 7],
    [-180, -150, 9]
  ]) {
    const ring = positions.filter(([x]) => x >= min && x <= max);
    expect(ring).toHaveLength(count);
    expect(ring.at(-1)).toEqual(ring[0]);
    for (let i = 0; i < ring.length - 1; i++) {
      const [x, y] = ring[i];
      const [nextX, nextY] = ring[i + 1];
      expect(x === min || x === max || y === -72 || y === -80).toBe(true);
      expect(Math.abs(nextX - x)).toBeLessThanOrEqual(10);
      expect(Math.abs(nextY - y)).toBeLessThanOrEqual(10);
      expect(flags[positions.indexOf(ring[i])]).toBe(Math.abs(x) === 180 && x === nextX ? 0 : 1);
    }
  }
  const perimeter = getVisibleEdges(tesselator).reduce(
    (total, [a, b]) => total + Math.hypot(b[0] - a[0], b[1] - a[1]),
    0
  );
  expect(perimeter).toBeCloseTo(2 * (50 + 8));
});

test('densifies a south polar cap while keeping its pole edge intact and hidden', () => {
  const tesselator = tessellatePolygons([southCap], {
    geographicClip: {enclosedPole: 'south'},
    positionFormat: 'XYZ',
    resolution: 10
  });
  const positions = getPositions(tesselator);
  const poleLongitudes = positions
    .slice(0, -1)
    .filter(([, latitude]) => latitude === -90)
    .map(([longitude]) => longitude)
    .sort((a, b) => a - b);
  expect(poleLongitudes).toEqual([-180, 180]);
  expect(positions.filter(([, latitude]) => latitude > -90 && latitude < -60)).toHaveLength(4);
  expect(positions.every(([, , altitude]) => altitude === 12)).toBe(true);
  expect(tesselator.vertexCount).toBeGreaterThan(0);
  const edges = getVisibleEdges(tesselator);
  expect(edges.length).toBeGreaterThanOrEqual(36);
  expect(edges.every(([a, b]) => a[1] === -60 && b[1] === -60)).toBe(true);
});

test.each([{}, {enclosedPole: 'south'}, {seamLongitude: 150}] satisfies GeographicClip[])(
  'clips the Natural Earth Antarctic mainland with %j',
  clip => {
    const source = antarcticaRing.flat();
    const polygons = clipPolygon(source, null, 2, {clip, resolution: 10});
    expect(polygons).toHaveLength(1);
    const [{positions, holeIndices}] = polygons;
    expect(holeIndices).toHaveLength(0);

    const seamLongitude = clip.seamLongitude ?? 180;
    const longitudes = positions.filter((_, index) => index % 2 === 0);
    const latitudes = positions.filter((_, index) => index % 2 === 1);
    expect(
      longitudes.every(longitude => longitude >= seamLongitude - 360 && longitude <= seamLongitude)
    ).toBe(true);
    expect(Math.min(...latitudes)).toBe(-90);
    expect(getPolygonSignedArea(positions)).toBeCloseTo(getPolygonSignedArea(source), 8);
  }
);

test('keeps the southern latitude band and handles entirely clipped rows', () => {
  const north: PolygonGeometry = [
    [0, 10],
    [10, 10],
    [10, 20],
    [0, 20]
  ];
  const crossing: PolygonGeometry = [
    [0, -10],
    [10, -10],
    [10, 10],
    [0, 10]
  ];
  const tesselator = tessellatePolygons([north, crossing, north], {
    geographicClip: {latitudeRange: [-90, 0]},
    resolution: 5
  });
  expect(tesselator.vertexStarts).toEqual([0, 0, 9, 9]);
  expect(tesselator.indexStarts).toEqual([0, 0, tesselator.vertexCount, tesselator.vertexCount]);
  expect(tesselator.vertexCount).toBeGreaterThan(0);
  const positions = getPositions(tesselator);
  expect(positions.every(([, lat]) => lat >= -10 && lat <= 0)).toBe(true);
  expect(positions).toContainEqual([5, 0, 0]);
  const visibleEdges = getVisibleEdges(tesselator);
  expect(visibleEdges).toHaveLength(6);
  expect(visibleEdges.some(([a, b]) => a[1] === 0 && b[1] === 0)).toBe(false);
});

test('clips a pre-normalized XYZ polygon with a hole and interpolates seam altitude', () => {
  const tesselator = tessellatePolygons(
    [
      {
        positions: new Float64Array([
          160, 0, 10, 160, 30, 10, -160, 30, 30, -160, 0, 30, 160, 0, 10, 165, 10, 12, 175, 10, 18,
          175, 20, 18, 165, 20, 12, 165, 10, 12
        ]),
        holeIndices: [15]
      }
    ],
    {geographicClip: {}, normalize: false, positionFormat: 'XYZ', resolution: 6}
  );
  const positions = getPositions(tesselator);
  const seam = positions.filter(([x]) => Math.abs(x) === 180);
  expect(seam.length).toBeGreaterThanOrEqual(4);
  expect(seam.every(([, , z]) => z === 20)).toBe(true);
  expect(positions).toContainEqual([165, 0, 12.5]);
  expect(positions).toContainEqual([170, 10, 15]);
  // The chart sides have area 20 * 30 each, with a 10 * 10 hole on the east side.
  const indices = tesselator.get('indices')!;
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = Array.from(indices.subarray(i, i + 3), index => positions[index]);
    area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  }
  expect(area).toBeCloseTo(1100);
});

test('requires explicit pole selection for a once-winding ring', () => {
  expect(() => tessellatePolygons([southCap], {geographicClip: {}, positionFormat: 'XYZ'})).toThrow(
    '_geographicClip requires enclosedPole for a ring that encloses a pole'
  );
});

test('restores legacy polygon geometry when clipping is cleared', () => {
  const tesselator = tessellatePolygons([crossingPolygon]);
  const original = getPositions(tesselator);
  const originalIndices = Array.from(tesselator.get('indices')!);
  const originalEdges = getVisibleEdges(tesselator);
  expect(original).toHaveLength(5);
  expect(originalIndices).toHaveLength(6);
  expect(originalEdges.some(([a, b]) => Math.abs(a[0] - b[0]) === 340)).toBe(true);

  tesselator.updateGeometry({geographicClip: {}});
  expect(tesselator.instanceCount).toBe(10);
  tesselator.updateGeometry({geographicClip: null});
  expect(getPositions(tesselator)).toEqual(original);
  expect(Array.from(tesselator.get('indices')!)).toEqual(originalIndices);
  expect(getVisibleEdges(tesselator)).toEqual(originalEdges);
});

test('splits an antimeridian path into two capped parts', () => {
  const tesselator = tessellatePath(
    [
      [170, 20, 10],
      [-170, 20, 30]
    ],
    {
      geographicClip: {},
      positionFormat: 'XYZ'
    }
  );
  expect(getPositions(tesselator)).toEqual([
    [170, 20, 10],
    [180, 20, 20],
    [-180, 20, 20],
    [-170, 20, 30]
  ]);
  expect(Array.from(tesselator.get('segmentTypes')!.subarray(0, 4))).toEqual([3, 4, 3, 4]);
});

test('keeps the closing edge of a pre-normalized loop and subdivides each clipped part', () => {
  const tesselator = tessellatePath([170, 10, 170, 20, -170, 20, -170, 10], {
    geographicClip: {},
    normalize: false,
    loop: true,
    resolution: 5
  });
  const positions = getPositions(tesselator);
  const segments = tesselator.getPathSegmentIndices(0).map(i => [positions[i], positions[i + 1]]);
  expect(segments).toHaveLength(12);
  expect(segments.every(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) === 5)).toBe(true);
  expect(segments.filter(([a, b]) => a[1] === 10 && b[1] === 10)).toHaveLength(4);
});

test('PolygonLayer clips both sublayers and reuses geometry for equal options', async () => {
  const view = new CustomProjectionView({crs: '+proj=eqearth +lon_0=0 +datum=WGS84 +units=m'});
  await view.initialize();
  const viewport = view.makeViewport({
    width: 800,
    height: 450,
    viewState: {center: [0, 0, 0], zoom: 0}
  })!;
  const manager = new LayerManager(device, {viewport});
  manager.setProps({
    onError: error => {
      throw error;
    }
  });
  let layer = new PolygonLayer({
    data: [{polygon: crossingPolygon}],
    positionFormat: 'XY',
    _geographicClip: {latitudeRange: [-90, 90]}
  });
  try {
    manager.setLayers([layer]);
    const fill = layer.getSubLayers().find(child => child instanceof SolidPolygonLayer)!;
    const stroke = layer.getSubLayers().find(child => child instanceof PathLayer)!;
    expect(fill.getNumInstances()).toBe(10);
    expect(stroke.getNumInstances()).toBe(8);
    const polygonTesselator = fill.state.polygonTesselator as PolygonTesselator;
    const pathTesselator = stroke.state.pathTesselator as PathTesselator;
    const positions = getPositions(pathTesselator);
    for (const i of pathTesselator.getPathSegmentIndices(0)) {
      expect(Math.sign(positions[i][0])).toBe(Math.sign(positions[i + 1][0]));
    }

    const updateFill = vi.spyOn(polygonTesselator, 'updateGeometry');
    const updateStroke = vi.spyOn(pathTesselator, 'updateGeometry');
    layer = layer.clone({_geographicClip: {latitudeRange: [-90, 90]}});
    manager.setLayers([layer]);
    expect(updateFill).not.toHaveBeenCalled();
    expect(updateStroke).not.toHaveBeenCalled();

    layer = layer.clone({_geographicClip: null});
    manager.setLayers([layer]);
    expect(polygonTesselator.instanceCount).toBe(5);
    expect(pathTesselator.instanceCount).toBe(7);
  } finally {
    manager.finalize();
  }
});

test('GeoJsonLayer clips fills, outlines and lines, and leaves points unchanged', async () => {
  const view = new CustomProjectionView({crs: '+proj=eqearth +lon_0=0 +datum=WGS84 +units=m'});
  await view.initialize();
  const viewport = view.makeViewport({
    width: 800,
    height: 450,
    viewState: {center: [0, 0, 0], zoom: 0}
  })!;
  const manager = new LayerManager(device, {viewport});
  manager.setProps({
    onError: error => {
      throw error;
    }
  });
  const closedRing = [...(crossingPolygon as number[][]), (crossingPolygon as number[][])[0]];
  const geometries = [
    {type: 'Polygon', coordinates: [closedRing]},
    {
      type: 'LineString',
      coordinates: [
        [170, 0],
        [-170, 0]
      ]
    },
    {type: 'Point', coordinates: [179, 0]}
  ] as const;
  let layer = new GeoJsonLayer({
    id: 'geojson',
    data: geometries.map(geometry => ({type: 'Feature', properties: {}, geometry})) as any,
    _geographicClip: true
  });
  const getSubLayer = (id: string) =>
    layer.getSubLayers().find(child => child.id === `geojson-${id}`)!;
  const getInstanceCounts = () =>
    ['polygons-fill', 'polygons-stroke', 'linestrings', 'points-circle'].map(id =>
      getSubLayer(id).getNumInstances()
    );
  try {
    manager.setLayers([layer]);
    // Two closed quads, two open outlines, two line parts and one point.
    expect(getInstanceCounts()).toEqual([10, 8, 4, 1]);
    for (const id of ['polygons-stroke', 'linestrings']) {
      const pathTesselator = getSubLayer(id).state.pathTesselator as PathTesselator;
      const positions = getPositions(pathTesselator);
      for (const i of pathTesselator.getPathSegmentIndices(0)) {
        expect(Math.sign(positions[i][0]), id).toBe(Math.sign(positions[i + 1][0]));
      }
    }

    layer = layer.clone({_geographicClip: null});
    manager.setLayers([layer]);
    expect(getInstanceCounts()).toEqual([5, 7, 2, 1]);
  } finally {
    manager.finalize();
  }
});

test('re-clips polygon fills and outlines when the view seam changes', async () => {
  const shiftedView = new CustomProjectionView({crs: '+proj=eqearth +lon_0=-30 +datum=WGS84'});
  const defaultView = new CustomProjectionView({crs: '+proj=eqearth +datum=WGS84'});
  await Promise.all([shiftedView.initialize(), defaultView.initialize()]);
  const viewportOptions = {
    width: 800,
    height: 450,
    viewState: {center: [0, 0, 0] as [number, number, number], zoom: 0}
  };
  const viewport = shiftedView.makeViewport(viewportOptions)!;
  const manager = new LayerManager(device, {viewport});
  manager.setProps({
    onError: error => {
      throw error;
    }
  });
  const layer = new PolygonLayer({
    data: [
      {
        polygon: [
          [140, 10],
          [160, 10],
          [160, 30],
          [140, 30]
        ]
      }
    ],
    positionFormat: 'XY',
    _geographicClip: true
  });
  try {
    manager.setLayers([layer]);
    const fill = layer.getSubLayers().find(child => child instanceof SolidPolygonLayer)!;
    const stroke = layer.getSubLayers().find(child => child instanceof PathLayer)!;
    expect(fill.getNumInstances(), 'fill split at 150°').toBe(10);
    expect(stroke.getNumInstances(), 'outline split at 150°').toBe(8);

    manager.setViewports([defaultView.makeViewport(viewportOptions)!], [defaultView]);
    manager.updateLayers();
    expect(fill.getNumInstances(), 'fill stays whole at 180°').toBe(5);
    expect(stroke.getNumInstances(), 'outline stays whole at 180°').toBe(7);

    const overridden = layer.clone({
      _geographicClip: {seamLongitude: 150, latitudeRange: [15, 25]}
    });
    manager.setLayers([overridden]);
    const overriddenFill = overridden
      .getSubLayers()
      .find(child => child instanceof SolidPolygonLayer)!;
    const overriddenStroke = overridden.getSubLayers().find(child => child instanceof PathLayer)!;
    expect(overriddenFill.getNumInstances()).toBe(10);
    expect(overriddenStroke.getNumInstances()).toBe(4);
  } finally {
    manager.finalize();
  }
});

test('uses the latitude band from the CRS area of use', async () => {
  const view = new CustomProjectionView({
    crs: {
      type: 'ProjectedCRS',
      name: 'Equal Earth test extent',
      base_crs: {
        type: 'GeographicCRS',
        name: 'WGS 84',
        datum: {
          name: 'World Geodetic System 1984',
          ellipsoid: {semi_major_axis: 6378137, inverse_flattening: 298.257223563}
        }
      },
      conversion: {method: {name: 'Equal Earth'}, parameters: []},
      bbox: {west_longitude: -180, south_latitude: -10, east_longitude: 180, north_latitude: 10}
    }
  });
  await view.initialize();
  const viewport = view.makeViewport({
    width: 800,
    height: 450,
    viewState: {center: [0, 0, 0], zoom: 0}
  })!;
  const manager = new LayerManager(device, {viewport});
  manager.setProps({
    onError: error => {
      throw error;
    }
  });
  const layer = new PathLayer({
    data: [
      {
        path: [
          [0, 20],
          [10, 20]
        ]
      }
    ],
    positionFormat: 'XY',
    _geographicClip: true
  });
  try {
    manager.setLayers([layer]);
    expect(layer.getNumInstances()).toBe(0);

    const overridden = layer.clone({_geographicClip: {latitudeRange: [-10, 30]}});
    manager.setLayers([overridden]);
    expect(overridden.getNumInstances()).toBe(2);
  } finally {
    manager.finalize();
  }
});

test.each([
  {name: 'north at the antimeridian', startLatitude: 10, endLatitude: 30, seamLongitude: undefined},
  {
    name: 'south at the antimeridian',
    startLatitude: -70,
    endLatitude: -80,
    seamLongitude: undefined
  },
  {name: 'north at a shifted seam', startLatitude: 10, endLatitude: 30, seamLongitude: 150}
])(
  'fills both Equal Earth seam parts ($name)',
  async ({startLatitude, endLatitude, seamLongitude}) => {
    const centralLongitude = (seamLongitude ?? 180) - 180;
    const view = new CustomProjectionView({
      crs: `+proj=eqearth +lon_0=${centralLongitude} +datum=WGS84 +units=m`
    });
    await view.initialize();
    const viewport = view.makeViewport({
      width: 800,
      height: 450,
      viewState: {center: [0, 0, 0], zoom: 0}
    })!;
    const manager = new LayerManager(device, {viewport});
    manager.setProps({
      onError: error => {
        throw error;
      }
    });
    const layer = new SolidPolygonLayer({
      data: [
        {
          polygon: [
            [centralLongitude + 170, startLatitude],
            [centralLongitude - 170, startLatitude],
            [centralLongitude - 170, endLatitude],
            [centralLongitude + 170, endLatitude]
          ]
        }
      ],
      positionFormat: 'XY',
      _geographicClip: {seamLongitude}
    });
    try {
      manager.setLayers([layer]);
      const {vertexPositions, indices} = layer.getAttributeManager()!.getAttributes();
      const positions = vertexPositions.value as Float64Array;
      const triangleIndices = indices.value as Uint32Array;
      const areas = {east: 0, west: 0};
      for (let i = 0; i < triangleIndices.length; i += 3) {
        const triangle = Array.from(triangleIndices.subarray(i, i + 3)).flatMap(index =>
          Array.from(positions.subarray(index * 3, index * 3 + 2))
        );
        const direction = Math.sign(triangle[0]);
        expect(Math.sign(triangle[2])).toBe(direction);
        expect(Math.sign(triangle[4])).toBe(direction);
        areas[direction > 0 ? 'east' : 'west'] += Math.abs(getPolygonSignedArea(triangle));
      }

      const converter = viewport.crs.converter.WGS84;
      for (const [side, direction] of [
        ['east', 1],
        ['west', -1]
      ] as const) {
        const innerLongitude = centralLongitude + direction * 170;
        const outerLongitude = centralLongitude + direction * 180;
        const quad = [
          [innerLongitude, startLatitude],
          [outerLongitude, startLatitude],
          [outerLongitude, endLatitude],
          [innerLongitude, endLatitude]
        ].flatMap(position => converter.from(position));
        const expectedArea = Math.abs(getPolygonSignedArea(quad));
        expect(areas[side] / expectedArea, `${side} fill`).toBeCloseTo(1, 8);
      }
    } finally {
      manager.finalize();
    }
  }
);

test('submits no draw calls for a fully clipped extruded polygon', async () => {
  const view = new CustomProjectionView({crs: '+proj=eqearth +lon_0=0 +datum=WGS84 +units=m'});
  await view.initialize();
  const viewport = view.makeViewport({
    width: 800,
    height: 450,
    viewState: {center: [0, 0, 0], zoom: 0}
  })!;
  const manager = new LayerManager(device, {viewport});
  manager.setProps({
    onError: error => {
      throw error;
    }
  });
  const layer = new SolidPolygonLayer({
    data: [{polygon: crossingPolygon}],
    positionFormat: 'XY',
    _geographicClip: {},
    extruded: true,
    wireframe: true
  });
  const renderPass = device.beginRenderPass({});
  const draw = vi.spyOn(renderPass, 'draw');
  manager.context.renderPass = renderPass;
  try {
    manager.setLayers([layer]);
    layer._drawLayer({renderPass, shaderModuleProps: null, uniforms: {}, parameters: {}});
    expect(draw).toHaveBeenCalled();
    draw.mockClear();

    const clipped = layer.clone({_geographicClip: {latitudeRange: [-90, 0]}});
    manager.setLayers([clipped]);
    expect(clipped.getNumInstances()).toBe(0);
    clipped._drawLayer({renderPass, shaderModuleProps: null, uniforms: {}, parameters: {}});
    expect(draw).not.toHaveBeenCalled();
  } finally {
    renderPass.end();
    manager.finalize();
  }
});

test('keeps a polar sector across the antimeridian on the short interval', () => {
  // A Ross Sea sector from 170°E to 150°W that reaches the South Pole. Its pole edge is short,
  // and its ring does not wind around the pole, so it keeps the shortest longitude interval.
  const source = [170, -75, 170, -90, -150, -90, -150, -75, 170, -75];
  const polygons = clipPolygon(source, null, 2, {clip: {}});
  const area = polygons.reduce(
    (sum, {positions}) => sum + Math.abs(getPolygonSignedArea(positions)),
    0
  );
  expect(area).toBeCloseTo(40 * 15, 8);
});

test.each([{}, {seamLongitude: 150}, {enclosedPole: 'south'}] satisfies GeographicClip[])(
  'keeps a polar rectangle with a full-turn pole edge with %j',
  clip => {
    // The pole edge goes from -180° to 180°. Its shortest step is 0, so only the supplied
    // longitudes give the 360° x 15° band.
    const source = [-180, -75, -180, -90, 180, -90, 180, -75, -180, -75];
    const polygons = clipPolygon(source, null, 2, {clip});
    const area = polygons.reduce(
      (sum, {positions}) => sum + Math.abs(getPolygonSignedArea(positions)),
      0
    );
    expect(area).toBeCloseTo(360 * 15, 8);
  }
);

test('keeps a short antimeridian hole inside a polar rectangle on the short interval', () => {
  // Only the outer ring has a full-turn pole edge. The hole crosses the antimeridian on a short
  // 20° arc, so it must not take the supplied longitudes of the outer ring.
  const outer = [-180, -60, -180, -90, 180, -90, 180, -60, -180, -60];
  const hole = [170, -75, 170, -70, -170, -70, -170, -75, 170, -75];
  const polygons = clipPolygon([...outer, ...hole], [outer.length], 2, {clip: {}});
  const area = polygons.reduce((sum, {positions, holeIndices}) => {
    const rings = [...holeIndices, positions.length].map((end, i, ends) =>
      positions.slice(i ? ends[i - 1] : 0, end)
    );
    return rings.reduce((ringSum, ring, i) => {
      const ringArea = Math.abs(getPolygonSignedArea(ring));
      return ringSum + (i ? -ringArea : ringArea);
    }, sum);
  }, 0);
  expect(area).toBeCloseTo(360 * 30 - 20 * 5, 8);
});

test.each([180, 150])(
  'closes a once-winding hole at the pole inside a pole-closed outer ring at seam %d',
  seamLongitude => {
    const outer = [-180, -60, -180, -90, 180, -90, 180, -60, -180, -60];
    const hole = [-120, -80, 0, -84, 120, -80, -120, -80];
    const polygons = clipPolygon([...outer, ...hole], [outer.length], 2, {
      clip: {enclosedPole: 'south', seamLongitude}
    });
    // The fill ends at the hole boundary. The 4° dip adds 480 square degrees.
    expect(getClippedArea(polygons)).toBeCloseTo(360 * 20 + (240 * 4) / 2, 8);
  }
);

test('requires enclosedPole for a once-winding hole inside a pole-closed outer ring', () => {
  const outer = [-180, -60, -180, -90, 180, -90, 180, -60, -180, -60];
  const hole = [-120, -80, 0, -84, 120, -80, -120, -80];
  expect(() => clipPolygon([...outer, ...hole], [outer.length], 2, {clip: {}})).toThrow(
    '_geographicClip requires enclosedPole for a ring that encloses a pole'
  );
});

test('keeps the full-turn edges of a latitude band hole inside a polar rectangle', () => {
  // Like the ±180° corners of the outer ring, the ±180° corners of the hole make full-turn edges.
  const outer = [-180, -50, -180, -90, 180, -90, 180, -50, -180, -50];
  const hole = [-180, -70, 180, -70, 180, -65, -180, -65, -180, -70];
  const polygons = clipPolygon([...outer, ...hole], [outer.length], 2, {clip: {}});
  expect(getClippedArea(polygons)).toBeCloseTo(360 * 40 - 360 * 5, 8);
});

test.each([180, 150])(
  'moves an unrolled antimeridian hole into the chart with seamLongitude %d',
  seamLongitude => {
    // The unrolled hole goes from 175° to 195°. The clipper must cut it at the seam.
    const outer = [-180, -60, -180, -90, 180, -90, 180, -60, -180, -60];
    const hole = [175, -75, 175, -70, -165, -70, -165, -75, 175, -75];
    const polygons = clipPolygon([...outer, ...hole], [outer.length], 2, {
      clip: {seamLongitude}
    });
    expect(getClippedArea(polygons)).toBeCloseTo(360 * 30 - 20 * 5, 8);
    for (const {positions} of polygons) {
      for (let i = 0; i < positions.length; i += 2) {
        expect(positions[i]).toBeGreaterThanOrEqual(seamLongitude - 360);
        expect(positions[i]).toBeLessThanOrEqual(seamLongitude);
      }
    }
  }
);

describe.each([undefined, 180, 150])(
  'latitude band with full-turn edges, seam %s',
  seamLongitude => {
    const clip = {seamLongitude};
    const seam = seamLongitude ?? 180;
    const bands = {
      closed: [-180, 10, 180, 10, 180, 30, -180, 30, -180, 10],
      open: [-180, 10, -180, 30, 180, 30, 180, 10],
      'from 0° to 360°': [0, 10, 360, 10, 360, 30, 0, 30, 0, 10],
      // Only one long edge is a single step, so the shortest steps of the ring alone wind once.
      'one split edge': [-180, 10, 180, 10, 180, 30, 60, 30, -60, 30, -180, 30, -180, 10]
    };

    test.each(Object.entries(bands))('fills and outlines a band: %s', (_, ring) => {
      const polygons = clipPolygon(ring, null, 2, {clip});
      expect(getClippedArea(polygons)).toBeCloseTo(360 * 20, 8);
      const parts = clipPath(ring, 2, clip, true);
      for (const latitude of [10, 30]) {
        let span = 0;
        for (const part of parts) {
          for (let i = 2; i < part.length; i += 2) {
            if (part[i + 1] === latitude && part[i - 1] === latitude) {
              span += Math.abs(part[i] - part[i - 2]);
            }
          }
        }
        expect(span, `outline at ${latitude}°`).toBeCloseTo(360, 8);
      }
      for (const positions of [...polygons.map(polygon => polygon.positions), ...parts]) {
        for (let i = 0; i < positions.length; i += 2) {
          expect(positions[i]).toBeGreaterThanOrEqual(seam - 360 - 1e-9);
          expect(positions[i]).toBeLessThanOrEqual(seam + 1e-9);
        }
      }
    });
  }
);

test('requires enclosedPole for a ring that winds once with a full-turn step', () => {
  // One full turn east, then 10° west, 20° east and 10° west: the ring winds once.
  const ring = [-180, -70, 180, -70, 170, -65, -170, -65, -180, -70];
  expect(() => clipPolygon(ring, null, 2, {clip: {}})).toThrow('requires enclosedPole');
});

test('outlines a polar rectangle with a full-turn pole edge along its supplied longitudes', () => {
  // The fill keeps the full-turn pole edge and the full-turn top edge. The stroke must follow
  // the same edges, so both horizontal edges span the full 360° chart.
  const source = [-180, -75, -180, -90, 180, -90, 180, -75];
  const parts = clipPath(source, 2, {}, true);
  const horizontalSpan = (latitude: number) =>
    parts.reduce((sum, part) => {
      for (let i = 2; i < part.length; i += 2) {
        if (part[i + 1] === latitude && part[i - 1] === latitude) {
          sum += Math.abs(part[i] - part[i - 2]);
        }
      }
      return sum;
    }, 0);
  expect(horizontalSpan(-75)).toBe(360);
  expect(horizontalSpan(-90)).toBe(360);
});

test('outlines a full-turn latitude-band hole along its supplied longitudes', () => {
  // The fill keeps the ±360° edges of this hole of a pole-closed polygon. Its outline goes to
  // clipPath alone, without a pole edge, and must keep the two full-turn edges too.
  const hole = [-180, -70, 180, -70, 180, -65, -180, -65, -180, -70];
  const parts = clipPath(hole, 2, {}, true);
  const horizontalSpan = (latitude: number) =>
    parts.reduce((sum, part) => {
      for (let i = 2; i < part.length; i += 2) {
        if (part[i + 1] === latitude && part[i - 1] === latitude) {
          sum += Math.abs(part[i] - part[i - 2]);
        }
      }
      return sum;
    }, 0);
  expect(horizontalSpan(-70)).toBe(360);
  expect(horizontalSpan(-65)).toBe(360);
});

test('outlines a full-turn loop without turning its closing edge', () => {
  // After the full turn, the supplied step from 170° to -170° is -340°, and its shortest step is
  // +20°. The closing edge from -170° to -180° must stay a 10° step, not become a second turn.
  const ring = [-180, -70, 180, -70, 170, -65, -170, -65, -180, -70];
  const parts = clipPath(ring, 2, {}, true);
  let longitudeLength = 0;
  for (const part of parts) {
    for (let i = 2; i < part.length; i += 2) {
      longitudeLength += Math.abs(part[i] - part[i - 2]);
    }
  }
  expect(longitudeLength).toBeCloseTo(360 + 10 + 20 + 10, 9);
  // The projection wraps each vertex, so a position outside the chart would jump across the map.
  const longitudes = parts.flatMap(part => part.filter((_, i) => i % 2 === 0));
  expect(Math.max(...longitudes)).toBeLessThanOrEqual(180);
  expect(Math.min(...longitudes)).toBeGreaterThanOrEqual(-180);
});

/** The fill area in square degrees: outer rings minus holes. */
function getClippedArea(polygons: ReturnType<typeof clipPolygon>): number {
  return polygons.reduce((sum, {positions, holeIndices}) => {
    const rings = [...holeIndices, positions.length].map((end, i, ends) =>
      positions.slice(i ? ends[i - 1] : 0, end)
    );
    return rings.reduce((ringSum, ring, i) => {
      const ringArea = Math.abs(getPolygonSignedArea(ring));
      return ringSum + (i ? -ringArea : ringArea);
    }, sum);
  }, 0);
}

/** Renders one layer in an Equal Earth view and returns the first error, if any. */
async function getGeographicClipError(
  layer: GeoJsonLayer | SolidPolygonLayer | PathLayer
): Promise<unknown> {
  const view = new CustomProjectionView({crs: '+proj=eqearth +datum=WGS84 +units=m'});
  await view.initialize();
  const viewport = view.makeViewport({
    width: 800,
    height: 450,
    viewState: {center: [0, 0, 0], zoom: 0}
  })!;
  const manager = new LayerManager(device, {viewport});
  let error: unknown = null;
  manager.setProps({onError: (e: unknown) => (error ??= e)});
  try {
    manager.setLayers([layer]);
  } catch (e) {
    error ??= e;
  } finally {
    manager.finalize();
  }
  return error;
}

test.each([{}, null])('binary polygon indices with _geographicClip: %o', async geographicClip => {
  // Clipping adds vertices at the seam, so external indices would no longer match them.
  const layer = new SolidPolygonLayer({
    id: `binary-${geographicClip ? 'clip' : 'none'}`,
    data: {
      length: 1,
      startIndices: [0],
      attributes: {
        getPolygon: {
          value: new Float64Array([170, 10, -170, 10, -170, 20, 170, 20, 170, 10]),
          size: 2
        },
        indices: new Uint32Array([0, 1, 2, 0, 2, 3])
      }
    },
    positionFormat: 'XY',
    _normalize: false,
    _geographicClip: geographicClip
  });
  const error = await getGeographicClipError(layer);
  if (geographicClip) {
    expect(String(error)).toMatch(/_geographicClip supports binary getPolygon only/);
  } else {
    expect(error).toBeNull();
  }
});

test.each([true, null])('binary GeoJSON with _geographicClip: %o', async geographicClip => {
  const layer = new GeoJsonLayer({
    data: convertGeojsonToBinaryFeatureCollection([
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: [
            [170, 0],
            [-170, 0]
          ]
        }
      }
    ]) as any,
    _geographicClip: geographicClip
  });
  const error = await getGeographicClipError(layer);
  if (geographicClip) {
    expect(String(error)).toMatch(/_geographicClip supports binary getPath only/);
  } else {
    expect(error).toBeNull();
  }
});

test('PathLayer rejects _geographicClip with a coordinateOrigin offset', async () => {
  // Clipping runs on source positions, before the origin moves the path across the seam.
  const layer = new PathLayer({
    data: [
      {
        path: [
          [0, 10],
          [20, 10]
        ]
      }
    ],
    coordinateSystem: 'lnglat-offsets',
    coordinateOrigin: [170, 0, 0],
    getPath: d => d.path,
    positionFormat: 'XY',
    _geographicClip: {}
  });
  expect(String(await getGeographicClipError(layer))).toMatch(
    /does not support modelMatrix or a coordinateOrigin offset/
  );
});
