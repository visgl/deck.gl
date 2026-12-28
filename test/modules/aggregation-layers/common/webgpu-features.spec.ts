// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {OrthographicView} from '@deck.gl/core';
import {
  ContourLayer,
  GridLayer,
  HexagonLayer,
  ScreenGridLayer,
  _GraphScreenGridAggregator as GraphScreenGridAggregator
} from '@deck.gl/aggregation-layers';
import {DataFilterExtension} from '@deck.gl/extensions';
import {testLayerAsync} from '@deck.gl/test-utils/vitest';
import {WebGPUAggregator} from '../../../../modules/aggregation-layers/src/common/aggregator/webgpu-aggregator/webgpu-aggregator';

for (const filtering of [false, true]) {
  test(`Grid compute domains, picking, and scales (filtering=${filtering})`, async ({skip}) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const callback = vi.fn();
    const errors: Error[] = [];
    device.handle.pushErrorScope('validation');
    try {
      await testLayerAsync({
        Layer: GridLayer,
        device,
        viewport: new OrthographicView().makeViewport({
          width: 200,
          height: 200,
          viewState: {target: [0, 0, 0], zoom: 0}
        }),
        onError: error => {
          errors.push(error);
        },
        testCases: [
          {
            props: {
              data: [
                {position: [2, 2], value: 2, filter: 0},
                {position: [3, 3], value: 3, filter: 2},
                {position: [22, 22], value: 4, filter: 0}
              ],
              getPosition: d => d.position,
              getColorWeight: d => d.value,
              getElevationWeight: d => d.value,
              cellSize: 10,
              pickable: true,
              onSetColorDomain: callback,
              extensions: filtering ? [new DataFilterExtension({filterSize: 1})] : [],
              getFilterValue: d => d.filter,
              filterRange: [0, 1]
            },
            async onAfterUpdate({layer}) {
              const aggregator = layer.state.aggregator;
              expect(aggregator).toBeInstanceOf(WebGPUAggregator);
              await vi.waitFor(() => expect(aggregator.getResultValues(0)).not.toBeNull(), {
                timeout: 10000
              });
              expect(aggregator.getResultDomain(0)).toEqual(filtering ? [2, 4] : [4, 5]);
              const pickedIndex = Array.from({length: aggregator.binCount}, (_, i) => i).find(i =>
                aggregator.getBin(i)
              )!;
              expect(
                layer.getPickingInfo({info: {index: pickedIndex}} as any).object.count
              ).toBeGreaterThan(0);
              expect(callback).toHaveBeenCalledWith(filtering ? [2, 4] : [4, 5]);
              const bins = Array.from({length: aggregator.binCount}, (_, i) =>
                aggregator.getBin(i)
              ).filter(Boolean);
              expect(bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(filtering ? 2 : 3);
              for (const scaleType of ['quantile', 'ordinal']) {
                const scaled = layer.state.colors.update({
                  scaleType,
                  lowerPercentile: 0,
                  upperPercentile: 100
                });
                expect(scaled.domain).toEqual(scaleType === 'quantile' ? [0, 99] : [0, 1]);
              }
              layer.state.colors.update({
                scaleType: 'linear',
                lowerPercentile: 25,
                upperPercentile: 75
              });
              expect(layer.state.colors.cutoff).not.toBeNull();
            }
          }
        ]
      });
      expect(errors).toEqual([]);
    } finally {
      expect(await device.handle.popErrorScope()).toBeNull();
    }
  });
}

test('ScreenGrid compute supports automatic domains and picking metadata', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const errors: Error[] = [];
  await testLayerAsync({
    Layer: ScreenGridLayer,
    device,
    viewport: new OrthographicView().makeViewport({
      width: 100,
      height: 100,
      viewState: {target: [0, 0, 0], zoom: 0}
    }),
    onError: error => {
      errors.push(error);
    },
    testCases: [
      {
        props: {
          data: [
            [0, 0],
            [1, 1]
          ],
          getPosition: p => p,
          getWeight: 2,
          pickable: true,
          cellSizePixels: 100
        },
        async onAfterUpdate({layer}) {
          const aggregator = layer.state.aggregator;
          expect(aggregator).toBeInstanceOf(WebGPUAggregator);
          await vi.waitFor(() => expect(aggregator.getResultValues(0)).not.toBeNull(), {
            timeout: 10000
          });
          expect(aggregator.getResultDomain(0)).toEqual([4, 4]);
          expect(aggregator.getBin(0).count).toBe(2);
        }
      }
    ]
  });
  expect(errors).toEqual([]);
});

test('ScreenGrid applies clipping before reduction and updates extension uniforms', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const {ClipExtension} = await import('@deck.gl/extensions');
  await testLayerAsync({
    Layer: ScreenGridLayer,
    device,
    viewport: new OrthographicView().makeViewport({
      width: 100,
      height: 100,
      viewState: {target: [0, 0, 0], zoom: 0}
    }),
    onError: error => {
      throw error;
    },
    testCases: [
      {
        props: {
          data: [
            [0, 0],
            [20, 20]
          ],
          getPosition: p => p,
          getWeight: 2,
          cellSizePixels: 100,
          extensions: [new ClipExtension()],
          clipByInstance: true,
          clipBounds: [-10, -10, 10, 10]
        },
        async onAfterUpdate({layer}) {
          await vi.waitFor(
            () => expect(layer.state.aggregator.getResultDomain(0)).toEqual([2, 2]),
            {timeout: 10000}
          );
        }
      },
      {
        updateProps: {clipBounds: [-30, -30, 30, 30]},
        async onAfterUpdate({layer}) {
          await vi.waitFor(
            () => expect(layer.state.aggregator.getResultDomain(0)).toEqual([4, 4]),
            {timeout: 10000}
          );
        }
      }
    ]
  });
});

test('Compute metadata discards stale readbacks and handles empty input', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const {Buffer} = await import('@luma.gl/core');
  const {GPUVector} = await import('@luma.gl/graph/api');
  const {WebGPUGridAggregator} = await import(
    '../../../../modules/aggregation-layers/src/grid-layer/webgpu-grid-aggregator'
  );
  const buffer = device.createBuffer({
    data: new Float32Array([0.1, 0.1, 0, 0.2, 0.2, 0, 2, 3]),
    usage: Buffer.STORAGE | Buffer.COPY_DST
  });
  const positions = new GPUVector({
    type: 'buffer',
    name: 'positions',
    format: 'float32x3',
    buffer,
    length: 2,
    ownsBuffer: false
  });
  const weights = new GPUVector({
    type: 'buffer',
    name: 'weights',
    format: 'float32',
    buffer,
    length: 2,
    byteOffset: 24,
    ownsBuffer: false
  });
  const aggregator = new WebGPUGridAggregator(device);
  const onUpdate = vi.fn();
  try {
    const viewport = new OrthographicView().makeViewport({
      width: 100,
      height: 100,
      viewState: {target: [0, 0, 0], zoom: 0}
    });
    aggregator.setProps({
      positions,
      weights: [weights, weights],
      attributes: {},
      pointCount: 2,
      readback: true,
      operations: ['SUM', 'SUM'],
      binIdRange: [
        [0, 1],
        [0, 1]
      ],
      binOptions: {cellSizeCommon: [1, 1], cellOriginCommon: [0, 0]},
      onUpdate,
      shaderModuleProps: {
        project: {
          viewport,
          coordinateSystem: 'cartesian',
          coordinateOrigin: [0, 0, 0],
          devicePixelRatio: 1
        }
      }
    });
    aggregator.preDraw();
    aggregator.setProps({pointCount: 0});
    aggregator.preDraw();
    await vi.waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(2), {timeout: 10000});
    expect(aggregator.isLoaded).toBe(true);
    expect(aggregator.getResultDomain(0)).toEqual([0, 0]);
    expect(aggregator.getResultValues(0)![0]).toBeNaN();
    expect(aggregator.getBin(0)).toBeNull();
    const onError = vi.fn();
    aggregator.setProps({pointCount: 2, onError});
    const read = vi
      .spyOn((aggregator as any).valueBuffer, 'readAsync')
      .mockRejectedValueOnce(new Error('transient mapping failure'));
    aggregator.preDraw();
    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(aggregator.isLoaded).toBe(false);
    aggregator.preDraw();
    await vi.waitFor(() => expect(aggregator.isLoaded).toBe(true));
    expect(aggregator.getResultDomain(0)).toEqual([5, 5]);
    read.mockRestore();
  } finally {
    aggregator.destroy();
    positions.destroy();
    weights.destroy();
    buffer.destroy();
  }
});

for (const colorDomain of [null, [0, 4]] as ([number, number] | null)[]) {
  test(`ScreenGrid keeps its cell layer when the view moves (colorDomain=${colorDomain})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const getViewport = (x: number) =>
      new OrthographicView().makeViewport({
        width: 100,
        height: 100,
        viewState: {target: [x, 0, 0], zoom: 0}
      });
    const models: unknown[] = [];
    let pendingCount = 0;
    const recordModel = ({layer, subLayers}) => {
      expect(subLayers).toHaveLength(1);
      models.push(subLayers[0].getModels()[0]);
      // A cell without a bin must not be picked
      const {isLoaded} = layer.state.aggregator;
      expect(subLayers[0].props.pickable).toBe(isLoaded);
      if (!isLoaded) pendingCount++;
    };
    await testLayerAsync({
      Layer: ScreenGridLayer,
      device,
      viewport: getViewport(0),
      onError: error => expect(error).toBeFalsy(),
      testCases: [
        {
          props: {
            data: [
              {position: [2, 2], weight: 1},
              {position: [3, 3], weight: 2},
              {position: [45, 2], weight: 4}
            ],
            getPosition: d => d.position,
            getWeight: d => d.weight,
            cellSizePixels: 20,
            pickable: true,
            colorDomain
          },
          onAfterUpdate: params => {
            // The first color domain arrives after the first aggregation
            if (params.layer.isLoaded) recordModel(params);
          }
        },
        // From here on, also check the frames in which the new domain is not ready
        {viewport: getViewport(1), onAfterUpdate: recordModel},
        {
          // The point with the largest weight leaves the view
          viewport: getViewport(-20),
          onAfterUpdate: params => {
            recordModel(params);
            if (!colorDomain && params.layer.isLoaded) {
              expect(params.layer.state.aggregator.getResultDomain(0)[1]).toBe(3);
            }
          }
        }
      ]
    });
    expect(models[0]).toBeTruthy();
    expect(new Set(models).size).toBe(1);
    expect(pendingCount).toBeGreaterThan(0);
  });
}

for (const graph of [false, true]) {
  test(`ScreenGrid does not draw resized outputs before they are filled (graph=${graph})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    /** For each draw of the cells: whether an aggregation has filled the resized outputs. */
    const drawsWithOutput: boolean[] = [];
    const spies: {mockRestore: () => void}[] = [];
    let hasOutput = () => false;
    await testLayerAsync({
      Layer: ScreenGridLayer,
      device,
      viewport: new OrthographicView().makeViewport({
        width: 100,
        height: 100,
        viewState: {target: [0, 0, 0], zoom: 0}
      }),
      onError: error => expect(error).toBeFalsy(),
      testCases: [
        {
          props: {
            data: [{position: [2, 2]}],
            getPosition: d => d.position,
            cellSizePixels: 20,
            aggregator: graph ? new GraphScreenGridAggregator() : null
          }
        },
        {
          updateProps: {cellSizePixels: 10},
          onBeforeUpdate: ({layer}) => {
            // The shader inputs are not ready in the first frame with the new cell size
            const {aggregator} = layer.state;
            const run = vi.spyOn(aggregator, 'run').mockReturnValueOnce(false);
            spies.push(run);
            hasOutput = () => run.mock.results.some(({value}) => value === true);
            const [cellLayer] = (layer as ScreenGridLayer).getSubLayers();
            const model = cellLayer.getModels()[0];
            const draw = model.draw.bind(model);
            spies.push(
              vi.spyOn(model, 'draw').mockImplementation(renderPass => {
                drawsWithOutput.push(hasOutput());
                return draw(renderPass);
              })
            );
          },
          onAfterUpdate: ({layer, subLayers}) => {
            expect(subLayers).toHaveLength(1);
            // Draw again, as the aggregator requests when its inputs are not ready
            if (!hasOutput()) layer.setNeedsUpdate();
          }
        }
      ]
    });
    for (const spy of spies) spy.mockRestore();
    expect(drawsWithOutput.length).toBeGreaterThan(0);
    expect(drawsWithOutput).not.toContain(false);
  });
}

test('Brushing recomputes Grid bins on pointer changes without a layer update', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const {LayerManager} = await import('@deck.gl/core');
  const {BrushingExtension} = await import('@deck.gl/extensions');
  const viewport = new OrthographicView().makeViewport({
    width: 100,
    height: 100,
    viewState: {target: [0, 0, 0], zoom: 0}
  });
  const manager = new LayerManager(device, {viewport});
  manager.setProps({
    onError: error => {
      throw error;
    }
  });
  const layer = new GridLayer({
    data: [
      {position: [0, 0], value: 2},
      {position: [20, 20], value: 3}
    ],
    getPosition: d => d.position,
    getColorWeight: d => d.value,
    getElevationWeight: d => d.value,
    cellSize: 10,
    colorDomain: [0, 10],
    elevationDomain: [0, 10],
    pickable: true,
    extensions: [new BrushingExtension()],
    brushingRadius: 2
  });
  try {
    manager.setLayers([layer]);
    for (const [position, expected] of [
      [[0, 0], 2],
      [[20, 20], 3]
    ] as const) {
      const [x, y] = viewport.project(position);
      layer.setShaderModuleProps({
        brushing: {
          viewport,
          mousePosition: {x, y},
          brushingEnabled: true,
          brushingRadius: 2,
          brushingTarget: 'source'
        }
      });
      const draw = () =>
        layer.draw({
          shaderModuleProps: {
            project: {
              viewport,
              coordinateSystem: 'cartesian',
              coordinateOrigin: [0, 0, 0],
              modelMatrix: null,
              devicePixelRatio: 1
            }
          }
        } as any);
      await vi.waitFor(
        () => {
          draw();
          expect(layer.state.aggregator.getResultDomain(0)).toEqual([expected, expected]);
        },
        {timeout: 10000}
      );
    }
  } finally {
    manager.finalize();
  }
});

// The reduction must also end in the fragments that the filter discards. Atomics have no effect
// there. If it does not end, a real GPU hangs and the device is lost. A software GPU does not hang.
test('A filter keeps the exact sum of many points in a few bins', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const pointCount = 20000;
  await testLayerAsync({
    Layer: GridLayer,
    device,
    viewport: new OrthographicView().makeViewport({
      width: 200,
      height: 200,
      viewState: {target: [0, 0, 0], zoom: 0}
    }),
    onError: error => {
      throw error;
    },
    testCases: [
      {
        props: {
          data: Array.from({length: pointCount}, (_, i) => i),
          getPosition: i => [(i % 4) * 10 + 2, 2],
          getColorWeight: 1,
          cellSize: 10,
          extensions: [new DataFilterExtension({filterSize: 1})],
          getFilterValue: i => (i % 8 < 4 ? 1 : 0),
          filterRange: [1, 1]
        },
        async onAfterUpdate({layer}) {
          const {aggregator} = layer.state;
          await vi.waitFor(() => expect(aggregator.getResultValues(0)).not.toBeNull(), {
            timeout: 10000
          });
          const bins = Array.from({length: aggregator.binCount}, (_, i) =>
            aggregator.getBin(i)
          ).filter(Boolean);
          expect(bins.map(bin => bin.count)).toEqual(Array(4).fill(pointCount / 8));
          expect(aggregator.getResultDomain(0)).toEqual([pointCount / 8, pointCount / 8]);
        }
      }
    ]
  });
});

test('Grid geometry clipping uses the aggregation coordinate frame', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const {ClipExtension} = await import('@deck.gl/extensions');
  await testLayerAsync({
    Layer: GridLayer,
    device,
    viewport: new OrthographicView().makeViewport({
      width: 300,
      height: 300,
      viewState: {target: [0, 0, 0], zoom: 0}
    }),
    onError: error => {
      throw error;
    },
    testCases: [
      {
        props: {
          data: [
            [102, 102],
            [103, 103],
            [122, 122]
          ],
          getPosition: p => p,
          cellSize: 10,
          extensions: [new ClipExtension()],
          clipBounds: [100, 100, 110, 110]
        },
        async onAfterUpdate({layer}) {
          await vi.waitFor(() => expect(layer.state.aggregator.getResultValues(0)).not.toBeNull(), {
            timeout: 10000
          });
          const aggregator = layer.state.aggregator;
          const count = Array.from(
            {length: aggregator.binCount},
            (_, i) => aggregator.getBin(i)?.count || 0
          ).reduce((a, b) => a + b, 0);
          expect(count).toBe(2);
          expect(aggregator.getResultDomain(0)).toEqual([2, 2]);
        }
      }
    ]
  });
});

test('Grid globe clipping supplies flat Mercator bounds', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const {LayerManager, GlobeViewport, WebMercatorViewport} = await import('@deck.gl/core');
  const {ClipExtension} = await import('@deck.gl/extensions');
  const manager = new LayerManager(device, {
    viewport: new GlobeViewport({width: 100, height: 100, longitude: 10, latitude: 20, zoom: 0})
  });
  const layer = new GridLayer({
    data: [[10, 20]],
    getPosition: p => p,
    colorDomain: [0, 10],
    elevationDomain: [0, 10],
    extensions: [new ClipExtension()],
    clipBounds: [10, 20, 15, 25]
  });
  try {
    manager.setLayers([layer]);
    const setProps = vi.spyOn(layer.state.aggregator, 'setProps');
    const extension = layer.props.extensions[0];
    extension.draw.call(layer, {} as any, extension);
    const reference = new WebMercatorViewport({width: 1, height: 1, zoom: 0});
    const a = reference.projectPosition([10, 20, 0]);
    const b = reference.projectPosition([15, 25, 0]);
    const bounds = setProps.mock.calls.at(-1)![0].shaderModuleProps!.clip.bounds;
    [a[0], a[1], b[0], b[1]].forEach((value, i) => expect(bounds[i]).toBeCloseTo(value));
    setProps.mockRestore();
  } finally {
    manager.finalize();
  }
});

test('Default rendering plugins leave aggregation on compute', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const {LayerManager} = await import('@deck.gl/core');
  const manager = new LayerManager(device, {
    viewport: new OrthographicView().makeViewport({
      width: 100,
      height: 100,
      viewState: {target: [0, 0, 0], zoom: 0}
    })
  });
  manager.addDefaultShaderPlugin({name: 'render-effect', injections: {}});
  const layers = [
    new GridLayer({
      id: 'grid-effects',
      data: [[0, 0]],
      getPosition: p => p,
      colorDomain: [0, 10],
      elevationDomain: [0, 10]
    }),
    new ScreenGridLayer({
      id: 'screen-effects',
      data: [[0, 0]],
      getPosition: p => p,
      colorDomain: [0, 10]
    })
  ];
  try {
    manager.setLayers(layers);
    for (const layer of layers) {
      expect(layer.state.aggregator).toBeInstanceOf(WebGPUAggregator);
      expect((layer.state.aggregator as any).filterModel).toBeUndefined();
    }
  } finally {
    manager.finalize();
  }
});

for (const coordinateSystem of ['cartesian', 'meter-offsets', 'lnglat-offsets'] as const) {
  test(`Grid does not wrap reversed ${coordinateSystem} clip bounds`, async ({skip}) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const {LayerManager, WebMercatorViewport} = await import('@deck.gl/core');
    const {ClipExtension} = await import('@deck.gl/extensions');
    const viewport = new WebMercatorViewport({
      width: 100,
      height: 100,
      longitude: 0,
      latitude: 0,
      zoom: 0
    });
    const manager = new LayerManager(device, {viewport});
    const layer = new GridLayer({
      coordinateSystem,
      data: [[0, 0]],
      getPosition: p => p,
      cellSize: 100000,
      colorDomain: [0, 10],
      elevationDomain: [0, 10],
      extensions: [new ClipExtension()],
      clipBounds: [200, -10, -200, 10]
    });
    try {
      manager.setLayers([layer]);
      const setProps = vi.spyOn(layer.state.aggregator, 'setProps');
      const extension = layer.props.extensions[0];
      extension.draw.call(layer, {} as any, extension);
      const a = layer.projectPosition([200, -10, 0], {viewport: layer.state.aggregatorViewport});
      const b = layer.projectPosition([-200, 10, 0], {viewport: layer.state.aggregatorViewport});
      const bounds = setProps.mock.calls.at(-1)![0].shaderModuleProps!.clip.bounds;
      expect(bounds).toEqual([
        Math.min(a[0], b[0]),
        Math.min(a[1], b[1]),
        Math.max(a[0], b[0]),
        Math.max(a[1], b[1])
      ]);
    } finally {
      manager.finalize();
    }
  });
}

test('ScreenGrid clips borrowed positions and weights without calling their accessors', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const {Buffer} = await import('@luma.gl/core');
  const {GPUVector} = await import('@luma.gl/graph/api');
  const {ClipExtension} = await import('@deck.gl/extensions');
  const buffer = device.createBuffer({
    data: new Float32Array([99, 99, 99, 99, 0, 0, 0, 2, 20, 20, 0, 3]),
    usage: Buffer.VERTEX | Buffer.STORAGE
  });
  const positions = new GPUVector({
    type: 'buffer',
    name: 'positions',
    buffer,
    format: 'float32x3',
    length: 2,
    byteOffset: 16,
    byteStride: 16,
    ownsBuffer: false
  });
  const weights = new GPUVector({
    type: 'buffer',
    name: 'weights',
    buffer,
    format: 'float32',
    length: 2,
    byteOffset: 28,
    byteStride: 16,
    ownsBuffer: false
  });
  /** Reject any attempt to regenerate a borrowed column. */
  const unexpectedAccessor = () => {
    throw new Error('Borrowed accessor called');
  };
  /** Wait until the current clip bounds have affected the bin total. */
  const expectTotal =
    (total: number) =>
    async ({layer}) => {
      await vi.waitFor(
        () => expect(layer.state.aggregator.getResultDomain(0)).toEqual([total, total]),
        {timeout: 10000}
      );
    };
  device.handle.pushErrorScope('validation');
  try {
    await testLayerAsync({
      Layer: ScreenGridLayer,
      device,
      viewport: new OrthographicView().makeViewport({
        width: 100,
        height: 100,
        viewState: {target: [0, 0, 0], zoom: 0}
      }),
      testCases: [
        {
          props: {
            positions,
            weights: [weights],
            getPosition: unexpectedAccessor,
            getWeight: unexpectedAccessor,
            cellSizePixels: 100,
            extensions: [new ClipExtension()],
            clipByInstance: true,
            clipBounds: [-10, -10, 10, 10]
          },
          onAfterUpdate: expectTotal(2)
        },
        {
          updateProps: {clipBounds: [-30, -30, 30, 30]},
          onAfterUpdate: expectTotal(5)
        }
      ]
    });
    expect(buffer.destroyed).toBe(false);
  } finally {
    positions.destroy();
    weights.destroy();
    buffer.destroy();
    expect(await device.handle.popErrorScope()).toBeNull();
  }
});

for (const brushingTarget of ['source', 'custom'] as const) {
  test(`ScreenGrid brushes borrowed ${brushingTarget} targets when the pointer moves`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const {LayerManager} = await import('@deck.gl/core');
    const {Buffer} = await import('@luma.gl/core');
    const {GPUVector} = await import('@luma.gl/graph/api');
    const {BrushingExtension} = await import('@deck.gl/extensions');
    const viewport = new OrthographicView().makeViewport({
      width: 100,
      height: 100,
      viewState: {target: [0, 0, 0], zoom: 0}
    });
    const buffer = device.createBuffer({
      data: new Float32Array([0, 0, 0, 2, 20, 20, 20, 20, 0, 3, 0, 0]),
      usage: Buffer.VERTEX | Buffer.STORAGE
    });
    const positions = new GPUVector({
      type: 'buffer',
      name: 'positions',
      format: 'float32x3',
      length: 2,
      byteStride: 24,
      buffer,
      ownsBuffer: false
    });
    const weights = new GPUVector({
      type: 'buffer',
      name: 'weights',
      format: 'float32',
      length: 2,
      byteOffset: 12,
      byteStride: 24,
      buffer,
      ownsBuffer: false
    });
    const brushingTargets = new GPUVector({
      type: 'buffer',
      name: 'brushingTargets',
      format: 'float32x2',
      length: 2,
      byteOffset: 16,
      byteStride: 24,
      buffer,
      ownsBuffer: false
    });
    const manager = new LayerManager(device, {viewport});
    const layer = new ScreenGridLayer({
      positions,
      weights: [weights],
      cellSizePixels: 100,
      brushingTarget,
      extensionAttributes: brushingTarget === 'custom' ? {brushingTargets} : undefined,
      extensions: [new BrushingExtension()],
      brushingRadius: 2
    });
    device.handle.pushErrorScope('validation');
    try {
      manager.setLayers([layer]);
      for (const [position, expected] of [
        [[0, 0], 2],
        [[20, 20], 3]
      ] as const) {
        const [x, y] = viewport.project(position);
        layer.setShaderModuleProps({
          brushing: {viewport, mousePosition: {x, y}, brushingRadius: 2, brushingTarget}
        });
        layer.draw({
          shaderModuleProps: {
            project: {
              viewport,
              coordinateSystem: 'cartesian',
              coordinateOrigin: [0, 0, 0],
              devicePixelRatio: 1
            }
          }
        } as any);
        await vi.waitFor(
          () =>
            expect(layer.state.aggregator.getResultDomain(0)).toEqual(
              Array(2).fill(brushingTarget === 'custom' ? 5 - expected : expected)
            ),
          {timeout: 10000}
        );
      }
    } finally {
      manager.finalize();
      positions.destroy();
      weights.destroy();
      brushingTargets.destroy();
      buffer.destroy();
      expect(await device.handle.popErrorScope()).toBeNull();
    }
  });
}

for (const LayerClass of [ScreenGridLayer, GridLayer, HexagonLayer, ContourLayer]) {
  test(`${LayerClass.layerName} binds borrowed DataFilter values`, async ({skip}) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const {LayerManager} = await import('@deck.gl/core');
    const {Buffer} = await import('@luma.gl/core');
    const {GPUVector} = await import('@luma.gl/graph/api');
    const viewport = new OrthographicView().makeViewport({
      width: 100,
      height: 100,
      viewState: {target: [0, 0, 0], zoom: 0}
    });
    const buffer = device.createBuffer({
      data: new Float32Array([1, 1, 0, 2, 0, 2, 2, 0, 3, 1]),
      usage: Buffer.VERTEX | Buffer.STORAGE
    });
    const positions = new GPUVector({
      type: 'buffer',
      name: 'positions',
      format: 'float32x3',
      length: 2,
      byteStride: 20,
      buffer,
      ownsBuffer: false
    });
    /** Return a scalar view of the interleaved row buffer. */
    const scalar = (name: string, byteOffset: number) =>
      new GPUVector({
        type: 'buffer',
        name,
        format: 'float32',
        length: 2,
        byteOffset,
        byteStride: 20,
        buffer,
        ownsBuffer: false
      });
    const weight = scalar('weights', 12);
    const filterValues = scalar('filterValues', 16);
    const manager = new LayerManager(device, {viewport});
    manager.setProps({
      onError: error => {
        throw error;
      }
    });
    const layer = new LayerClass({
      positions,
      weights:
        LayerClass === GridLayer || LayerClass === HexagonLayer ? [weight, weight] : [weight],
      extensionAttributes: {filterValues},
      coordinateSystem: 'cartesian',
      dataBounds: [
        [1, 1, 0],
        [2, 2, 0]
      ],
      extensions: [new DataFilterExtension({filterSize: 1})]
    });
    device.handle.pushErrorScope('validation');
    try {
      manager.setLayers([layer]);
      for (const [filterRange, expected] of [
        [[0, 0], 2],
        [[1, 1], 3]
      ] as const) {
        layer.setShaderModuleProps({dataFilter: {extensions: layer.props.extensions, filterRange}});
        layer.draw({
          shaderModuleProps: {
            project: {
              viewport,
              coordinateSystem: 'cartesian',
              coordinateOrigin: [0, 0, 0],
              devicePixelRatio: 1
            }
          }
        } as any);
        await vi.waitFor(
          () => expect(layer.state.aggregator.getResultDomain(0)).toEqual([expected, expected]),
          {timeout: 10000}
        );
      }
      if (LayerClass === ScreenGridLayer) {
        const aggregator = layer.state.aggregator;
        const invalidate = vi.spyOn(aggregator, 'setNeedsUpdate');
        try {
          manager.setLayers([layer.clone({opacity: 0.5, extensionAttributes: {filterValues}})]);
          expect(invalidate).not.toHaveBeenCalled();
        } finally {
          invalidate.mockRestore();
        }
      }
      expect(buffer.destroyed).toBe(false);
    } finally {
      manager.finalize();
      positions.destroy();
      weight.destroy();
      filterValues.destroy();
      buffer.destroy();
      expect(await device.handle.popErrorScope()).toBeNull();
    }
  });
}
