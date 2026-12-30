// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {Geometry} from '@luma.gl/engine';
import {GridLayer, HexagonLayer} from '@deck.gl/aggregation-layers';
import {Deck, MapView, TerrainController} from '@deck.gl/core';
import type {Layer} from '@deck.gl/core';
import {
  ArcLayer,
  BitmapLayer,
  ColumnLayer,
  IconLayer,
  LineLayer,
  PathLayer,
  PointCloudLayer,
  ScatterplotLayer,
  SolidPolygonLayer,
  TextLayer
} from '@deck.gl/layers';
import type {BitmapLayerProps} from '@deck.gl/layers';
import {ScenegraphLayer, SimpleMeshLayer} from '@deck.gl/mesh-layers';

import MeshLayer from '../../../../modules/geo-layers/src/mesh-layer/mesh-layer';

/** Width and height of the test canvas in CSS pixels. */
const SIZE = 100;
/** Longitude of the view center and of the test layers. */
const LONGITUDE = -122.4;
/** Latitude of the view center and of the test layers. */
const LATITUDE = 37.75;
/** Altitude of the surface that each layer draws at the view center, in meters. */
const ALTITUDE = 100;
/** Half size of the test polygons in degrees. They cover the center of the view. */
const HALF_SIZE = 0.001;
/** Index of the data object at the view center. The first object is outside the view. */
const PICKED_INDEX = 1;

/** Center position of each data object. */
const DATA: [number, number, number][] = [
  [LONGITUDE + 1, LATITUDE, ALTITUDE],
  [LONGITUDE, LATITUDE, ALTITUDE]
];
/** Props that all test layers share. */
const PROPS = {
  id: 'depth',
  data: DATA,
  pickable: true,
  getPosition: (d: [number, number, number]) => d
};
/** Accessors of the line and arc layers. */
const LINE_PROPS = {
  getSourcePosition: ([x, y, z]: number[]) => [x - HALF_SIZE, y, z] as [number, number, number],
  getTargetPosition: ([x, y, z]: number[]) => [x + HALF_SIZE, y, z] as [number, number, number],
  getWidth: 20
};
/** Opaque image for the bitmap and icon layers. */
const IMAGE = new ImageData(new Uint8ClampedArray(16 * 16 * 4).fill(255), 16, 16);

/** Returns the corners of a square around a point. */
function getSquare([x, y]: number[], z: number = ALTITUDE): [number, number, number][] {
  return [
    [x - HALF_SIZE, y - HALF_SIZE, z],
    [x + HALF_SIZE, y - HALF_SIZE, z],
    [x + HALF_SIZE, y + HALF_SIZE, z],
    [x - HALF_SIZE, y + HALF_SIZE, z]
  ];
}

/** Returns a flat square mesh with corners at -1 and 1, multiplied by a scale. */
function makeSquareMesh(scale: number = 1): Geometry {
  return new Geometry({
    topology: 'triangle-list',
    attributes: {
      positions: {
        size: 3,
        value: new Float32Array([
          ...[-1, -1, 0, 1, -1, 0, 1, 1, 0],
          ...[-1, -1, 0, 1, 1, 0, -1, 1, 0]
        ]).map(v => v * scale)
      },
      normals: {
        size: 3,
        value: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])
      },
      colors: {size: 4, value: new Uint8Array(24).fill(255), normalized: true},
      texCoords: {size: 2, value: new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1])}
    }
  });
}

/** Props of the grid and hexagon layers. One cell covers the view center. */
const AGGREGATION_PROPS = {
  ...PROPS,
  data: [DATA[PICKED_INDEX]],
  gpuAggregation: false,
  extruded: true,
  elevationRange: [ALTITUDE, ALTITUDE] as [number, number]
};

/** Layers that draw a surface at `ALTITUDE` at the view center, with the expected object index. */
const LAYERS: Record<string, [() => Layer, number]> = {
  ArcLayer: [() => new ArcLayer({...PROPS, ...LINE_PROPS, getHeight: 0}), PICKED_INDEX],
  BitmapLayer: [
    () => {
      const [sw, se, ne, nw] = getSquare(DATA[PICKED_INDEX]);
      return new BitmapLayer({id: 'depth', pickable: true, image: IMAGE, bounds: [sw, nw, ne, se]});
    },
    0
  ],
  'ColumnLayer with flat shading': [
    () =>
      new ColumnLayer({
        ...PROPS,
        getPosition: ([x, y]) => [x, y],
        radius: 50,
        getElevation: ALTITUDE,
        flatShading: true
      }),
    PICKED_INDEX
  ],
  'ColumnLayer with smooth shading': [
    () =>
      new ColumnLayer({
        ...PROPS,
        getPosition: ([x, y]) => [x, y],
        radius: 50,
        getElevation: ALTITUDE
      }),
    PICKED_INDEX
  ],
  GridLayer: [() => new GridLayer({...AGGREGATION_PROPS, cellSize: 200}), 0],
  HexagonLayer: [() => new HexagonLayer({...AGGREGATION_PROPS, radius: 200}), 0],
  IconLayer: [
    () =>
      new IconLayer({
        ...PROPS,
        iconAtlas: IMAGE,
        iconMapping: {square: {x: 0, y: 0, width: 16, height: 16}},
        getIcon: () => 'square',
        getSize: 40
      }),
    PICKED_INDEX
  ],
  LineLayer: [() => new LineLayer({...PROPS, ...LINE_PROPS}), PICKED_INDEX],
  MeshLayer: [
    // Tile3DLayer gives mesh vertices as offsets from the coordinate origin.
    () =>
      new MeshLayer({
        ...PROPS,
        data: [0],
        coordinateSystem: 'meter-offsets',
        coordinateOrigin: DATA[PICKED_INDEX],
        getPosition: [0, 0, 0],
        mesh: makeSquareMesh(50),
        pbrMaterial: {pbrMetallicRoughness: {baseColorFactor: [1, 1, 1, 1]}}
      } as any),
    0
  ],
  PathLayer: [
    () =>
      new PathLayer({
        ...PROPS,
        getPath: d => [LINE_PROPS.getSourcePosition(d), LINE_PROPS.getTargetPosition(d)],
        widthUnits: 'pixels',
        getWidth: 20
      }),
    PICKED_INDEX
  ],
  PointCloudLayer: [() => new PointCloudLayer({...PROPS, pointSize: 20}), PICKED_INDEX],
  ScatterplotLayer: [
    () => new ScatterplotLayer({...PROPS, radiusUnits: 'pixels', getRadius: 20}),
    PICKED_INDEX
  ],
  ScenegraphLayer: [
    // The vertical scale makes the box almost flat, so that its top is at `ALTITUDE`.
    () =>
      new ScenegraphLayer({
        ...PROPS,
        scenegraph: '/test/data/BoxAnimated.glb',
        getScale: [50, 50, 0.001]
      }),
    PICKED_INDEX
  ],
  SimpleMeshLayer: [
    () => new SimpleMeshLayer({...PROPS, mesh: makeSquareMesh(), sizeScale: 50}),
    PICKED_INDEX
  ],
  SolidPolygonLayer: [
    () => new SolidPolygonLayer({...PROPS, getPolygon: d => getSquare(d)}),
    PICKED_INDEX
  ],
  'SolidPolygonLayer with extrusion': [
    () =>
      new SolidPolygonLayer({
        ...PROPS,
        getPolygon: d => getSquare(d, 0),
        extruded: true,
        getElevation: ALTITUDE
      }),
    PICKED_INDEX
  ],
  'TextLayer background': [
    () =>
      new TextLayer({
        ...PROPS,
        getText: () => ' ',
        getSize: 40,
        background: true,
        backgroundPadding: [20, 20]
      }),
    PICKED_INDEX
  ],
  'TextLayer characters': [
    () => new TextLayer({...PROPS, getText: () => '█', getSize: 40, characterSet: '█'}),
    PICKED_INDEX
  ],
  // The view center is in the transparent middle of the letter
  'TextLayer gap in a character': [
    () => new TextLayer({...PROPS, getText: () => 'O', getSize: 80}),
    PICKED_INDEX
  ]
};

/** Draws a layer and picks the object and its height at the view center. */
async function pickCenter(type: 'webgl' | 'webgpu', layer: Layer, pitch: number = 0) {
  const errors: string[] = [];
  const deck = new Deck({
    width: SIZE,
    height: SIZE,
    useDevicePixels: false,
    deviceProps: {type, adapters: [type === 'webgpu' ? webgpuAdapter : webgl2Adapter]},
    views: new MapView(),
    viewState: {longitude: LONGITUDE, latitude: LATITUDE, zoom: 15, pitch},
    layers: [layer],
    onError: error => {
      errors.push(error.message);
    }
  });
  try {
    const point = {x: SIZE / 2, y: SIZE / 2, unproject3D: true};
    // Images, fonts and models load asynchronously.
    await expect
      .poll(async () => deck.isInitialized && (await deck.pickObjectAsync(point)), {timeout: 10000})
      .toBeTruthy();
    const info = (await deck.pickObjectAsync(point))!;
    expect(errors, 'no error').toEqual([]);
    return info;
  } finally {
    // @ts-expect-error protected member
    const ownedDevice = deck.device;
    deck.finalize();
    ownedDevice?.destroy();
  }
}

for (const type of ['webgl', 'webgpu'] as const) {
  test(`depthPicking#overlapping picks on different canvases on ${type}`, async context => {
    if (type === 'webgpu' && !(await getWebGPUTestDevice())) return context.skip();
    const smallSize = 32;
    const canvases = [SIZE, smallSize].map(size => {
      const canvas = document.createElement('canvas');
      canvas.id = `depth-picking-${size}`;
      canvas.style.width = canvas.style.height = `${size}px`;
      document.body.appendChild(canvas);
      return canvas;
    });
    const errors: Error[] = [];
    const deck = new Deck({
      _canvases: canvases,
      useDevicePixels: false,
      deviceProps: {type, adapters: [type === 'webgpu' ? webgpuAdapter : webgl2Adapter]},
      pickAsync: 'async',
      views: canvases.map(({id}) => new MapView({id, canvasId: id})),
      viewState: {longitude: LONGITUDE, latitude: LATITUDE, zoom: 14},
      layers: [LAYERS.ScatterplotLayer[0]()],
      onError: error => errors.push(error)
    });
    try {
      await expect.poll(() => deck.isInitialized).toBe(true);
      const [center, pointer] = await Promise.all([
        deck['_pickPositionAsyncForController'](SIZE / 2, SIZE / 2, canvases[0].id),
        deck.pickObjectAsync({x: smallSize / 2, y: smallSize / 2, canvasId: canvases[1].id})
      ]);
      expect(errors).toEqual([]);
      expect(pointer?.viewport?.id).toBe(canvases[1].id);
      expect(center?.viewport?.id).toBe(canvases[0].id);
      expect(Math.abs(center!.coordinate![2] - ALTITUDE)).toBeLessThan(2);
    } finally {
      const ownedDevice = deck['device'];
      deck.finalize();
      ownedDevice?.destroy();
      for (const canvas of canvases) canvas.remove();
    }
  });

  for (const [name, [makeLayer, index]] of Object.entries(LAYERS)) {
    test(`depthPicking#${name} on ${type}`, async context => {
      if (type === 'webgpu' && !(await getWebGPUTestDevice())) return context.skip();
      const info = await pickCenter(type, makeLayer());
      expect(info.index, 'picked object').toBe(index);
      expect(info.coordinate?.length, 'the coordinate has a height').toBe(3);
      expect(
        Math.abs(info.coordinate![2] - ALTITUDE),
        `picked height ${info.coordinate![2]} is within 2 m of the surface`
      ).toBeLessThan(2);
    });
  }
}

// WebGL is not tested: there the picked depth is still interpolated between the corners (#11281)
test('depthPicking#BitmapLayer in a tilted view on webgpu', async ({skip}) => {
  if (!(await getWebGPUTestDevice())) return skip();
  // The corners have different depths, and the depth is not linear between them
  const halfSize = 10 * HALF_SIZE;
  const bounds: BitmapLayerProps['bounds'] = [
    [LONGITUDE - halfSize, LATITUDE - halfSize, ALTITUDE],
    [LONGITUDE - halfSize, LATITUDE + halfSize, ALTITUDE],
    [LONGITUDE + halfSize, LATITUDE + halfSize, ALTITUDE],
    [LONGITUDE + halfSize, LATITUDE - halfSize, ALTITUDE]
  ];
  const layer = new BitmapLayer({id: 'depth', pickable: true, image: IMAGE, bounds});
  const info = await pickCenter('webgpu', layer, 50);
  expect(info.index, 'picked object').toBe(0);
  expect(
    Math.abs(info.coordinate![2] - ALTITUDE),
    `picked height ${info.coordinate![2]} is within 2 m of the surface`
  ).toBeLessThan(2);
});

test('TerrainController#follows the center of a pitched mesh on WebGPU', async ({skip}) => {
  if (!(await getWebGPUTestDevice())) return skip();
  const errors: Error[] = [];
  const deck = new Deck({
    width: 400,
    height: 400,
    useDevicePixels: false,
    deviceProps: {type: 'webgpu', adapters: [webgpuAdapter]},
    views: new MapView({controller: {type: TerrainController}}),
    initialViewState: {longitude: LONGITUDE, latitude: LATITUDE, zoom: 15, pitch: 50, bearing: 30},
    layers: [
      new MeshLayer({
        id: 'terrain',
        data: [0],
        pickable: '3d',
        coordinateSystem: 'meter-offsets',
        coordinateOrigin: DATA[PICKED_INDEX],
        getPosition: [0, 0, 0],
        mesh: makeSquareMesh(500),
        pbrMaterial: {pbrMetallicRoughness: {baseColorFactor: [1, 1, 1, 1]}}
      })
    ],
    onError: error => errors.push(error)
  });
  try {
    await expect
      .poll(() => Math.abs((deck.getViewports()[0]?.position[2] ?? 0) - ALTITUDE), {
        timeout: 10000
      })
      .toBeLessThan(2);
    expect(errors).toEqual([]);
  } finally {
    const ownedDevice = deck['device'];
    deck.finalize();
    ownedDevice?.destroy();
  }
});
