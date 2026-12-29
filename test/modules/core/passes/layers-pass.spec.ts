// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';

import {
  Layer,
  CompositeLayer,
  LayerManager,
  Viewport,
  MapView,
  OrthographicView
} from '@deck.gl/core';
import {layerIndexResolver} from '@deck.gl/core/passes/layers-pass';
import DrawLayersPass from '@deck.gl/core/passes/draw-layers-pass';
import PickLayersPass from '@deck.gl/core/passes/pick-layers-pass';
import {ScatterplotLayer} from '@deck.gl/layers';
import {device} from '@deck.gl/test-utils/vitest';
import {Buffer, Texture} from '@luma.gl/core';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {getGLParameters} from '@luma.gl/core/webgl';
import type {CanvasContext, RenderPipelineParameters} from '@luma.gl/core';
import {Model} from '@luma.gl/engine';

class TestLayer extends Layer {
  initializeState() {}
}

class RecordingLayer extends TestLayer {
  draw({parameters}) {
    (this.props as any).onDraw({viewport: this.context.viewport.id, parameters});
  }
}

class TestCompositeLayer extends CompositeLayer {
  filterSubLayer({layer, viewport}) {
    const {viewportId} = layer.props;
    return !viewportId || viewportId === viewport.id;
  }

  renderLayers() {
    const {subLayers} = this.props;

    return subLayers.map(props =>
      props.children
        ? new TestCompositeLayer(
            this.getSubLayerProps({id: props.id, subLayers: props.children}),
            props
          )
        : new TestLayer(this.getSubLayerProps({id: props.id}), props)
    );
  }
}

test.for(['webgl', 'webgpu'] as const)(
  'Layer resolves depth settings on a real %s draw',
  async (backend, {skip}) => {
    const renderDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
    if (!renderDevice || renderDevice.type !== backend) {
      skip();
      return;
    }

    const viewport = new Viewport({width: 4, height: 4});
    const manager = new LayerManager(renderDevice, {viewport});
    const framebuffer = renderDevice.createFramebuffer({
      width: 4,
      height: 4,
      colorAttachments: ['rgba8unorm'],
      depthStencilAttachment: 'depth24plus'
    });
    const model = new Model(renderDevice, {
      ...(backend === 'webgpu'
        ? {
            source: `
              @vertex fn vertexMain() -> @builtin(position) vec4<f32> {
                return vec4<f32>(0.0, 0.0, 0.0, 1.0);
              }
              @fragment fn fragmentMain() -> @location(0) vec4<f32> {
                return vec4<f32>(1.0);
              }
            `,
            vertexEntryPoint: 'vertexMain',
            fragmentEntryPoint: 'fragmentMain'
          }
        : {
            vs: '#version 300 es\nvoid main() { gl_Position = vec4(0.0, 0.0, 0.0, 1.0); }',
            fs: '#version 300 es\nprecision highp float;\nout vec4 color;\nvoid main() { color = vec4(1.0); }'
          }),
      depthStencilAttachmentFormat: 'depth24plus',
      parameters: {depthWriteEnabled: false, depthBias: -8},
      vertexCount: 3
    });
    const layer = new TestLayer({autoDepthBias: false});
    vi.spyOn(layer, 'getModels').mockReturnValue([model]);
    try {
      manager.setLayers([layer]);
      const initialParameters = model.parameters;
      for (const depthWriteEnabled of [undefined, true, undefined]) {
        const renderPass = renderDevice.beginRenderPass({framebuffer});
        const setPipeline = vi.spyOn(renderPass, 'setPipeline');
        const draw = vi.spyOn(renderPass, 'draw');
        try {
          const parameters: RenderPipelineParameters = {depthWriteEnabled};
          layer._drawLayer({
            renderPass,
            shaderModuleProps: null,
            uniforms: {layerIndex: 2},
            parameters,
            pipelineParameters: parameters
          });
          const resolved =
            backend === 'webgpu'
              ? setPipeline.mock.lastCall?.[0].props.parameters
              : draw.mock.lastCall?.[0].parameters;
          expect(resolved).toMatchObject({
            depthWriteEnabled: depthWriteEnabled ?? false,
            depthBias: -8
          });
          expect(model.parameters).toBe(initialParameters);
        } finally {
          renderPass.end();
          renderDevice.submit();
        }
      }
    } finally {
      manager.finalize();
      model.destroy();
      framebuffer.destroy();
    }
  }
);

test('LayersPass#layerIndexResolver', () => {
  const TEST_CASES = [
    {
      title: 'nesting',
      layers: [
        new TestCompositeLayer({
          id: 'layer-1',
          subLayers: [
            {
              id: 'layer-1-1',
              children: [
                {
                  id: 'layer-1-1-1',
                  children: [{id: 'layer-1-1-1-1'}, {id: 'layer-1-1-1-2'}]
                },
                {
                  id: 'layer-1-1-2',
                  children: [{id: 'layer-1-1-2-1'}, {id: 'layer-1-1-2-2'}]
                }
              ]
            }
          ]
        })
      ],
      expected: {
        'layer-1': 0,
        'layer-1-1': 0,
        'layer-1-1-1': 0,
        'layer-1-1-1-1': 0,
        'layer-1-1-1-2': 1,
        'layer-1-1-2': 2,
        'layer-1-1-2-1': 2,
        'layer-1-1-2-2': 3
      }
    },
    {
      title: 'visibility',
      layers: [
        new TestLayer({id: 'layer-1'}),
        new TestLayer({id: 'layer-2', visible: false}),
        new TestLayer({id: 'layer-3'}),
        new TestCompositeLayer({
          id: 'layer-4',
          visible: false,
          subLayers: [{id: 'layer-4-1'}, {id: 'layer-4-2'}]
        }),
        new TestCompositeLayer({
          id: 'layer-5',
          subLayers: [
            {
              id: 'layer-5-1',
              children: [
                {id: 'layer-5-1-1'},
                {id: 'layer-5-1-2'},
                {id: 'layer-5-1-3', visible: false}
              ]
            },
            {id: 'layer-5-2'},
            {
              id: 'layer-5-3',
              children: [{id: 'layer-5-3-1'}, {id: 'layer-5-3-2'}]
            }
          ]
        })
      ],
      expected: {
        'layer-1': 0,
        'layer-2': 1,
        'layer-3': 1,
        'layer-4': 2,
        'layer-4-1': 2,
        'layer-4-2': 2,
        'layer-5': 2,
        'layer-5-1': 2,
        'layer-5-1-1': 2,
        'layer-5-1-2': 3,
        'layer-5-1-3': 4,
        'layer-5-2': 4,
        'layer-5-3': 5,
        'layer-5-3-1': 5,
        'layer-5-3-2': 6
      }
    },
    {
      title: 'index override',
      layers: [
        new TestLayer({id: 'layer-1'}),
        new TestCompositeLayer({
          id: 'layer-2',
          subLayers: [
            {
              id: 'layer-2-1',
              _offset: 0,
              children: [
                {id: 'layer-2-1-1', _offset: 2},
                {id: 'layer-2-1-2', _offset: 1},
                {id: 'layer-2-1-3', _offset: 0}
              ]
            },
            {
              id: 'layer-2-2',
              _offset: 0,
              children: [
                {id: 'layer-2-2-1'},
                {id: 'layer-2-2-2'},
                {
                  id: 'layer-2-2-3',
                  children: [{id: 'layer-2-2-3-1'}, {id: 'layer-2-2-3-2'}]
                },
                {id: 'layer-2-2-4'}
              ]
            },
            {
              id: 'layer-2-3',
              children: [{id: 'layer-2-3-1'}, {id: 'layer-2-3-2'}, {id: 'layer-2-3-3'}]
            }
          ]
        }),
        new TestLayer({id: 'layer-3', _offset: 0}),
        new TestLayer({id: 'layer-4'})
      ],
      expected: {
        'layer-1': 0,
        'layer-2': 1,
        'layer-2-1': 1,
        'layer-2-1-1': 3,
        'layer-2-1-2': 2,
        'layer-2-1-3': 1,
        'layer-2-2': 1,
        'layer-2-2-1': 1,
        'layer-2-2-2': 2,
        'layer-2-2-3': 3,
        'layer-2-2-3-1': 3,
        'layer-2-2-3-2': 4,
        'layer-2-2-4': 5,
        'layer-2-3': 6,
        'layer-2-3-1': 6,
        'layer-2-3-2': 7,
        'layer-2-3-3': 8,
        'layer-3': 0,
        'layer-4': 9
      }
    }
  ];

  for (const testCase of TEST_CASES) {
    const resolver = layerIndexResolver();
    const resolver2 = layerIndexResolver();

    const layerManager = new LayerManager(device, {viewport: new Viewport()});
    layerManager.setLayers(testCase.layers);
    const layers = layerManager.getLayers();

    console.log(testCase.title);
    for (const layer of layers) {
      const result = resolver(layer, !layer.isComposite && layer.props.visible);
      const expected = testCase.expected[layer.id];
      expect(result, layer.id).toBe(expected);

      // Should yield the same result even if parent layer is not resolved first
      if (!layer.isComposite) {
        const result2 = resolver2(layer, layer.props.visible);
        expect(result2, layer.id).toBe(expected);
      }
    }
  }
});

test('LayersPass#shouldDrawLayer', () => {
  const layers = [
    new TestCompositeLayer({
      id: 'test-composite',
      subLayers: [
        {
          id: 'test-sub-1',
          children: [
            {id: 'test-sub-1A', viewportId: 'A'},
            {id: 'test-sub-1B', viewportId: 'B'}
          ]
        },
        {
          id: 'test-sub-2'
        }
      ]
    }),
    new TestLayer({
      id: 'test-primitive',
      visible: false
    }),
    new TestLayer({
      id: 'test-primitive-visible'
    })
  ];

  const layerManager = new LayerManager(device, {viewport: new Viewport()});
  const layersPass = new DrawLayersPass(device);
  layerManager.setLayers(layers);

  const layerFilterCalls = [];
  let renderStats = layersPass.render({
    viewports: [new Viewport({id: 'A'})],
    layers: layerManager.getLayers(),
    layerFilter: ({layer}) => {
      layerFilterCalls.push(layer.id);
      return true;
    },
    onViewportActive: layerManager.activateViewport,
    onError: err => expect(err).toBeFalsy()
  })[0];
  expect(layerFilterCalls, 'layerFilter is called twice').toEqual([
    'test-composite',
    'test-primitive-visible'
  ]);
  expect(
    renderStats.totalCount === 7 && renderStats.compositeCount === 2,
    'Total # of layers'
  ).toBeTruthy();
  expect(renderStats.visibleCount, '# of rendered layers').toBe(3); // test-sub-1A, test-sub-2, test-primitive-visible

  renderStats = layersPass.render({
    viewports: [new Viewport({id: 'B'})],
    layers: layerManager.getLayers(),
    layerFilter: ({layer}) => layer.id !== 'test-composite',
    onViewportActive: layerManager.activateViewport,
    onError: err => expect(err).toBeFalsy()
  })[0];
  expect(
    renderStats.totalCount === 7 && renderStats.compositeCount === 2,
    'Total # of layers'
  ).toBeTruthy();
  expect(renderStats.visibleCount, '# of rendered layers').toBe(1); // test-primitive-visible
});

test('LayersPass#viewParameters', () => {
  const drawCalls = [];
  const layers = [
    new RecordingLayer({
      id: 'test',
      parameters: {
        depthWriteEnabled: true,
        blend: false
      },
      onDraw: drawCall => drawCalls.push(drawCall)
    })
  ];

  const layerManager = new LayerManager(device, {
    viewport: new Viewport(),
    deck: {
      props: {
        parameters: {
          blend: true,
          depthWriteEnabled: false,
          depthCompare: 'less',
          blendColorSrcFactor: 'src-alpha'
        }
      }
    } as any
  });
  const layersPass = new DrawLayersPass(device);
  layerManager.setLayers(layers);

  const views = {
    A: new MapView({
      id: 'A',
      parameters: {
        depthCompare: 'always',
        cullMode: 'back'
      }
    }),
    B: new MapView({
      id: 'B',
      parameters: {
        depthCompare: 'greater',
        cullMode: 'none'
      }
    })
  };

  const beginRenderPass = vi.spyOn(device, 'beginRenderPass');
  const submit = vi.spyOn(device, 'submit');
  layersPass.render({
    viewports: [new Viewport({id: 'A'}), new Viewport({id: 'B'})],
    views,
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport,
    onError: err => expect(err).toBeFalsy()
  });

  expect(beginRenderPass, 'each logical WebGL viewport owns a render pass').toHaveBeenCalledTimes(
    2
  );
  expect(submit, 'all WebGL viewports are submitted together').toHaveBeenCalledOnce();
  expect(drawCalls, 'layer drawn once in each view').toHaveLength(2);
  expect(drawCalls[0].viewport, 'first viewport id').toBe('A');
  expect(drawCalls[0].parameters, 'view parameters are merged for view A').toMatchObject({
    blend: false,
    depthWriteEnabled: true,
    depthCompare: 'always',
    blendColorSrcFactor: 'src-alpha',
    cullMode: 'back'
  });
  expect(drawCalls[1].viewport, 'second viewport id').toBe('B');
  expect(drawCalls[1].parameters, 'view parameters are merged for view B').toMatchObject({
    blend: false,
    depthWriteEnabled: true,
    depthCompare: 'greater',
    blendColorSrcFactor: 'src-alpha',
    cullMode: 'none'
  });
  beginRenderPass.mockRestore();
  submit.mockRestore();
});

test('PickLayersPass scopes the encoded WebGL blend constant to each layer', ({skip}) => {
  if (device.type !== 'webgl') {
    skip();
    return;
  }

  const viewport = new Viewport({width: 4, height: 4});
  const manager = new LayerManager(device, {viewport});
  const pickingFBO = device.createFramebuffer({
    width: 4,
    height: 4,
    colorAttachments: ['rgba8unorm']
  });
  const layers = ['first', 'second'].map(id => new TestLayer({id, pickable: true}));
  const layerCodes: number[] = [];
  for (const layer of layers) {
    vi.spyOn(layer, 'draw').mockImplementation(({renderPass, renderPassParameters}) => {
      const blendConstant = renderPassParameters?.blendConstant;
      expect(blendConstant).toBeDefined();
      const alpha = renderPass.getParameters().blendConstant[3];
      expect(alpha).toBeCloseTo(blendConstant![3]);
      layerCodes.push(Math.round(alpha * 255));
    });
  }

  try {
    manager.setLayers(layers);
    const {decodePickingColor} = new PickLayersPass(device).render({
      pickingFBO,
      deviceRect: {x: 0, y: 0, width: 4, height: 4},
      layers: manager.getLayers(),
      viewports: [viewport],
      onViewportActive: manager.activateViewport
    });
    expect(
      layerCodes.map(
        alpha => decodePickingColor?.(new Uint8Array([1, 0, 0, alpha]))?.pickedLayer.id
      )
    ).toEqual(['first', 'second']);
  } finally {
    manager.finalize();
    pickingFBO.destroy();
  }
});

test('LayersPass#WebGPU renders and picks each repeated world in a separate pass', async ({
  skip
}) => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    skip();
  }

  const width = 1152;
  const height = 128;
  const view = new MapView({repeat: true});
  const viewport = view.makeViewport({
    width,
    height,
    viewState: {longitude: 0, latitude: 0, zoom: 0}
  });
  const subViewports = viewport.subViewports!;
  expect(subViewports, 'the viewport includes three visible world copies').toHaveLength(3);

  const colorTexture = webgpuDevice.createTexture({
    format: 'rgba8unorm',
    width,
    height,
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = webgpuDevice.createFramebuffer({
    width,
    height,
    colorAttachments: [colorTexture],
    depthStencilAttachment: 'depth24plus'
  });
  const readbackOptions = {x: 0, y: height / 2, width, height: 1};
  const readbackLayout = colorTexture.computeMemoryLayout(readbackOptions);
  const readbackBuffer = webgpuDevice.createBuffer({
    byteLength: readbackLayout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  const layer = new ScatterplotLayer({
    id: 'webgpu-repeated-world',
    data: [{position: [0, 0]}],
    getPosition: point => point.position,
    getFillColor: [255, 0, 0, 255],
    radiusMinPixels: 8,
    pickable: true
  });
  const layerManager = new LayerManager(webgpuDevice, {viewport});
  const layersPass = new DrawLayersPass(webgpuDevice);
  const pickLayersPass = new PickLayersPass(webgpuDevice);
  const beginRenderPass = vi.spyOn(webgpuDevice, 'beginRenderPass');
  const submit = vi.spyOn(webgpuDevice, 'submit');

  try {
    layerManager.setProps({
      onError: error => {
        throw error;
      }
    });
    layerManager.setLayers([layer]);
    beginRenderPass.mockClear();
    submit.mockClear();

    const renderStats = layersPass.render({
      framebuffer,
      viewports: [viewport],
      views: {[view.id]: view},
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      pass: 'webgpu-repeat-regression'
    });
    expect(renderStats, 'one render result is returned for each world copy').toHaveLength(3);
    expect(beginRenderPass, 'each world copy owns a render pass').toHaveBeenCalledTimes(3);
    expect(submit, 'each world copy is submitted in its own pass').toHaveBeenCalledTimes(3);

    colorTexture.readBuffer(readbackOptions, readbackBuffer);
    const pixels = await readbackBuffer.readAsync(0, readbackLayout.byteLength);
    const worldColors = subViewports.map(subViewport => {
      const pixelIndex = Math.round(subViewport.project([0, 0])[0]) * 4;
      return Array.from(pixels.subarray(pixelIndex, pixelIndex + 4));
    });

    expect(worldColors, 'each world copy is visible at its projected position').toEqual([
      [255, 0, 0, 255],
      [255, 0, 0, 255],
      [255, 0, 0, 255]
    ]);

    beginRenderPass.mockClear();
    submit.mockClear();
    const {decodePickingColor, stats: pickingStats} = pickLayersPass.render({
      pickingFBO: framebuffer,
      deviceRect: {x: 0, y: 0, width, height},
      viewports: [viewport],
      views: {[view.id]: view},
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      pass: 'webgpu-repeat-picking-regression',
      pickZ: false
    });

    expect(pickingStats, 'one picking result is returned for each world copy').toHaveLength(3);
    expect(beginRenderPass, 'each picked world owns a render pass').toHaveBeenCalledTimes(3);
    expect(submit, 'each world copy is picked in its own pass').toHaveBeenCalledTimes(3);

    colorTexture.readBuffer(readbackOptions, readbackBuffer);
    const pickingPixels = await readbackBuffer.readAsync(0, readbackLayout.byteLength);
    const pickedWorlds = subViewports.map(subViewport => {
      const pixelIndex = Math.round(subViewport.project([0, 0])[0]) * 4;
      return decodePickingColor?.(pickingPixels.subarray(pixelIndex, pixelIndex + 4));
    });

    expect(
      pickedWorlds.map(pickedWorld => pickedWorld?.pickedLayer.id),
      'each world copy decodes to the pickable layer'
    ).toEqual([layer.id, layer.id, layer.id]);
    for (const pickedWorld of pickedWorlds) {
      expect(pickedWorld?.pickedObjectIndex, 'the selected object index is preserved').toBe(0);
      expect(pickedWorld?.pickedViewports, 'the logical viewport is recorded exactly once').toEqual(
        [viewport]
      );
    }
  } finally {
    beginRenderPass.mockRestore();
    submit.mockRestore();
    readbackBuffer.destroy();
    layerManager.finalize();
    framebuffer.destroy();
    colorTexture.destroy();
  }
});

test('LayersPass#WebGPU viewport uses a top-left origin', async ({skip}) => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    skip();
    return;
  }

  const size = 64;
  // The view covers the top quarter of the framebuffer
  const view = new OrthographicView({id: 'top', x: 0, y: 0, width: '100%', height: '25%'});
  const viewport = view.makeViewport({
    width: size,
    height: size,
    viewState: {target: [0, 0, 0], zoom: 0}
  });
  const colorTexture = webgpuDevice.createTexture({
    format: 'rgba8unorm',
    width: size,
    height: size,
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = webgpuDevice.createFramebuffer({
    width: size,
    height: size,
    colorAttachments: [colorTexture],
    depthStencilAttachment: 'depth24plus'
  });
  const readbackOptions = {x: size / 2, y: 0, width: 1, height: size};
  const readbackLayout = colorTexture.computeMemoryLayout(readbackOptions);
  const readbackBuffer = webgpuDevice.createBuffer({
    byteLength: readbackLayout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  const layerManager = new LayerManager(webgpuDevice, {viewport});
  const layersPass = new DrawLayersPass(webgpuDevice);

  try {
    layerManager.setProps({
      onError: error => {
        throw error;
      }
    });
    layerManager.setLayers([
      new ScatterplotLayer({
        id: 'webgpu-viewport-origin',
        data: [{position: [0, 0]}],
        getPosition: point => point.position,
        getFillColor: [255, 0, 0, 255],
        radiusUnits: 'pixels',
        getRadius: 4
      })
    ]);
    layersPass.render({
      framebuffer,
      viewports: [viewport],
      views: {[view.id]: view},
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      clearColor: [0, 0, 0, 0]
    });

    colorTexture.readBuffer(readbackOptions, readbackBuffer);
    const pixels = await readbackBuffer.readAsync(0, readbackLayout.byteLength);
    const getRowColor = (row: number) => {
      const start = row * readbackLayout.bytesPerRow;
      return Array.from(pixels.subarray(start, start + 4));
    };

    expect(getRowColor(size / 8), 'the view is drawn in the top quarter').toEqual([255, 0, 0, 255]);
    expect(getRowColor(size - size / 8), 'nothing is drawn in the bottom quarter').toEqual([
      0, 0, 0, 0
    ]);
  } finally {
    readbackBuffer.destroy();
    layerManager.finalize();
    framebuffer.destroy();
    colorTexture.destroy();
  }
});

test('LayersPass#WebGPU viewport is not larger than a framebuffer with a rounded size', async ({
  skip
}) => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    skip();
    return;
  }

  // Half the resolution of a 101 x 81 viewport is 50.5 x 40.5 pixels
  const framebuffer = webgpuDevice.createFramebuffer({
    width: 50,
    height: 40,
    colorAttachments: ['rgba8unorm']
  });
  const base = new Viewport({id: 'base', width: 101, height: 81});
  const inset = new Viewport({id: 'inset', x: 1, y: 1, width: 41, height: 21});
  const layerManager = new LayerManager(webgpuDevice, {viewport: base});
  const layersPass = new DrawLayersPass(webgpuDevice);
  const beginRenderPass = vi.spyOn(webgpuDevice, 'beginRenderPass');

  try {
    const getGLViewport = (viewport: Viewport) => {
      beginRenderPass.mockClear();
      layersPass.render({
        framebuffer,
        viewports: [viewport],
        layers: [],
        onViewportActive: layerManager.activateViewport,
        shaderModuleProps: {project: {devicePixelRatio: 0.5}}
      });
      return beginRenderPass.mock.results[0].value.parameters.viewport.slice(0, 4);
    };

    expect(getGLViewport(base), 'the part of a pixel outside is removed').toEqual([0, 0, 50, 40]);
    expect(getGLViewport(inset), 'a viewport that fits does not change').toEqual([
      0.5, 0.5, 20.5, 10.5
    ]);
  } finally {
    beginRenderPass.mockRestore();
    layerManager.finalize();
    framebuffer.destroy();
  }
});

test('LayersPass#WebGPU view clear stays inside its viewport', async ({skip}) => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    skip();
    return;
  }

  const size = 64;
  const colorTexture = webgpuDevice.createTexture({
    format: 'rgba8unorm',
    width: size,
    height: size,
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = webgpuDevice.createFramebuffer({
    width: size,
    height: size,
    colorAttachments: [colorTexture],
    depthStencilAttachment: 'depth24plus-stencil8'
  });
  const layout = colorTexture.computeMemoryLayout();
  const readbackBuffer = webgpuDevice.createBuffer({
    byteLength: layout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  const base = new OrthographicView({id: 'base'});
  const viewState = {target: [0, 0, 0], zoom: 0};
  const baseViewport = base.makeViewport({width: size, height: size, viewState});
  const layerManager = new LayerManager(webgpuDevice, {viewport: baseViewport});
  const layersPass = new DrawLayersPass(webgpuDevice);

  /** Draws a full-size view under an inset, and returns the colors at the left edge and the inset. */
  const renderInset = async (insetProps, options = {}) => {
    const inset = new OrthographicView({
      id: 'inset',
      x: '50%',
      width: '50%',
      clear: true,
      ...insetProps
    });
    webgpuDevice.pushErrorScope('validation');
    layersPass.render({
      framebuffer,
      viewports: [baseViewport, inset.makeViewport({width: size, height: size, viewState})!],
      views: {base, inset},
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      ...options
    });
    let validationError = '';
    webgpuDevice.popErrorScope(error => {
      validationError = error.message;
    });
    colorTexture.readBuffer({}, readbackBuffer);
    const pixels = await readbackBuffer.readAsync(0, layout.byteLength);
    const getColor = (x: number, y: number) => {
      const start = y * layout.bytesPerRow + x * 4;
      return Array.from(pixels.subarray(start, start + 4));
    };
    expect(validationError).toBe('');
    // The layer covers the middle of each view. The corner of the inset shows its background.
    return {
      base: getColor(16, 32),
      insetLayer: getColor(48, 32),
      insetBackground: getColor(62, 2)
    };
  };

  const red = [255, 0, 0, 255];
  const green = [0, 255, 0, 255];
  try {
    layerManager.setProps({
      onError: error => {
        throw error;
      }
    });
    // Writes the nearest depth in the base view, so the inset's layer needs a cleared depth
    layerManager.setLayers([
      new ScatterplotLayer({
        id: 'view-clear-base',
        data: [[0, 0]],
        getPosition: point => point,
        getFillColor: red,
        radiusUnits: 'pixels',
        getRadius: 60,
        parameters: {depthWriteEnabled: true, depthCompare: 'less'}
      })
    ]);

    let colors = await renderInset({clearColor: [0, 255, 0]});
    expect(colors.base, 'the other view is kept').toEqual(red);
    expect(colors.insetLayer, 'the layer draws over the cleared depth').toEqual(red);

    const layerFilter = ({viewport}) => viewport.id === 'base';
    colors = await renderInset({clearColor: [0, 255, 0]}, {layerFilter});
    expect(colors.base).toEqual(red);
    expect(colors.insetBackground, 'the inset is cleared to its color').toEqual(green);

    colors = await renderInset({}, {layerFilter});
    expect(colors.insetBackground, 'the default is transparent').toEqual([0, 0, 0, 0]);

    colors = await renderInset({clearColor: false}, {layerFilter});
    expect(colors.insetBackground, 'clearColor: false keeps the color').toEqual(red);

    colors = await renderInset({clearColor: [0, 255, 0]}, {layerFilter, isPicking: true});
    expect(colors.insetBackground, 'picking ignores clearColor').toEqual([0, 0, 0, 0]);

    colors = await renderInset({clearColor: [0, 255, 0]}, {layerFilter, colorMask: 2});
    expect(colors.insetBackground, 'the clear honors colorMask').toEqual([0, 255, 0, 0]);
  } finally {
    layersPass.cleanup();
    layerManager.finalize();
    readbackBuffer.destroy();
    framebuffer.destroy();
    colorTexture.destroy();
  }
});

test('LayersPass#clears a view once for all of its world copies', () => {
  const view = new MapView({id: 'repeat', repeat: true, clear: true, clearColor: [255, 0, 0]});
  const viewport = view.makeViewport({
    width: 400,
    height: 400,
    viewState: {longitude: 0, latitude: 0, zoom: -2}
  })!;
  expect(viewport.subViewports!.length, 'several world copies are visible').toBeGreaterThan(1);

  const layerManager = new LayerManager(device, {viewport});
  const layersPass = new DrawLayersPass(device);
  const beginRenderPass = vi.spyOn(device, 'beginRenderPass');
  try {
    layersPass.render({
      views: {[view.id]: view},
      viewports: [viewport],
      layers: [],
      onViewportActive: layerManager.activateViewport
    });
    const viewClears = beginRenderPass.mock.calls.filter(
      ([props]) => Array.isArray(props?.clearColor) && props.clearColor[0] === 1
    );
    expect(viewClears.length).toBe(1);
  } finally {
    beginRenderPass.mockRestore();
    layersPass.cleanup();
    layerManager.finalize();
  }
});

test('LayersPass#uses the supplied canvas context for viewport and clear passes', () => {
  const layer = new TestLayer({id: 'canvas-context-layer'});
  const viewport = new Viewport({id: 'canvas-context-view', x: 2, y: 3, width: 10, height: 8});
  const layerManager = new LayerManager(device, {viewport});
  const layersPass = new DrawLayersPass(device);
  const framebuffer = device.createFramebuffer({
    width: 60,
    height: 40,
    colorAttachments: ['rgba8unorm']
  });
  const canvasContext = {
    getCurrentFramebuffer: () => framebuffer,
    getDrawingBufferSize: () => [60, 40],
    cssToDeviceRatio: () => 2
  } as CanvasContext;

  layerManager.setLayers([layer]);
  const beginRenderPass = vi.spyOn(device, 'beginRenderPass');
  layersPass.render({
    canvasContext,
    views: {
      [viewport.id]: new MapView({id: viewport.id, clear: true, clearColor: [255, 128, 0, 0]})
    },
    viewports: [viewport],
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport
  });

  expect(
    // @ts-expect-error glParameters not exposed
    layerManager.context.renderPass.glParameters.viewport,
    'viewport uses the supplied drawing-buffer height and pixel ratio'
  ).toEqual([4, 18, 20, 16]);
  expect(beginRenderPass).toHaveBeenCalledTimes(2);
  expect(beginRenderPass.mock.calls[0][0].framebuffer).toBe(framebuffer);
  expect(beginRenderPass.mock.calls[1][0].clearColor).toEqual([1, 128 / 255, 0, 0]);
  expect(beginRenderPass.mock.calls[1][0].framebuffer).toBe(framebuffer);

  beginRenderPass.mockClear();
  layersPass.render({
    canvasContext,
    views: {[viewport.id]: new MapView({id: viewport.id, clear: true, clearColor: [255, 128, 0]})},
    viewports: [viewport],
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport
  });
  expect(beginRenderPass.mock.calls[1][0].clearColor, 'omitted byte alpha is opaque').toEqual([
    1,
    128 / 255,
    0,
    1
  ]);

  for (const [clearColor, expected] of [
    [
      [1, 0.5, 0, 0],
      [1, 0.5, 0, 0]
    ],
    [
      [1, 0.5, 0],
      [1, 0.5, 0, 1]
    ]
  ]) {
    beginRenderPass.mockClear();
    layersPass.render({
      canvasContext,
      normalizedColors: true,
      views: {[viewport.id]: new MapView({id: viewport.id, clear: true, clearColor})},
      viewports: [viewport],
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport
    });
    expect(beginRenderPass.mock.calls[1][0].clearColor).toEqual(expected);
  }

  beginRenderPass.mockRestore();
  layerManager.finalize();
  framebuffer.destroy();
});

test('LayersPass#GLViewport', () => {
  const layers = [
    new TestLayer({
      id: 'test'
    })
  ];

  const layerManager = new LayerManager(device, {viewport: new Viewport()});
  const layersPass = new DrawLayersPass(device);
  const framebuffer = device.createFramebuffer({
    width: 100,
    height: 100,
    colorAttachments: ['rgba8unorm']
  });
  // Browser-mode Playwright can expose a higher CSS-to-device ratio than headless/unit
  // environments. Derive the expected GL viewport from the active device ratio so this
  // test validates the coordinate conversion logic instead of hardcoding a 1x assumption.
  const [, drawingBufferHeight] = device.canvasContext.getDrawingBufferSize();
  layerManager.setLayers(layers);

  const testCases = [
    {
      name: 'default framebuffer',
      viewport: {}
    },
    {
      name: 'default framebuffer offset',
      viewport: {
        x: 0.5,
        y: 0.3
      }
    },
    {
      name: 'external framebuffer',
      framebuffer,
      viewport: {}
    },
    {
      name: 'external framebuffer pixel ratio 2',
      framebuffer,
      viewport: {},
      shaderModuleProps: {
        project: {
          devicePixelRatio: 2
        }
      }
    },
    {
      name: 'external framebuffer fill viewport',
      framebuffer,
      viewport: {x: 0, y: 0, width: 100, height: 100}
    },
    {
      name: 'external framebuffer offset',
      framebuffer,
      viewport: {x: 5, y: 10, width: 30, height: 30}
    },
    {
      name: 'external framebuffer offset pixel ratio 2',
      framebuffer,
      viewport: {x: 5, y: 10, width: 30, height: 30},
      shaderModuleProps: {
        project: {
          devicePixelRatio: 2
        }
      }
    }
  ];

  for (const {name, framebuffer: caseFramebuffer, viewport, shaderModuleProps} of testCases) {
    layersPass.render({
      framebuffer: caseFramebuffer,
      viewports: [new Viewport({id: 'A', ...viewport})],
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      shaderModuleProps,
      onError: err => expect(err).toBeFalsy()
    });

    const pixelRatio =
      shaderModuleProps?.project?.devicePixelRatio ?? device.canvasContext.cssToDeviceRatio();
    const height = caseFramebuffer ? caseFramebuffer.height : drawingBufferHeight;
    const dimensions = new Viewport({id: 'A', ...viewport});
    const expectedGLViewport = [
      dimensions.x * pixelRatio,
      height - (dimensions.y + dimensions.height) * pixelRatio,
      dimensions.width * pixelRatio,
      dimensions.height * pixelRatio
    ];

    expect(
      // @ts-expect-error glParameters not exposed
      layerManager.context.renderPass.glParameters.viewport,
      `${name} sets viewport correctly`
    ).toEqual(expectedGLViewport);
  }
});
