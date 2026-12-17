// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import * as FIXTURES from 'deck.gl-test/data';
import {testLayer, testLayerAsync, generateLayerTests, device} from '@deck.gl/test-utils/vitest';
import {LayerManager, MapView, _GPUVectorModel as GPUVectorModel} from '@deck.gl/core';
import {Buffer, Texture, log} from '@luma.gl/core';
import {HeatmapLayer} from '@deck.gl/aggregation-layers';
import {
  ClipExtension,
  DataFilterExtension,
  type DataFilterExtensionProps
} from '@deck.gl/extensions';
import {default as TriangleLayer} from '@deck.gl/aggregation-layers/heatmap-layer/triangle-layer';
import {
  maxWeightUniforms,
  weightUniforms
} from '@deck.gl/aggregation-layers/heatmap-layer/heatmap-layer-uniforms';
import {triangleUniforms} from '@deck.gl/aggregation-layers/heatmap-layer/triangle-layer-uniforms';
import triangleSource from '@deck.gl/aggregation-layers/heatmap-layer/triangle-layer.wgsl';
import maxWeightSource from '@deck.gl/aggregation-layers/heatmap-layer/max.wgsl';
import weightSource from '@deck.gl/aggregation-layers/heatmap-layer/weights.wgsl';
import {
  getShaderModuleSource,
  getShaderModuleUniformLayoutValidationResult
} from '@luma.gl/shaders';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

const getPosition = d => d.COORDINATES;

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`TriangleLayer borrows typed vertex buffers on ${backend}`, async ({skip}) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) {
      skip();
      return;
    }
    const positions = testDevice.createBuffer({
      data: new Float32Array(12),
      usage: Buffer.VERTEX | Buffer.COPY_DST
    });
    const texCoords = testDevice.createBuffer({
      data: new Float32Array(8),
      usage: Buffer.VERTEX | Buffer.COPY_DST
    });
    const texture = testDevice.createTexture({
      width: 1,
      height: 1,
      data: new Uint8Array([0, 0, 0, 255])
    });
    try {
      await testLayerAsync({
        Layer: TriangleLayer,
        device: testDevice,
        testCases: [
          {
            props: {
              data: {attributes: {positions, texCoords}},
              vertexCount: 4,
              getColorDomain: () => [0, 1],
              aggregationMode: 0,
              threshold: 0,
              intensity: 1,
              colorTexture: texture,
              maxTexture: texture,
              weightsTexture: texture
            },
            onAfterUpdate: ({layer}) => {
              const model = layer.getModels()[0] as GPUVectorModel;
              expect(model).toBeInstanceOf(GPUVectorModel);
              for (const [name, buffer] of Object.entries({positions, texCoords})) {
                const slot =
                  backend === 'webgl'
                    ? model.pipeline.shaderLayout.attributes!.find(
                        attribute => attribute.name === name
                      )!.location
                    : model.vertexArray.getBufferSlot(name)!;
                expect(model.vertexArray.attributes[slot]).toBe(buffer);
              }
            }
          }
        ],
        onError: error => {
          throw error;
        }
      });
      expect(positions.destroyed).toBe(false);
      expect(texCoords.destroyed).toBe(false);
    } finally {
      positions.destroy();
      texCoords.destroy();
      texture.destroy();
    }
  });
}

test('HeatmapLayer#WGSL uniform layouts', () => {
  const modules = [
    {
      module: weightUniforms,
      uniformNames: ['commonBounds', 'radiusPixels', 'textureWidth', 'weightsScale']
    },
    {module: maxWeightUniforms, uniformNames: ['textureSize']},
    {
      module: triangleUniforms,
      uniformNames: ['aggregationMode', 'colorDomain', 'intensity', 'threshold']
    }
  ];

  for (const {module, uniformNames} of modules) {
    const validation = getShaderModuleUniformLayoutValidationResult(module, 'wgsl');

    expect(validation, `${module.name} declares a WGSL uniform block`).toBeTruthy();
    expect(validation?.matches, `${module.name} matches its uniform types`).toBe(true);
    expect(validation?.expectedUniformNames, `${module.name} preserves uniform order`).toEqual(
      uniformNames
    );
  }
});

test('HeatmapLayer#WGSL texture bindings', () => {
  const maxModuleSource = getShaderModuleSource(maxWeightUniforms, 'wgsl');
  const triangleModuleSource = getShaderModuleSource(triangleUniforms, 'wgsl');

  expect(maxModuleSource).toContain('var inTexture: texture_2d<f32>');
  expect(triangleModuleSource).toContain('var colorTexture: texture_2d<f32>');
  expect(triangleModuleSource).toContain('var colorTextureSampler: sampler');
  expect(triangleModuleSource).toContain('var maxTexture: texture_2d<f32>');
  expect(triangleModuleSource).toContain('var weightsTexture: texture_2d<f32>');
  expect(triangleModuleSource).toContain('var weightsTextureSampler: sampler');
});

test('HeatmapLayer#WGSL kernel uses instanced quads', () => {
  expect(weightSource).toContain('@builtin(vertex_index) vertexIndex: u32');
  expect(weightSource).toContain('array<vec2<f32>, 6>');
  expect(weightSource).toContain('instancePositions: vec3<f32>');
  expect(weightSource).toContain('instancePositions64Low: vec3<f32>');
  expect(weightSource).toContain('instanceWeights: f32');
  expect(weightSource).not.toContain('gl_PointCoord');
});

test('HeatmapLayer#WGSL maximum reduction uses bounded blocks', () => {
  expect(maxWeightSource).toContain('MAX_WEIGHT_REDUCTION_SIZE: u32 = 16u');
  expect(maxWeightSource).toContain('textureCoordinates.x < textureSize');
  expect(maxWeightSource).toContain('textureCoordinates.y < textureSize');
});

test('HeatmapLayer#WGSL presentation corrects render-target origin', () => {
  expect(triangleSource).toContain('1.0 - attributes.texCoords.y');
});

const viewport0 = new MapView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: -122, latitude: 38, zoom: 10}
});

const viewport1 = new MapView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: 0, latitude: 10, zoom: 10}
});

const viewport2_slightChange = new MapView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: 0.01, latitude: 10, zoom: 10}
});

const viewport3_bigChange = new MapView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: 10, latitude: 0, zoom: 10}
});

const viewport4_zoomChange = new MapView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: 10, latitude: 0, zoom: 9.9}
});

test('HeatmapLayer', () => {
  const testCases = generateLayerTests({
    Layer: HeatmapLayer,
    sampleProps: {
      data: FIXTURES.points.slice(0, 3),
      getPosition
    },
    assert: (cond, msg) => expect(cond, msg).toBeTruthy(),
    onBeforeUpdate: ({testCase}) => console.log(testCase.title),
    onAfterUpdate({layer}) {
      expect(layer.state.worldBounds, 'should update state.worldBounds').toBeTruthy();
    }
  });

  testLayer({Layer: HeatmapLayer, testCases, onError: err => expect(err).toBeFalsy()});
});

test.skip('HeatmapLayer#updates', () => {
  testLayer({
    Layer: HeatmapLayer,
    onError: err => expect(err).toBeFalsy(),
    viewport: viewport0,
    testCases: [
      {
        props: {
          data: FIXTURES.points,
          getPosition,
          pickable: false
        },
        onAfterUpdate({layer, subLayer}) {
          const {worldBounds, viewportCorners} = layer.state;

          expect(
            subLayer instanceof TriangleLayer,
            'Sublayer Triangle layer rendered'
          ).toBeTruthy();

          expect(worldBounds, 'should compute worldBounds').toBeTruthy();
          expect(viewportCorners, 'should compute viewportCorners').toBeTruthy();
        }
      },
      {
        updateProps: {
          colorRange: HeatmapLayer.defaultProps.colorRange.slice()
        },
        spies: ['_updateColorTexture', '_updateBounds'],
        onAfterUpdate({layer, subLayers, spies}) {
          expect(subLayers.length === 1, 'Sublayer rendered').toBeTruthy();

          expect(spies._updateColorTexture, 'should update color texture').toHaveBeenCalled();
          expect(
            spies._updateBounds,
            'viewport not changed, should not call _updateBounds'
          ).not.toHaveBeenCalled();
          spies._updateColorTexture.mockRestore();
          spies._updateBounds.mockRestore();
        }
      },
      {
        viewport: viewport1, // viewport changed
        spies: [
          '_updateColorTexture',
          '_updateBounds',
          '_updateWeightmap',
          '_updateTextureRenderingBounds'
        ],
        onAfterUpdate({layer, subLayers, spies}) {
          const {zoom} = layer.state;
          expect(
            spies._updateColorTexture,
            'should not update color texture'
          ).not.toHaveBeenCalled();
          expect(
            spies._updateBounds,
            'viewport changed, should call _updateBounds'
          ).toHaveBeenCalled();
          expect(
            spies._updateWeightmap,
            'boundsChanged changed, should _updateWeightmap'
          ).toHaveBeenCalled();
          expect(
            spies._updateTextureRenderingBounds,
            'vieport changed, should call _updateTextureRenderingBounds'
          ).toHaveBeenCalled();
          expect(zoom, 'should update state.zoom').toBe(viewport1.zoom);
          spies._updateColorTexture.mockRestore();
          spies._updateBounds.mockRestore();
          spies._updateWeightmap.mockRestore();
          spies._updateTextureRenderingBounds.mockRestore();
        }
      },
      {
        viewport: viewport2_slightChange, // panned slightly, no zoom change
        spies: ['_updateBounds', '_updateWeightmap', '_updateTextureRenderingBounds'],
        onAfterUpdate({layer, subLayers, spies}) {
          expect(
            spies._updateBounds,
            'viewport changed slightly, should call _updateBounds'
          ).toHaveBeenCalled();
          expect(
            spies._updateWeightmap,
            'viewport changed slightly, should not call _updateWeightmap'
          ).not.toHaveBeenCalled();
          expect(
            spies._updateTextureRenderingBounds,
            'viewport changed slightly, should call _updateTextureRenderingBounds'
          ).toHaveBeenCalled();
          spies._updateBounds.mockRestore();
          spies._updateWeightmap.mockRestore();
          spies._updateTextureRenderingBounds.mockRestore();
        }
      },
      {
        viewport: viewport3_bigChange, // panned too far, no zoom change
        spies: ['_updateBounds', '_updateWeightmap'],
        onAfterUpdate({layer, subLayers, spies}) {
          expect(
            spies._updateBounds,
            'viewport panned too far, should call _updateBounds'
          ).toHaveBeenCalled();
          expect(
            spies._updateWeightmap,
            'viewport panned too far, should call _updateWeightmap'
          ).toHaveBeenCalled();
          spies._updateBounds.mockRestore();
          spies._updateWeightmap.mockRestore();
        }
      },
      {
        viewport: viewport4_zoomChange, // only zoom change
        spies: ['_updateBounds', '_debouncedUpdateWeightmap'],
        onAfterUpdate({layer, subLayers, spies}) {
          const {zoom} = layer.state;
          expect(
            spies._updateBounds,
            'viewport zoom changed, should call _updateBounds'
          ).toHaveBeenCalled();
          expect(
            spies._debouncedUpdateWeightmap,
            'viewport zoom changed, should call _debouncedUpdateWeightmap'
          ).toHaveBeenCalled();
          spies._updateBounds.mockRestore();
          spies._debouncedUpdateWeightmap.mockRestore();
          expect(zoom, 'viewport zoom changed, should update state.zoom').toBe(
            viewport4_zoomChange.zoom
          );
        }
      },
      {
        updateProps: {
          radiusPixels: 2.123 // change from default value (30)
        },
        viewport: viewport4_zoomChange, // keep the same viewport
        spies: ['_updateWeightmap'],
        onAfterUpdate({layer, subLayers, spies}) {
          expect(
            spies._updateWeightmap,
            'should update weight map on uniform change'
          ).toHaveBeenCalled();
          spies._updateWeightmap.mockRestore();
        }
      }
    ]
  });
});

test('HeatmapLayer#binaryData', () => {
  const pointCount = 2;
  const positions = new Float32Array(pointCount * 2);
  const weights = new Float32Array(pointCount);

  // Generate test data
  positions[0] = -122.4;
  positions[1] = 37.8; // San Francisco
  positions[2] = -122.3;
  positions[3] = 37.7; // Nearby point

  weights[0] = 100;
  weights[1] = 50;

  const binaryData = {
    length: pointCount,
    attributes: {
      getPosition: {
        value: positions,
        size: 2
      },
      getWeight: {
        value: weights,
        size: 1
      }
    }
  };

  testLayer({
    Layer: HeatmapLayer,
    onError: err => expect(err).toBeFalsy(),
    viewport: viewport0,
    testCases: [
      {
        props: {
          data: binaryData,
          radiusPixels: 30
        },
        onAfterUpdate({layer, subLayer}) {
          expect(layer, 'HeatmapLayer should render with binary data').toBeTruthy();
          expect(
            subLayer instanceof TriangleLayer,
            'Should create TriangleLayer sublayer'
          ).toBeTruthy();
          expect(layer.getNumInstances(), 'Should correctly count binary data instances').toBe(
            pointCount
          );

          // Verify weightsTransform was created properly
          expect(layer.state.weightsTransform, 'Should have weightsTransform').toBeTruthy();
          expect(layer.state.weightsTexture, 'Should have weightsTexture').toBeTruthy();

          const positionAttribute = layer.state.weightsTransform.model.bufferLayout.find(
            a => a.name === 'positions'
          ).attributes[0];
          expect(positionAttribute, 'Should have position attribute').toBeTruthy();
          expect(positionAttribute.format, 'bufferLayout should match binary data').toBe(
            'float32x2'
          );
        }
      }
    ]
  });
});

test('HeatmapLayer counts current categories after loading on WebGPU', async ({skip}) => {
  const gpu = await getWebGPUTestDevice();
  if (!gpu) return skip();
  const manager = new LayerManager(gpu, {viewport: viewport0});
  const counts: number[] = [];
  const errors: Error[] = [];
  manager.setProps({onError: error => errors.push(error)});
  const empty = new HeatmapLayer({
    id: 'heatmap-category-count',
    data: [] as {position: [number, number]; category: string}[],
    getPosition: d => d.position,
    extensions: [new DataFilterExtension({filterSize: 0, categorySize: 1, countItems: true})],
    getFilterCategory: d => d.category,
    filterCategories: ['a'],
    onFilteredItemsChange: ({count}) => counts.push(count)
  });
  try {
    manager.setLayers([empty]);
    await expect.poll(() => counts.at(-1)).toBe(0);
    const loaded = empty.clone({
      data: [
        {position: [-122.4, 37.8], category: 'a'},
        {position: [-122.3, 37.7], category: 'b'},
        {position: [-122.3, 37.75], category: 'b'}
      ]
    });
    manager.setLayers([loaded]);
    await expect.poll(() => counts.at(-1)).toBe(1);
    manager.setLayers([loaded.clone({filterCategories: ['b']})]);
    await expect.poll(() => counts.at(-1)).toBe(2);
    expect(errors).toEqual([]);
  } finally {
    manager.finalize();
  }
});

test('HeatmapLayer#WebGPU binary positions', async ({skip}) => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    skip();
    return;
  }

  for (const positionSize of [2, 3]) {
    const errors: Error[] = [];
    const layerManager = new LayerManager(webgpuDevice, {viewport: viewport0});
    layerManager.setProps({onError: error => errors.push(error)});

    const positions =
      positionSize === 2
        ? new Float32Array([-122.4, 37.8, -122.3, 37.7])
        : new Float32Array([-122.4, 37.8, 0, -122.3, 37.7, 0]);
    const layer = new HeatmapLayer({
      id: `webgpu-binary-heatmap-${positionSize}`,
      data: {
        length: 2,
        attributes: {
          getPosition: {value: positions, size: positionSize},
          getWeight: {value: new Float32Array([100, 50]), size: 1}
        }
      },
      radiusPixels: 30
    });

    webgpuDevice.handle.pushErrorScope('validation');
    layerManager.setLayers([layer]);

    expect(errors, `${positionSize}-component binary positions initialize`).toEqual([]);
    expect(layer.state.weightsTransform, 'creates the weights transform').toBeDefined();
    const positionLayout = layer.state.weightsTransform?.model.bufferLayout.find(
      layout => layout.name === 'instancePositions'
    );
    expect(positionLayout?.byteStride, 'packs high and low XYZ positions').toBe(24);
    expect(positionLayout?.attributes, 'declares compatible WebGPU vertex attributes').toEqual([
      {attribute: 'instancePositions', format: 'float32x3', byteOffset: 0},
      {attribute: 'instancePositions64Low', format: 'float32x3', byteOffset: 12}
    ]);
    expect(
      await webgpuDevice.handle.popErrorScope(),
      `${positionSize}-component binary positions create a valid WebGPU pipeline`
    ).toBeNull();

    layerManager.finalize();
  }
});

test('Heatmap borrows GPU columns and updates row prefixes', async ({skip}) => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) return skip();
  const {GPUVector} = await import('@luma.gl/graph/api');
  const buffer = webgpuDevice.createBuffer({
    data: new Float32Array([999, 999, 999, 999, -122.4, 37.8, 0, 2, -122.3, 37.7, 0, 3]),
    usage: Buffer.VERTEX | Buffer.COPY_DST
  });
  const positions = new GPUVector({
    type: 'buffer',
    name: 'positions',
    format: 'float32x3',
    byteOffset: 16,
    buffer,
    length: 2,
    byteStride: 16,
    ownsBuffer: false
  });
  const weights = new GPUVector({
    type: 'buffer',
    name: 'weights',
    format: 'float32',
    buffer,
    length: 2,
    byteOffset: 28,
    byteStride: 16,
    ownsBuffer: false
  });
  webgpuDevice.handle.pushErrorScope('validation');
  try {
    const manager = new LayerManager(webgpuDevice, {viewport: viewport0});
    const errors: Error[] = [];
    manager.setProps({onError: error => errors.push(error)});
    let layer = new HeatmapLayer({
      positions,
      weights: [weights],
      weightsTextureSize: 128,
      getPosition: () => {
        throw new Error('Accessor called');
      }
    });
    try {
      for (const count of [2, 1, 0, 2]) {
        layer = layer.clone({numInstances: count});
        manager.setLayers([layer]);
        expect(errors.map(error => error.message)).toEqual([]);
        expect(layer.state.weightsTransform.model.instanceCount).toBe(count);
        const model = layer.state.weightsTransform.model;
        const vertexArray = model.vertexArray;
        for (const [name, offset] of [
          ['instancePositions', 16],
          ['instanceWeights', 28]
        ] as const) {
          const slot = vertexArray.getBufferSlot(name)!;
          expect(slot).not.toBeNull();
          expect(vertexArray.attributes[slot]).toBe(buffer);
          expect(vertexArray.attributeByteOffsets[slot]).toBe(offset);
          expect(model.bufferLayout.find(layout => layout.name === name)!.byteStride).toBe(16);
        }
      }
    } finally {
      manager.finalize();
    }
    expect(buffer.destroyed).toBe(false);
  } finally {
    positions.destroy();
    weights.destroy();
    buffer.destroy();
    expect(await webgpuDevice.handle.popErrorScope()).toBeNull();
  }
});

test('Heatmap selects a blendable and filterable WebGPU accumulation format', () => {
  for (const [blend, filter, half, expected] of [
    [true, true, true, 'rgba32float'],
    [true, false, true, 'rgba16float'],
    [false, true, true, 'rgba16float'],
    [false, false, false, 'rgba8unorm']
  ] as const) {
    let format: string | undefined;
    HeatmapLayer.prototype._setupTextureParams.call({
      context: {
        device: {
          type: 'webgpu',
          limits: {maxTextureDimension2D: 1024},
          getTextureFormatCapabilities: name =>
            name === 'rgba32float'
              ? {render: true, blend, filter}
              : {render: true, blend: half, filter: half}
        }
      },
      props: {weightsTextureSize: 512},
      setState: state => {
        format = state.format;
      }
    } as any);
    expect(format).toBe(expected);
  }
});

/** Allow tests to read the accumulation texture directly. */
class ReadableHeatmapLayer extends HeatmapLayer {
  /** Name used for the test layer lifecycle. */
  static layerName = 'ReadableHeatmapLayer';

  /** Add copy source usage to the weights texture before binding it to the transform. */
  override _createTextures(): void {
    super._createTextures();
    const texture = this.state.weightsTexture!;
    this.setState({
      weightsTexture: this.context.device.createTexture({
        ...texture.props,
        usage: texture.props.usage! | Texture.COPY_SRC
      })
    });
    texture.destroy();
  }
}

/** Read the accumulated density texture in its native format. */
async function readWeights(
  gpu: NonNullable<Awaited<ReturnType<typeof getWebGPUTestDevice>>>,
  current: ReadableHeatmapLayer
) {
  const texture = current.state.weightsTexture!;
  const bytesPerRow =
    texture.width *
    (texture.format === 'rgba32float' ? 16 : texture.format === 'rgba16float' ? 8 : 4);
  const readback = gpu.createBuffer({
    byteLength: bytesPerRow * texture.height,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    const encoder = gpu.createCommandEncoder();
    encoder.copyTextureToBuffer({
      sourceTexture: texture,
      destinationBuffer: readback,
      bytesPerRow,
      width: texture.width,
      height: texture.height
    });
    gpu.submit(encoder.finish());
    return await readback.readAsync();
  } finally {
    readback.destroy();
  }
}

for (const borrowed of [false, true]) {
  test(`Heatmap clips ${borrowed ? 'borrowed' : 'accessor'} sources before accumulating density`, async ({
    skip
  }) => {
    const gpu = await getWebGPUTestDevice();
    if (!gpu) return skip();
    const {GPUVector} = await import('@luma.gl/graph/api');
    const points = [
      [-122, 38, 0, 1],
      [-121.98, 38, 0, 100]
    ];
    const buffer = gpu.createBuffer({
      data: new Float32Array(points.flat()),
      usage: Buffer.VERTEX
    });
    const positions = new GPUVector({
      type: 'buffer',
      name: 'positions',
      format: 'float32x3',
      length: 2,
      byteStride: 16,
      buffer,
      ownsBuffer: false
    });
    const weights = new GPUVector({
      type: 'buffer',
      name: 'weights',
      format: 'float32',
      length: 2,
      byteOffset: 12,
      byteStride: 16,
      buffer,
      ownsBuffer: false
    });
    const manager = new LayerManager(gpu, {viewport: viewport0});
    const errors: Error[] = [];
    manager.setProps({onError: error => errors.push(error)});
    const layer = new ReadableHeatmapLayer({
      weightsTextureSize: 64,
      radiusPixels: 8,
      ...(borrowed
        ? {positions, weights: [weights]}
        : {
            data: points,
            getPosition: d => d.slice(0, 3),
            getWeight: d => d[3]
          }),
      extensions: [new ClipExtension()],
      clipBounds: [-122.01, 37.99, -121.99, 38.01]
    });
    gpu.handle.pushErrorScope('validation');
    try {
      manager.setLayers([layer]);
      const clipped = await readWeights(gpu, layer);
      expect(clipped.some(Boolean)).toBe(true);
      const onePoint = layer.clone({numInstances: 1});
      manager.setLayers([onePoint]);
      expect(await readWeights(gpu, onePoint)).toEqual(clipped);
      const outside = onePoint.clone({clipBounds: [-122.1, 38.1, -122.05, 38.2]});
      manager.setLayers([outside]);
      expect((await readWeights(gpu, outside)).some(Boolean)).toBe(false);
      /** Get the retained display layer after changing the clipping mode. */
      const display = () =>
        manager.getLayers().find(layer => layer instanceof TriangleLayer) as TriangleLayer;
      expect(display().state.model.shaderInputs.modules.clip).toBeUndefined();

      const displayClipped = outside.clone({clipByInstance: false});
      manager.setLayers([displayClipped]);
      expect((await readWeights(gpu, displayClipped)).some(Boolean)).toBe(true);
      expect(display().state.model.shaderInputs.modules.clip).toBeDefined();

      const sourceClipped = displayClipped.clone({clipByInstance: true});
      manager.setLayers([sourceClipped]);
      expect((await readWeights(gpu, sourceClipped)).some(Boolean)).toBe(false);
      expect(display().state.model.shaderInputs.modules.clip).toBeUndefined();
      expect(errors).toEqual([]);
    } finally {
      manager.finalize();
      positions.destroy();
      weights.destroy();
      buffer.destroy();
      expect(await gpu.handle.popErrorScope()).toBeNull();
    }
  });
}

test('Heatmap accumulates weights using borrowed numeric DataFilter columns', async ({skip}) => {
  const gpu = await getWebGPUTestDevice();
  if (!gpu) return skip();
  const {GPUVector} = await import('@luma.gl/graph/api');
  const buffer = gpu.createBuffer({
    data: new Float32Array([-122, 38, 0, 1, 2, -121.98, 38, 0, 100, 9]),
    usage: Buffer.VERTEX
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
  const weights = new GPUVector({
    type: 'buffer',
    name: 'weights',
    format: 'float32',
    length: 2,
    byteStride: 20,
    byteOffset: 12,
    buffer,
    ownsBuffer: false
  });
  const filterValues = new GPUVector({
    type: 'buffer',
    name: 'filterValues',
    format: 'float32',
    length: 2,
    byteStride: 20,
    byteOffset: 16,
    buffer,
    ownsBuffer: false
  });
  const manager = new LayerManager(gpu, {viewport: viewport0});
  const errors: Error[] = [];
  manager.setProps({onError: error => errors.push(error)});
  const layer = new ReadableHeatmapLayer({
    weightsTextureSize: 64,
    radiusPixels: 8,
    positions,
    weights: [weights],
    extensionAttributes: {filterValues},
    extensions: [new DataFilterExtension({filterSize: 1})],
    filterRange: [0, 4]
  });
  gpu.handle.pushErrorScope('validation');
  try {
    manager.setLayers([layer]);
    const filtered = await readWeights(gpu, layer);
    expect(filtered.some(Boolean)).toBe(true);

    const onePoint = layer.clone({numInstances: 1});
    manager.setLayers([onePoint]);
    expect(await readWeights(gpu, onePoint)).toEqual(filtered);

    const outside = onePoint.clone({filterRange: [0, 1]});
    manager.setLayers([outside]);
    expect((await readWeights(gpu, outside)).some(Boolean)).toBe(false);

    const replacement = outside.clone({
      extensionAttributes: {filterValues: weights}
    });
    manager.setLayers([replacement]);
    expect(await readWeights(gpu, replacement)).toEqual(filtered);
    expect(errors).toEqual([]);
  } finally {
    manager.finalize();
    positions.destroy();
    weights.destroy();
    filterValues.destroy();
    buffer.destroy();
    expect(await gpu.handle.popErrorScope()).toBeNull();
  }
});

test('HeatmapLayer sets only declared weight bindings and includes filter attributes', () => {
  const warnings = vi.spyOn(log, 'warn');
  try {
    testLayer({
      Layer: HeatmapLayer<[number, number], DataFilterExtensionProps<[number, number]>>,
      viewport: viewport0!,
      onError: error => {
        throw error;
      },
      testCases: [
        {
          title: 'Filter heatmap points by value',
          props: {
            data: [
              [0, 0],
              [1, 1]
            ],
            getPosition: point => point,
            weightsTextureSize: 128,
            extensions: [new DataFilterExtension({filterSize: 1})],
            getFilterValue: point => point[0],
            filterRange: [0, 1]
          },
          onAfterUpdate({layer}) {
            expect(
              layer.state.weightsTransform?.model.bufferLayout.some(
                attribute => attribute.name === 'filterValues'
              )
            ).toBe(true);
          }
        }
      ]
    });
    const messages = warnings.mock.calls.map(([message]) => String(message));
    expect(
      messages.filter(message =>
        /Binding weightsTexture|layout for attribute "filterValues"/.test(message)
      )
    ).toEqual([]);
  } finally {
    warnings.mockRestore();
  }
});
