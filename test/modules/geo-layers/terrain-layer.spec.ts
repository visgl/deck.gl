// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {device, generateLayerTests, testLayer, testLayerAsync} from '@deck.gl/test-utils/vitest';
import {LayerManager, MapView} from '@deck.gl/core';
import {TerrainLayer, TileLayer, Tile2DHeader} from '@deck.gl/geo-layers';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {TerrainLoader} from '@loaders.gl/raster/terrain';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

const TEST_TERRAIN_MESH = {
  header: {
    boundingBox: [
      [-1, -1, 0],
      [1, 1, 1]
    ]
  },
  attributes: {
    positions: {
      size: 3,
      value: new Float32Array([-1, -1, 0, 1, -1, 0, 0, 1, 1])
    },
    normals: {
      size: 3,
      value: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1])
    },
    texCoords: {
      size: 2,
      value: new Float32Array([0, 0, 1, 0, 0.5, 1])
    }
  }
};

const fetchTerrainFixture: NonNullable<TerrainLayer['props']['fetch']> = (_url, {propName}) =>
  Promise.resolve(propName === 'texture' ? new ImageData(1, 1) : TEST_TERRAIN_MESH);

test('TerrainLayer applies the loaded elevation range with a stationary viewport', async () => {
  const viewport = new MapView().makeViewport({
    width: 100,
    height: 100,
    viewState: {longitude: -122, latitude: 37, zoom: 13, pitch: 50}
  })!;
  let layer = new TerrainLayer({
    elevationData: ['terrain/{z}/{x}/{y}.png'],
    fetch: fetchTerrainFixture
  });
  const layerManager = new LayerManager(device, {viewport});
  const readTileRange = () => {
    layerManager.updateLayers();
    return (layer.getSubLayers()[0] as TileLayer).props.zRange;
  };
  try {
    // TileLayer reports the loaded tiles inside its update: the scheduled refresh applies the range
    layerManager.setLayers([layer]);
    await expect.poll(readTileRange).toEqual([0, 1]);

    // Loads outside an update: the range grows at either end
    for (const [bounds, expected] of [
      [
        [-3, 0],
        [-3, 1]
      ],
      [
        [0, 4],
        [-3, 4]
      ]
    ]) {
      const tile = new Tile2DHeader({x: 0, y: 0, z: 0});
      tile.content = [
        {
          ...TEST_TERRAIN_MESH,
          header: {
            boundingBox: [
              [-1, -1, bounds[0]],
              [1, 1, bounds[1]]
            ]
          }
        },
        null
      ];
      const tileLayer = layer.getSubLayers()[0] as TileLayer;
      tileLayer.props.onViewportLoad?.([tile]);
      await expect.poll(readTileRange).toEqual(expected);
    }

    // The same URLs in a new array keep the range when another prop changes
    layer = layer.clone({elevationData: ['terrain/{z}/{x}/{y}.png'], opacity: 0.5});
    layerManager.setLayers([layer]);
    expect(readTileRange()).toEqual([-3, 4]);

    // New elevation data starts a new range
    layer = layer.clone({elevationData: 'other-terrain/{z}/{x}/{y}.png'});
    layerManager.setLayers([layer]);
    await expect.poll(readTileRange).toEqual([0, 1]);
  } finally {
    layerManager.finalize();
  }
});

class TestTerrainLayer extends TerrainLayer {
  static layerName = 'TestTerrainLayer';

  loadTerrain() {
    return TEST_TERRAIN_MESH as any;
  }
}

test('TerrainLayer#initializes its mesh sublayer with a WebGPU device', async ({skip}) => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    skip();
    return;
  }

  const viewport = new MapView({}).makeViewport({
    width: 100,
    height: 100,
    viewState: {longitude: 0, latitude: 0, zoom: 1}
  });
  const texture = webgpuDevice.createTexture({
    data: new Uint8Array([255, 128, 64, 255]),
    width: 1,
    height: 1
  });
  const errors: Error[] = [];
  const layerManager = new LayerManager(webgpuDevice, {viewport});
  layerManager.setProps({onError: error => errors.push(error)});
  const layer = new TestTerrainLayer({
    id: 'webgpu-terrain',
    elevationData: 'terrain.png',
    bounds: [-1, -1, 1, 1],
    texture: texture as any
  });

  webgpuDevice.handle.pushErrorScope('validation');
  layerManager.setLayers([layer]);

  const meshLayer = layer.getSubLayers()[0] as SimpleMeshLayer;
  expect(errors).toEqual([]);
  expect(meshLayer).toBeInstanceOf(SimpleMeshLayer);
  expect(meshLayer.state.model).toBeDefined();
  expect(await webgpuDevice.handle.popErrorScope()).toBeNull();

  layerManager.finalize();
  texture.destroy();
});

test('TerrainLayer', async () => {
  const testCases = generateLayerTests({
    Layer: TerrainLayer,
    sampleProps: {
      elevationData: 'terrain/{z}/{x}/{y}.png',
      texture: 'surface/{z}/{x}/{y}.png',
      fetch: fetchTerrainFixture,
      loaders: [TerrainLoader]
    },
    assert: (cond, msg) => expect(cond, msg).toBeTruthy(),
    onBeforeUpdate: ({testCase}) => console.log(testCase.title),
    onAfterUpdate: ({layer, subLayers}) => {
      if (layer.props.elevationData) {
        expect(subLayers[0] instanceof TileLayer, 'rendered TileLayer').toBeTruthy();
      }
    }
  });
  await testLayerAsync({Layer: TerrainLayer, testCases, onError: err => expect(err).toBeFalsy()});

  const testCasesNonTiled = generateLayerTests({
    Layer: TerrainLayer,
    sampleProps: {
      elevationData: 'terrain.png',
      fetch: fetchTerrainFixture,
      bounds: [-180, 85, 0, 0],
      loaders: [TerrainLoader]
    },
    assert: (cond, msg) => expect(cond, msg).toBeTruthy(),
    onBeforeUpdate: ({testCase}) => console.log(testCase.title),
    onAfterUpdate: ({layer, subLayers}) => {
      if (layer.props.elevationData) {
        expect(subLayers[0] instanceof SimpleMeshLayer, 'rendered SimpleMeshLayer').toBeTruthy();
      }
    }
  });
  await testLayerAsync({
    Layer: TerrainLayer,
    testCases: testCasesNonTiled,
    onError: err => expect(err).toBeFalsy()
  });
});

test('TerrainLayer#lodStrategy is forwarded to the tile layer', () => {
  testLayer({
    Layer: TerrainLayer,
    viewport: new MapView({}).makeViewport({
      width: 100,
      height: 100,
      viewState: {longitude: 0, latitude: 0, zoom: 4}
    }),
    testCases: [
      {
        props: {
          id: 'terrain-lod-strategy',
          elevationData: 'terrain/{z}/{x}/{y}.png',
          lodStrategy: 'coverage',
          fetch: () => new Promise(() => {})
        },
        onAfterUpdate: ({subLayers}) => {
          expect(subLayers[0], 'renders a TileLayer').toBeInstanceOf(TileLayer);
          expect(subLayers[0].props.lodStrategy, 'TileLayer lodStrategy').toBe('coverage');
        }
      }
    ],
    onError: err => {
      throw err;
    }
  });
});
