// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterAll, beforeAll, expect, test, vi} from 'vitest';
import {GPUDataEvaluator} from '@luma.gl/graph/gpgpu';
import {GPUVector} from '@luma.gl/graph/api';
import {ScatterplotLayer} from '@deck.gl/layers';
import {device, testLayer, testLayerAsync} from '@deck.gl/test-utils/vitest';
import {ArrowConverter} from '@deck.gl/core/arrow';
import {sqlParser} from '@deck.gl/core/sql';
import {Texture} from '@luma.gl/core';
import {GPUVectorModel} from '@luma.gl/engine';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Field, FixedSizeList, Float32, Table, Uint8, vectorFromArray} from 'apache-arrow';

const bufferPoolSize = GPUDataEvaluator.bufferPoolSize;
beforeAll(() => {
  GPUDataEvaluator.bufferPoolSize = 0;
});
afterAll(() => {
  GPUDataEvaluator.bufferPoolSize = bufferPoolSize;
});

function positions(rows: number[][]) {
  return vectorFromArray(
    rows,
    new FixedSizeList(rows[0].length, new Field('values', new Float32(), false))
  );
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Arrow fallback colors honor RGB and refresh on format changes on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) return skip();
    await testLayerAsync({
      Layer: ScatterplotLayer,
      device: testDevice,
      draw: false,
      testCases: ['RGB', 'RGBA', 'RGB'].map((colorFormat, index) => ({
        ...(index === 0
          ? {
              props: {
                getPosition: positions([[0, 0]]),
                getFillColor: [255, 0, 0, 0],
                getLineColor: () => [0, 255, 0, 0],
                colorFormat
              }
            }
          : {updateProps: {colorFormat}}),
        onAfterUpdate: async ({layer}) => {
          if (!layer.isLoaded) return;
          const columns = (layer.state.columns as any).prepared.columns;
          const alpha = colorFormat === 'RGB' ? 255 : 0;
          expect(Array.from(columns.instanceFillColors.value)).toEqual([255, 0, 0, alpha]);
          const bytes = await columns.instanceLineColors.data[0].buffer.readAsync();
          expect(Array.from(bytes.slice(0, 4))).toEqual([0, 255, 0, alpha]);
        }
      })),
      onError: error => {
        throw error;
      }
    });
  });

  test(`Scatterplot directly converts Arrow props on ${backend}`, async ({skip}) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    const source = positions([
      [0, 0],
      [1, 1]
    ]).concat(positions([[2, 2]]));
    const radii = vectorFromArray([2, 4], new Float32()).concat(
      vectorFromArray([6], new Float32())
    );
    const colors = vectorFromArray(
      [
        [255, 0, 0, 255],
        [0, 255, 0, 255],
        [0, 0, 255, 255]
      ].slice(0, 2),
      new FixedSizeList(4, new Field('values', new Uint8(), false))
    ).concat(
      vectorFromArray(
        [[0, 0, 255, 255]],
        new FixedSizeList(4, new Field('values', new Uint8(), false))
      )
    );
    const getPosition = vi.fn(() => [0, 0, 0] as [number, number, number]);
    const getRadius = vi.fn(() => 5);
    const conversions = vi.spyOn(ArrowConverter.prototype, 'convert');
    const texture = testDevice.createTexture({
      width: 16,
      height: 16,
      format: 'rgba8unorm',
      usage: Texture.RENDER_ATTACHMENT
    });
    const framebuffer = testDevice.createFramebuffer({colorAttachments: [texture]});
    let oldBuffer;
    try {
      await testLayerAsync({
        Layer: ScatterplotLayer,
        device: testDevice,
        draw: false,
        testCases: [
          {
            props: {
              data: [{}, {}, {}],
              getPosition: source,
              getRadius: radii,
              getFillColor: colors
            }
          },
          {updateProps: {radiusScale: 2}},
          {
            updateProps: {
              getPosition: positions([
                [3, 3, 3],
                [4, 4, 4],
                [5, 5, 5]
              ]),
              getRadius,
              getFillColor: vectorFromArray(
                [
                  [255, 0, 0, 255],
                  [0, 255, 0, 255],
                  [0, 0, 255, 255]
                ],
                new FixedSizeList(4, new Field('values', new Uint8(), false))
              )
            }
          },
          {updateProps: {getPosition, getFillColor: [0, 0, 0, 255]}}
        ].map((testCase, index) => ({
          ...testCase,
          onAfterUpdate: async ({layer}) => {
            if (!layer.isLoaded) return;
            if (index === 3) {
              expect(layer.getAttributeManager()).not.toBeNull();
              return;
            }
            expect(layer.getAttributeManager()).toBeNull();
            expect(layer.getNumInstances()).toBe(3);
            layer.disablePickingIndex(1);
            expect(layer.internalState!.disabledPickingIndices).toContain(1);
            layer.restorePickingColors();
            expect(layer.internalState!.disabledPickingIndices).toEqual([]);
            if (index < 2) {
              expect(getPosition).not.toHaveBeenCalled();
              expect(getRadius).not.toHaveBeenCalled();
            } else {
              expect(oldBuffer.destroyed).toBe(true);
              expect(getRadius).toHaveBeenCalled();
            }
            if (index === 1) expect(conversions).not.toHaveBeenCalled();
            const model = layer.state.model!;
            expect(model.constructor).toBe(GPUVectorModel);
            const bindings = vi.spyOn(model as any, 'setAttributeVectors');
            try {
              if (backend === 'webgpu') (testDevice as any).handle.pushErrorScope('validation');
              const pass = testDevice.beginRenderPass({framebuffer});
              layer.context.renderPass = pass;
              layer.draw({uniforms: {}});
              pass.end();
              testDevice.submit();
              if (backend === 'webgpu')
                expect(await (testDevice as any).handle.popErrorScope()).toBeNull();
              expect(bindings.mock.calls).toHaveLength(1);
              const columns = bindings.mock.calls[0][0] as any;
              expect(columns.instancePositions.format).toBe('float32x3');
              if (index === 0) oldBuffer = columns.instancePositions.data[0].buffer;
              expect(columns.instancePositions.length).toBe(3);
              expect(columns.instancePositions.data.map(chunk => chunk.length)).toEqual(
                index < 2 ? [2, 1] : [3]
              );
            } finally {
              bindings.mockRestore();
            }
            conversions.mockClear();
          }
        })),
        onError: error => {
          throw error;
        }
      });
      expect(source.length).toBe(3);
    } finally {
      conversions.mockRestore();
      framebuffer.destroy();
      texture.destroy();
    }
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot Arrow mode refreshes fallback positions with projection on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    const {createTestViewport} = await import('../core/viewports/test-crs');
    const viewports = [2, 3].map(scale =>
      createTestViewport({
        width: 100,
        height: 100,
        signature: String(scale),
        converter: {forward: p => [p[0] * scale, p[1], p[2]], inverse: p => p}
      })
    );
    await testLayerAsync({
      viewport: viewports[0],
      Layer: ScatterplotLayer,
      device: testDevice,
      draw: false,
      testCases: [2, 3].map((scale, index) => ({
        ...(index === 0
          ? {
              props: {
                data: [
                  [10, 20],
                  [11, 21]
                ],
                getPosition: row => row,
                getRadius: vectorFromArray([1, 2], new Float32()),
                coordinateSystem: 'WGS84'
              }
            }
          : {}),
        viewport: viewports[index],
        onBeforeUpdate: ({layer}) => {
          if (index) {
            layer.context.layerManager.activateViewport(viewports[index]);
            layer.activateViewport(viewports[index]);
          }
        },
        onAfterUpdate: async ({layer}) => {
          if (!layer.isLoaded) return;
          const columns = (layer.state.columns as any).prepared.columns;
          const bytes = await columns.instancePositions.data[0].buffer.readAsync();
          expect(new Float32Array(bytes.buffer, bytes.byteOffset, 3)[0]).toBe(10 * scale);
          expect(columns.instancePositions64Low.format).toBe('float32x3');
          expect(layer.getAttributeManager()).toBeNull();
        }
      })),
      onError: error => {
        throw error;
      }
    });
  });
}

test('Scatterplot switches between Arrow columns and row attributes with extensions', async () => {
  const {LayerExtension} = await import('@deck.gl/core');
  const data = [{}, {}];
  const arrowPositions = positions([
    [0, 0],
    [1, 1]
  ]);
  const extensions = [new LayerExtension()];
  await testLayerAsync({
    Layer: ScatterplotLayer,
    draw: false,
    testCases: [
      {
        props: {data, getPosition: arrowPositions, extensions},
        onAfterUpdate: ({layer}) => {
          expect(layer.state.columns).toBeUndefined();
          expect(layer.getAttributeManager()).toBeTruthy();
          expect(typeof layer.props.getPosition).toBe('function');
        }
      },
      {
        updateProps: {extensions: []},
        onAfterUpdate: ({layer}) => {
          expect(layer.state.columns).toBeDefined();
          expect(layer.getAttributeManager()).toBeNull();
        }
      },
      {
        updateProps: {extensions},
        onAfterUpdate: ({layer}) => {
          expect(layer.state.columns).toBeUndefined();
          expect(layer.getAttributeManager()).toBeTruthy();
        }
      }
    ]
  });
});

test('Scatterplot still rejects direct GPUVector columns with extensions', async () => {
  const {LayerExtension} = await import('@deck.gl/core');
  const buffer = device.createBuffer({data: new Float32Array([2, 4])});
  const radii = new GPUVector({
    type: 'buffer',
    name: 'radii',
    buffer,
    format: 'float32',
    length: 2,
    ownsBuffer: false
  });
  const errors: Error[] = [];
  try {
    await testLayerAsync({
      Layer: ScatterplotLayer,
      draw: false,
      testCases: [
        {
          props: {
            data: [{}, {}],
            getPosition: [0, 0],
            radii,
            extensions: [new LayerExtension()]
          }
        }
      ],
      onError: error => {
        errors.push(error);
      }
    });
    expect(errors.length).toBeGreaterThan(0);
    for (const error of errors) {
      expect(error.message).toContain('Scatterplot Arrow columns do not support extensions');
    }
    expect(buffer.destroyed).toBe(false);
  } finally {
    radii.destroy();
    buffer.destroy();
  }
});

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot Arrow mode preserves binary radii and logical row indexes on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    const radii = testDevice.createBuffer({data: new Float32Array([3, 5])});
    try {
      await testLayerAsync({
        Layer: ScatterplotLayer,
        device: testDevice,
        testCases: [
          {
            props: {
              getPosition: positions([
                [0, 0],
                [1, 1]
              ]),
              data: {length: 2, attributes: {getRadius: radii, rowIndexes: new Uint32Array([5, 7])}}
            },
            onAfterUpdate: ({layer}) => {
              if (!layer.isLoaded) return;
              const columns = (layer.state.columns as any).prepared.columns;
              expect(columns.instanceRadius.data[0].buffer).toBe(radii);
              expect(columns.rowIndexes.format).toBe('uint32');
              layer.disablePickingIndex(5);
              expect(layer.internalState!.disabledPickingIndices).toEqual([5]);
              layer.restorePickingColors();
            }
          }
        ],
        onError: error => {
          throw error;
        }
      });
      expect(radii.destroyed).toBe(false);
    } finally {
      radii.destroy();
    }
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot hybrid columns wait for row data on ${backend}`, async ({skip}) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    let finalLength = 0;
    await testLayerAsync({
      Layer: ScatterplotLayer,
      device: testDevice,
      testCases: [
        {
          props: {getRadius: vectorFromArray([1, 2], new Float32())},
          onAfterUpdate: ({layer}) => expect(layer.getNumInstances()).toBe(0)
        },
        {
          updateProps: {data: Promise.resolve([{position: [0, 0]}, {position: [1, 1]}])},
          onAfterUpdate: ({layer}) => {
            if (layer.isLoaded) finalLength = layer.getNumInstances();
          }
        }
      ],
      onError: error => {
        throw error;
      }
    });
    expect(finalLength).toBe(2);
  });

  test(`Scatterplot hybrid columns render integer binary attributes on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    await testLayerAsync({
      Layer: ScatterplotLayer,
      device: testDevice,
      testCases: [
        {
          props: {
            getPosition: positions([
              [0, 0],
              [1, 1]
            ]),
            data: {
              length: 2,
              attributes: {
                getRadius: new Int32Array([3, 5]),
                getFillColor: new Uint16Array([65535, 0, 0, 65535, 0, 65535, 0, 65535])
              }
            }
          },
          onAfterUpdate: ({layer}) => {
            if (!layer.isLoaded) return;
            const columns = (layer.state.columns as any).prepared.columns;
            expect(columns.instanceRadius.format).toBe('float32');
            expect(columns.instanceFillColors.format).toBe('unorm16x4');
          }
        }
      ],
      onError: error => {
        throw error;
      }
    });
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot hybrid columns can draw while initial rows are pending on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    let pendingDraws = 0;
    let finalLength = 0;
    await testLayerAsync({
      Layer: ScatterplotLayer,
      device: testDevice,
      testCases: [
        {
          props: {
            getRadius: vectorFromArray([1, 2], new Float32()),
            data: new Promise(resolve =>
              setTimeout(() => resolve([{position: [0, 0]}, {position: [1, 1]}]), 100)
            )
          },
          onAfterUpdate: ({layer}) => {
            if (!layer.isLoaded) {
              expect(() => layer.draw({uniforms: {}})).not.toThrow();
              pendingDraws++;
            } else finalLength = layer.getNumInstances();
          }
        }
      ],
      onError: error => {
        throw error;
      }
    });
    expect(pendingDraws).toBeGreaterThan(0);
    expect(finalLength).toBe(2);
  });
}

test('Scatterplot WebGPU column mode fits the minimum vertex buffer limit', async ({skip}) => {
  const testDevice = await getWebGPUTestDevice('core');
  if (!testDevice) {
    skip();
    return;
  }
  const scalar = vectorFromArray([1, 2], new Float32());
  const colors = vectorFromArray(
    [
      [255, 0, 0, 255],
      [0, 255, 0, 255]
    ],
    new FixedSizeList(4, new Field('values', new Uint8(), false))
  );
  await testLayerAsync({
    Layer: ScatterplotLayer,
    device: testDevice,
    testCases: [
      {
        props: {
          data: {length: 2, attributes: {rowIndexes: new Uint32Array([0, 1])}},
          getPosition: positions([
            [0, 0],
            [1, 1]
          ]),
          getRadius: scalar,
          getFillColor: colors,
          getLineColor: colors,
          getLineWidth: scalar,
          getPixelOffset: (_row, {index}) => [index, index]
        },
        onAfterUpdate: ({layer}) => {
          if (!layer.isLoaded) return;
          const model = layer.getModels()[0];
          expect(
            model.pipeline.shaderLayout.attributes!.some(
              attribute => attribute.name === 'positions'
            )
          ).toBe(false);
          expect(model.bufferLayout.length).toBeLessThanOrEqual(8);
        }
      }
    ],
    onError: error => {
      throw error;
    }
  });
});

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot restores accessor mode while data is pending on ${backend}`, async ({skip}) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    const data = new Promise<never>(() => {});
    testLayer({
      Layer: ScatterplotLayer,
      device: testDevice,
      testCases: [
        {props: {data, getRadius: vectorFromArray([1, 2], new Float32())}},
        {
          updateProps: {getRadius: 1},
          onAfterUpdate: ({layer}) => {
            expect(layer.getAttributeManager()).not.toBeNull();
            expect(layer.getModels()).toHaveLength(1);
          }
        }
      ],
      onError: error => {
        throw error;
      }
    });
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot delays drawing across picking layout changes on ${backend}`, async ({skip}) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    const source = positions([
      [0, 0],
      [1, 1]
    ]);
    const convert = ArrowConverter.prototype.convert;
    let delay = false;
    let observed = false;
    const spy = vi.spyOn(ArrowConverter.prototype, 'convert').mockImplementation(async function (
      ...args
    ) {
      if (delay) await new Promise(resolve => setTimeout(resolve, 50));
      return convert.apply(this, args);
    });
    try {
      await testLayerAsync({
        Layer: ScatterplotLayer,
        device: testDevice,
        testCases: [
          {props: {getPosition: source, data: {length: 2}}},
          {
            updateProps: {
              // Replace the Arrow input to exercise conversion rather than chunk reuse.
              getPosition: positions([
                [0, 0],
                [1, 1]
              ]),
              data: {length: 2, attributes: {rowIndexes: new Uint32Array([0, 1])}}
            },
            onBeforeUpdate: () => {
              delay = true;
            },
            onAfterUpdate: ({layer}) => {
              if (!layer.state.columns?.loading) return;
              const setProps = vi.spyOn(layer.state.model!.shaderInputs, 'setProps');
              layer.draw({uniforms: {}});
              expect(setProps).not.toHaveBeenCalled();
              setProps.mockRestore();
              observed = true;
            }
          }
        ],
        onError: error => {
          throw error;
        }
      });
      expect(observed).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot avoids stale picking layout after a failed conversion on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    const source = positions([
      [0, 0],
      [1, 1]
    ]);
    const convert = ArrowConverter.prototype.convert;
    let fail = false;
    let observed = false;
    const errors: Error[] = [];
    const spy = vi.spyOn(ArrowConverter.prototype, 'convert').mockImplementation(async function (
      ...args
    ) {
      if (fail) throw new Error('conversion failed');
      return convert.apply(this, args);
    });
    try {
      await testLayerAsync({
        Layer: ScatterplotLayer,
        device: testDevice,
        testCases: [
          {props: {getPosition: source, data: {length: 2}}},
          {
            updateProps: {
              // Replace the Arrow input to exercise conversion rather than chunk reuse.
              getPosition: positions([
                [0, 0],
                [1, 1]
              ]),
              data: {length: 2, attributes: {rowIndexes: new Uint32Array([0, 1])}}
            },
            onBeforeUpdate: () => {
              fail = true;
            },
            onAfterUpdate: ({layer}) => {
              if (layer.state.columns?.loading || !errors.length) return;
              const setProps = vi.spyOn(layer.state.model!.shaderInputs, 'setProps');
              layer.draw({uniforms: {}});
              expect(setProps).not.toHaveBeenCalled();
              setProps.mockRestore();
              observed = true;
            }
          }
        ],
        onError: error => {
          errors.push(error);
        }
      });
      expect(errors).toHaveLength(1);
      expect(observed).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot accepts binary constant attributes with Arrow columns on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    await testLayerAsync({
      Layer: ScatterplotLayer,
      device: testDevice,
      testCases: [
        {
          props: {
            getPosition: positions([
              [0, 0],
              [1, 1]
            ]),
            data: {
              length: 2,
              attributes: {
                getRadius: {constant: true, value: new Float32Array([2])},
                getFillColor: {
                  constant: true,
                  value: new Uint8Array([255, 128, 0, 255]),
                  size: 4,
                  normalized: true
                }
              }
            }
          },
          onAfterUpdate: ({layer}) => {
            if (!layer.isLoaded) return;
            const columns = (layer.state.columns as any).prepared.columns;
            expect(columns.instanceRadius.value[0]).toBe(2);
            expect(Array.from(columns.instanceFillColors.value)).toEqual(
              [1, 128 / 255, 0, 1].map(Math.fround)
            );
            expect(layer.getNumInstances()).toBe(2);
          }
        }
      ],
      onError: error => {
        throw error;
      }
    });
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot supports constant row indexes on ${backend}`, async ({skip}) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    await testLayerAsync({
      Layer: ScatterplotLayer,
      device: testDevice,
      testCases: [
        {
          props: {
            getPosition: positions([
              [0, 0],
              [1, 1]
            ]),
            data: {
              length: 2,
              attributes: {
                rowIndexes: {constant: true, value: new Uint32Array([5])}
              }
            }
          },
          onAfterUpdate: ({layer}) => {
            if (!layer.isLoaded) return;
            const indexes = (layer.state.columns as any).prepared.columns.rowIndexes;
            expect(indexes.format).toBe('uint32');
            expect(indexes.value).toEqual(new Uint32Array([5]));
          }
        }
      ],
      onError: error => {
        throw error;
      }
    });
  });
  test(`Scatterplot waits for async rows before fallback accessors on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    const getRadius = vi.fn(row => row.radius);
    await testLayerAsync({
      Layer: ScatterplotLayer,
      device: testDevice,
      testCases: [
        {
          props: {
            getPosition: positions([
              [0, 0],
              [1, 1]
            ]),
            data: new Promise(resolve => setTimeout(() => resolve([{radius: 2}, {radius: 3}]), 50)),
            getRadius
          },
          onAfterUpdate: ({layer}) => {
            if (!layer.isLoaded) expect(getRadius).not.toHaveBeenCalled();
          }
        }
      ],
      onError: error => {
        throw error;
      }
    });
    expect(getRadius).toHaveBeenCalled();
  });
}

test('Scatterplot borrows GPU-only positions without reading them for bounds', async ({skip}) => {
  const {Buffer} = await import('@luma.gl/core');
  const {ScatterplotLayerColumns} = await import(
    '../../../modules/layers/src/scatterplot-layer/scatterplot-layer-columns'
  );
  const testDevice = await getWebGPUTestDevice('core');
  if (!testDevice) return skip();
  const buffer = testDevice.createBuffer({
    data: new Float32Array([0, 0, 0, 1, 1, 0]),
    usage: Buffer.VERTEX | Buffer.COPY_DST
  });
  const columns = new ScatterplotLayerColumns(testDevice);
  const read = vi.spyOn(buffer, 'readAsync');
  const failed = vi.fn();
  try {
    await columns.update(
      {
        data: {length: 2, attributes: {getPosition: {buffer, size: 3}}},
        getRadius: vectorFromArray([1, 2], new Float32()),
        getFillColor: [0, 0, 0, 255],
        getLineColor: [0, 0, 0, 255],
        getLineWidth: 1
      },
      () => {},
      failed
    );
    expect(failed).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    expect(columns.length).toBe(2);
    expect(columns.getBounds()).toBeNull();
    columns.destroy();
    expect(buffer.destroyed).toBe(false);
  } finally {
    read.mockRestore();
    columns.destroy();
    buffer.destroy();
  }
});

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot Arrow accessors convert values and restore row accessors on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) return skip();
    const {Float64, Int16} = await import('apache-arrow');
    const fillColors = vectorFromArray(
      [
        [1, 0.5, 0],
        [0, 0, 1]
      ],
      new FixedSizeList(3, new Field('value', new Float32(), false))
    );
    let checks = 0;
    await testLayerAsync({
      Layer: ScatterplotLayer,
      device: testDevice,
      testCases: [
        {props: {data: [{position: [0, 0]}, {position: [1, 1]}], getRadius: 1}},
        {
          updateProps: {
            getRadius: vectorFromArray([2, 4], new Int16()),
            getLineWidth: vectorFromArray([0.5, 1.5], new Float64()),
            getFillColor: fillColors,
            getLineColor: fillColors
          },
          onAfterUpdate: async ({layer}) => {
            if (!layer.isLoaded) return;
            const columns = (layer.state.columns as any).prepared.columns;
            for (const name of ['instanceFillColors', 'instanceLineColors']) {
              const bytes = await columns[name].data[0].buffer.readAsync();
              expect(Array.from(bytes.slice(0, 8))).toEqual([255, 128, 0, 255, 0, 0, 255, 255]);
            }
            for (const [name, expected] of [
              ['instanceRadius', [2, 4]],
              ['instanceLineWidths', [0.5, 1.5]]
            ] as const) {
              const bytes = await columns[name].data[0].buffer.readAsync();
              expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 2))).toEqual(
                expected
              );
            }
            expect(layer.getNumInstances()).toBe(2);
            checks++;
          }
        },
        {
          updateProps: {
            getRadius: () => 3,
            getLineWidth: 1,
            getFillColor: [255, 0, 0],
            getLineColor: [0, 0, 0]
          },
          onAfterUpdate: ({layer}) => {
            expect(layer.state.columns).toBeUndefined();
            expect(layer.getAttributeManager()).toBeTruthy();
          }
        }
      ],
      onError: error => {
        throw error;
      }
    });
    expect(checks).toBeGreaterThan(0);
  });
}

for (const backend of ['webgl', 'webgpu']) {
  test(`Scatterplot resolves SQL accessors without replacing source rows on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgl' ? device : await getWebGPUTestDevice();
    if (!testDevice) {
      skip();
      return;
    }
    const table = new Table({
      x: vectorFromArray([1, 2], new Float32()),
      y: vectorFromArray([3, 4], new Float32()),
      size: vectorFromArray([4, 9], new Float32()),
      label: vectorFromArray(['Oak', 'Birch'])
    });
    const replacement = new Table({
      x: vectorFromArray([5, 6], new Float32()),
      y: vectorFromArray([7, 8], new Float32()),
      size: vectorFromArray([1, 2], new Float32()),
      label: vectorFromArray(['Pine', 'Maple'])
    });
    let checkedPendingPicking = false;
    let firstColumns: ScatterplotLayer['state']['columns'];
    class SQLScatterplotLayer extends ScatterplotLayer {
      static layerName = 'SQLScatterplotLayer';
      initializeState() {
        this.context.sqlParser = sqlParser;
        super.initializeState();
      }
    }
    await testLayerAsync({
      Layer: SQLScatterplotLayer,
      device: testDevice,
      draw: false,
      testCases: [
        {
          title: 'Bind SQL position and radius expressions',
          props: {
            data: Promise.resolve(table),
            getPosition: {sql: 'FLOAT64x2(x, y)'},
            getRadius: {sql: 'FLOAT32(SQRT(size))'}
          },
          onAfterUpdate: async ({layer}) => {
            if (!layer.isLoaded) {
              return;
            }
            firstColumns = layer.state.columns;
            expect(layer.getNumInstances()).toBe(2);
            const radius = (layer.state.columns as any).prepared.columns.instanceRadius;
            const bytes = await radius.data[0].buffer.readAsync();
            expect(new Float32Array(bytes.buffer, bytes.byteOffset, 2)).toEqual(
              Float32Array.of(2, 3)
            );
            const info = layer.getPickingInfo({
              info: {index: 1, color: null, layer, picked: true, x: 0, y: 0, pixelRatio: 1},
              mode: 'query',
              sourceLayer: null
            });
            expect(info.object.label).toBe('Birch');
            expect(layer.props.data).toBe(table);
          }
        },
        {
          title: 'Keep the prepared model while the replacement SQL accessor resolves',
          updateProps: {getRadius: {sql: 'size * 2'}},
          onAfterUpdate: async ({layer}) => {
            expect(layer.state.columns).toBe(firstColumns);
            expect(layer.getNumInstances()).toBe(2);
            if (!layer.isLoaded) return;
            const radius = (layer.state.columns as any).prepared.columns.instanceRadius;
            const bytes = await radius.data[0].buffer.readAsync();
            expect(new Float32Array(bytes.buffer, bytes.byteOffset, 2)).toEqual(
              Float32Array.of(8, 18)
            );
          }
        },
        {
          title: 'Pick from the rendered table while the replacement resolves',
          updateProps: {data: replacement},
          onAfterUpdate: ({layer}) => {
            expect(layer.props.data).toBe(replacement);
            const info = layer.getPickingInfo({
              info: {index: 1, color: null, layer, picked: true, x: 0, y: 0, pixelRatio: 1},
              mode: 'query',
              sourceLayer: null
            });
            if (!layer.isLoaded) {
              expect(info.object.label).toBe('Birch');
              checkedPendingPicking = true;
              return;
            }
            expect(checkedPendingPicking).toBe(true);
            expect(info.object.label).toBe('Maple');
          }
        }
      ]
    });
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`Scatterplot keeps unchanged SQL column buffers when another changes on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgl' ? device : await getWebGPUTestDevice();
    if (!testDevice) {
      skip();
      return;
    }
    class SQLScatterplotLayer extends ScatterplotLayer {
      static layerName = 'SQLScatterplotLayer';
      initializeState() {
        this.context.sqlParser = sqlParser;
        super.initializeState();
      }
    }
    const data = new Table({
      x: vectorFromArray([1, 2], new Float32()),
      y: vectorFromArray([3, 4], new Float32()),
      size: vectorFromArray([4, 9], new Float32())
    });
    /** Reads the prepared column buffers and the uploaded radii. */
    const readColumns = async (layer: ScatterplotLayer) => {
      const {columns} = (layer.state.columns as any).prepared;
      const bytes = await columns.instanceRadius.data[0].buffer.readAsync();
      return {
        position: columns.instancePositions.data[0].buffer,
        color: columns.instanceFillColors.data[0].buffer,
        radii: Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 2))
      };
    };
    let first: Awaited<ReturnType<typeof readColumns>> | undefined;
    let second: typeof first;
    await testLayerAsync({
      Layer: SQLScatterplotLayer,
      device: testDevice,
      draw: false,
      testCases: [
        {
          title: 'Upload every SQL column',
          props: {
            data,
            getPosition: {sql: 'FLOAT64x2(x, y)'},
            getRadius: {sql: 'size * 1'},
            getFillColor: {sql: "SCALE_COLOR(x, DOMAIN(x), PALETTE('#000000', '#ffffff'))"}
          },
          onAfterUpdate: async ({layer}) => {
            if (layer.isLoaded) first = await readColumns(layer);
          }
        },
        {
          title: 'Change only the radius',
          updateProps: {getRadius: {sql: 'size * 2'}},
          onAfterUpdate: async ({layer}) => {
            if (layer.isLoaded) second = await readColumns(layer);
          }
        }
      ]
    });
    expect(first!.radii).toEqual([4, 9]);
    expect(second!.radii).toEqual([8, 18]);
    expect(second!.position === first!.position, 'position buffer is kept').toBe(true);
    expect(second!.color === first!.color, 'color buffer is kept').toBe(true);
  });
}
