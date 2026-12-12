// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {testLayer, generateLayerTests} from '@deck.gl/test-utils/vitest';
import {LayerManager, MapView} from '@deck.gl/core';
import {HexagonLayer, WebGLAggregator, CPUAggregator} from '@deck.gl/aggregation-layers';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import * as FIXTURES from 'deck.gl-test/data';
import {device} from '@deck.gl/test-utils/vitest';
import {WebGPUHexagonAggregator} from '../../../modules/aggregation-layers/src/hexagon-layer/webgpu-hexagon-aggregator';

const SAMPLE_PROPS = {
  data: FIXTURES.points.slice(0, 3),
  getPosition: d => d.COORDINATES
  // gpuAggregation: false
};

test('HexagonLayer#WebGPU renders with automatic compute domains', async ({skip}) => {
  const webgpuDevice = await getWebGPUTestDevice();

  if (!webgpuDevice) {
    skip();
    return;
  }

  const viewport = new MapView().makeViewport({
    width: 100,
    height: 100,
    viewState: {longitude: -122, latitude: 38, zoom: 10}
  });
  const errors: Error[] = [];
  const layerManager = new LayerManager(webgpuDevice, {viewport});
  layerManager.setProps({onError: error => errors.push(error)});

  const layer = new HexagonLayer({
    id: 'webgpu-hexagons',
    ...SAMPLE_PROPS,
    gpuAggregation: true,
    radius: 1000,
    extruded: true
  });

  webgpuDevice.handle.pushErrorScope('validation');
  layerManager.setLayers([layer]);

  expect(errors).toEqual([]);
  expect(layer.state.aggregator).toBeInstanceOf(WebGPUHexagonAggregator);
  await vi.waitFor(
    () => {
      layer.draw({
        shaderModuleProps: {
          project: {
            viewport,
            coordinateSystem: 'lnglat',
            coordinateOrigin: [0, 0, 0],
            devicePixelRatio: 1
          }
        }
      } as any);
      expect(layer.state.aggregator.isLoaded).toBe(true);
    },
    {timeout: 10000}
  );
  layerManager.updateLayers();
  expect(
    layerManager
      .getLayers()
      .some(
        renderedLayer =>
          renderedLayer.id.startsWith('webgpu-hexagons') && renderedLayer.getModels().length > 0
      )
  ).toBe(true);

  await webgpuDevice.handle.queue.onSubmittedWorkDone();
  expect(await webgpuDevice.handle.popErrorScope()).toBeNull();

  layerManager.finalize();
});

test('HexagonLayer', () => {
  const testCases = generateLayerTests({
    Layer: HexagonLayer,
    sampleProps: {
      ...SAMPLE_PROPS,
      // Keep the WebGL bin grid small when the generated radius case uses one meter.
      data: [
        {COORDINATES: [-122.4, 37.78]},
        {COORDINATES: [-122.3999, 37.7801]},
        {COORDINATES: [-122.3998, 37.7802]}
      ]
    },
    assert: (cond, msg) => expect(cond, msg).toBeTruthy(),
    onBeforeUpdate: ({testCase}) => console.log(testCase.title),
    onAfterUpdate({layer}) {
      expect(layer.state.aggregator, 'should have aggregator').toBeTruthy();
    }
  });

  testLayer({Layer: HexagonLayer, testCases, onError: err => expect(err).toBeFalsy()});
});

test('HexagonLayer#getAggregatorType', () => {
  if (!WebGLAggregator.isSupported(device)) {
    console.log('GPU aggregation not supported, skipping');
    return;
  }
  testLayer({
    Layer: HexagonLayer,
    onError: err => expect(err).toBeFalsy(),
    testCases: [
      {
        title: 'Default',
        props: SAMPLE_PROPS,
        onAfterUpdate({layer}) {
          expect(
            layer.state.aggregator instanceof WebGLAggregator,
            'By default should use GPU Aggregation'
          ).toBeTruthy();
        }
      },
      {
        title: 'Disable gpuAggregation',
        updateProps: {
          gpuAggregation: false
        },
        onAfterUpdate({layer}) {
          expect(
            layer.state.aggregator instanceof CPUAggregator,
            'Should use CPU Aggregation (gpuAggregation: false)'
          ).toBeTruthy();
        }
      },
      {
        title: 'Enable gpuAggregation',
        updateProps: {
          gpuAggregation: true
        },
        onAfterUpdate({layer}) {
          expect(
            layer.state.aggregator instanceof WebGLAggregator,
            'Should use GPU Aggregation (gpuAggregation: true)'
          ).toBeTruthy();
        }
      },
      {
        title: 'fallback to CPU aggregation',
        updateProps: {
          getColorValue: points => points.length
        },
        onAfterUpdate({layer, subLayers, spies}) {
          expect(
            layer.state.aggregator instanceof CPUAggregator,
            'Should use CPU Aggregation (getColorValue)'
          ).toBeTruthy();
        }
      },
      {
        title: 'fallback to CPU aggregation',
        updateProps: {
          getElevationValue: points => points.length
        },
        onAfterUpdate({layer, subLayers, spies}) {
          expect(
            layer.state.aggregator instanceof CPUAggregator,
            'Should use CPU Aggregation (getElevationValue)'
          ).toBeTruthy();
        }
      }
    ]
  });
});

test('HexagonLayer#non-iterable data', () => {
  const dataNonIterable = {
    length: 3,
    positions: FIXTURES.points.slice(0, 3).flatMap(d => d.COORDINATES),
    weights: FIXTURES.points.slice(0, 3).map(d => d.SPACES)
  } as const;

  testLayer({
    Layer: HexagonLayer,
    onError: err => expect(err).toBeFalsy(),
    testCases: [
      {
        title: 'Non-iterable data with constant weights',
        props: {
          data: dataNonIterable,
          cellSize: 400,
          getPosition: (_, {index}) => [
            dataNonIterable.positions[index * 2],
            dataNonIterable.positions[index * 2 + 1]
          ],
          getColorWeight: 1,
          getElevationWeight: 1
        },
        onAfterUpdate: ({subLayer}) => {
          console.log('Layer updated with constant get*Weight accessors');
        }
      },
      {
        title: 'Non-iterable data with accessors',
        updateProps: {
          getColorWeight: (_, {index, data}) => {
            expect(
              Number.isFinite(index) && data,
              'point index and context are populated'
            ).toBeTruthy();
            return (data as any).weights[index * 2];
          },
          getElevationWeight: (_, {index, data}) => {
            expect(
              Number.isFinite(index) && data,
              'point index and context are populated'
            ).toBeTruthy();
            return (data as any).weights[index * 2];
          },
          updateTriggers: {
            getColorWeight: 1,
            getElevationWeight: 1
          }
        },
        onAfterUpdate: ({subLayer}) => {
          console.log('Layer updated with get*Weight accessors and non-iterable data');
        }
      },
      {
        title: 'Non-iterable data with custom aggregation',
        updateProps: {
          getColorValue: (points, {indices, data: {weights}}) => {
            expect(indices && weights, 'context is populated').toBeTruthy();
            return points.length;
          },
          getElevationValue: (points, {indices, data: {weights}}) => {
            expect(indices && weights, 'context is populated').toBeTruthy();
            return points.length;
          },
          updateTriggers: {
            getColorValue: 1,
            getElevationValue: 1
          }
        },
        onAfterUpdate: ({subLayer}) => {
          console.log('Layer updated with get*Value accessors and non-iterable data');
        }
      }
    ]
  });
});

test('Hexagon picking retains bin metadata when inverse projection fails', () => {
  const viewport = new MapView().makeViewport({
    width: 100,
    height: 100,
    viewState: {longitude: 0, latitude: 0, zoom: 1}
  })!;
  const layer = new HexagonLayer({id: 'failed-inverse-picking'});
  const manager = new LayerManager(device, {viewport});
  try {
    manager.setLayers([layer]);
    vi.spyOn(layer.state.aggregator, 'getBin').mockReturnValue({
      id: [0, 0],
      value: [1, 2],
      count: 3
    });
    layer.state.unpreproject = () => {
      throw new Error('Outside inverse domain');
    };
    const result = layer.getPickingInfo({
      info: {index: 0, coordinate: [0, 0]} as any,
      mode: 'hover',
      sourceLayer: null
    });
    expect(result.coordinate).toBeNull();
    expect(result.object).toMatchObject({
      position: null,
      col: 0,
      row: 0,
      colorValue: 1,
      elevationValue: 2,
      count: 3
    });
  } finally {
    manager.finalize();
  }
});

test.each([
  ['CPU', false],
  ['GPU', true]
])('Hexagon picking returns bin positions near the data (%s, #9631)', (_, gpuAggregation) => {
  const data = [
    [-0.12, 51.5],
    [-0.11, 51.51],
    [-2.24, 53.48]
  ];
  const viewport = new MapView().makeViewport({
    width: 800,
    height: 600,
    viewState: {longitude: -1, latitude: 52.5, zoom: 6}
  })!;
  const layer = new HexagonLayer<number[]>({
    id: 'hexagon-picking-position',
    data,
    getPosition: d => d as [number, number],
    radius: 1000,
    gpuAggregation
  });
  const manager = new LayerManager(device, {viewport});
  try {
    manager.setLayers([layer]);
    const {aggregator} = layer.state;
    // The GPU aggregator runs on draw
    layer.draw({
      shaderModuleProps: {
        project: {
          viewport,
          coordinateSystem: 'lnglat',
          coordinateOrigin: [0, 0, 0],
          devicePixelRatio: 1
        }
      }
    } as any);
    let filledBins = 0;
    for (let index = 0; index < aggregator.binCount; index++) {
      if (!aggregator.getBin(index)?.count) continue; // eslint-disable-line no-continue
      filledBins++;
      const {position, count} = layer.getPickingInfo({
        info: {index, coordinate: null} as any,
        mode: 'hover',
        sourceLayer: null
      }).object!;
      expect(position).not.toBeNull();
      // The bin center is within one hexagon radius (1 km) of a point in the bin
      const nearest = Math.min(
        ...data.map(p =>
          Math.hypot((p[0] - position![0]) * Math.cos((p[1] * Math.PI) / 180), p[1] - position![1])
        )
      );
      expect(nearest * 111_320).toBeLessThan(1000);
      expect(count).toBeGreaterThan(0);
    }
    expect(filledBins).toBeGreaterThanOrEqual(2);
  } finally {
    manager.finalize();
  }
});
