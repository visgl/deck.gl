// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {log} from '@deck.gl/core';
import {luma, Buffer, Texture, type Device, type Framebuffer} from '@luma.gl/core';
import {webgl2Adapter, type WebGLDevice} from '@luma.gl/core/webgl';
import {webglDevice as sharedWebGLDevice} from '@luma.gl/core/test-utils-legacy';
import {webgpuAdapter, type WebGPUDevice} from '@luma.gl/core/webgpu';
import {Deck, OrbitView, OrbitViewport, type Layer} from '@deck.gl/core';
import {
  _TerrainExtension as TerrainExtension,
  ClipExtension,
  type TerrainExtensionProps
} from '@deck.gl/extensions';
import {SimpleMeshLayer, ScenegraphLayer} from '@deck.gl/mesh-layers';
import {registerLoaders} from '@loaders.gl/core';
import {GLTFLoader} from '@loaders.gl/scene/gltf';
import {Geometry} from '@luma.gl/engine';
import {Matrix4} from '@math.gl/core/matrix';
import {
  PathLayer,
  ScatterplotLayer,
  ArcLayer,
  LineLayer,
  ColumnLayer,
  PointCloudLayer,
  SolidPolygonLayer,
  BitmapLayer,
  IconLayer,
  TextLayer,
  type PathLayerProps
} from '@deck.gl/layers';

registerLoaders(GLTFLoader);

const SIZE = 256;
const DATA = [
  {
    path: [
      [-100, 0],
      [100, 0]
    ],
    timestamps: [0, 100]
  }
];
// Keep slow software GPUs from accumulating frames while an async pixel read is pending.
class TestDeck extends Deck {
  pause() {
    this.animationLoop?.stop();
  }
  resume() {
    this.animationLoop?.start();
  }
}
let deck: TestDeck | undefined;
let container: HTMLDivElement | undefined;
let device: Device | undefined;
let framebuffer: Framebuffer | undefined;
let colorTexture: Texture | undefined;
const validationErrors: string[] = [];

async function readFrame(): Promise<Uint8Array> {
  if (device!.type === 'webgl') {
    const gl = (device as WebGLDevice).gl;
    const pixels = new Uint8Array(SIZE * SIZE * 4);
    gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  }
  // Submit the render pass before copying; WebGPU readback is asynchronous.
  device!.submit();
  const buffer = device!.createBuffer({
    byteLength: SIZE * SIZE * 4,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    const encoder = device!.createCommandEncoder();
    encoder.copyTextureToBuffer({
      sourceTexture: colorTexture!,
      destinationBuffer: buffer,
      bytesPerRow: SIZE * 4,
      width: SIZE,
      height: SIZE
    });
    device!.submit(encoder.finish());
    const data = await buffer.readAsync();
    const pixels = new Uint8Array(data.length);
    // Normalize texture origin to WebGL's bottom-left pixel coordinates.
    for (let y = 0; y < SIZE; y++) {
      pixels.set(data.subarray(y * SIZE * 4, (y + 1) * SIZE * 4), (SIZE - 1 - y) * SIZE * 4);
    }
    return pixels;
  } finally {
    buffer.destroy();
  }
}

afterEach(async () => {
  deck?.pause();
  if (device?.type === 'webgpu') await (device as WebGPUDevice).handle.queue.onSubmittedWorkDone();
  deck?.finalize();
  framebuffer?.destroy();
  colorTexture?.destroy();
  device?.destroy();
  // WebGLDevice.destroy does not release the browser context. Without this,
  // per-test canvases evict the shared device used by later lifecycle tests.
  if (device?.type === 'webgl') {
    (device as WebGLDevice).gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  container?.remove();
  deck = undefined;
  device = undefined;
  framebuffer = undefined;
  colorTexture = undefined;
  expect(validationErrors.splice(0)).toEqual([]);
  expect(sharedWebGLDevice?.isLost, 'The shared lifecycle-test context must remain valid').toBe(
    false
  );
});

function renderFrame(
  props: Partial<PathLayerProps & TerrainExtensionProps> = {},
  sideView: boolean | number = false,
  rotationOrbit = 0,
  terrain?: Layer | Layer[],
  timelineTime: number | null = 1000,
  overrideLayer?: Layer,
  orthographic = true
): Promise<Uint8Array> {
  const layer =
    overrideLayer ||
    new PathLayer({
      id: `path-${props.terrainDrawMode ?? 'xyz'}`,
      data: DATA,
      coordinateSystem: 'cartesian',
      getPath: d => d.path,
      widthUnits: 'pixels',
      getWidth: 8,
      getColor: [255, 255, 255],
      pickable: true,
      ...props
    });
  return new Promise((resolve, reject) => {
    // Freeze the renderer timeline for pixel comparisons, not the layer API.
    const onBeforeRender = () => {
      if (timelineTime !== null) {
        layer.context.timeline.pause();
        layer.context.timeline.setTime(timelineTime);
      }
    };
    let renderedFrames = 0;
    let captured = false;
    const onAfterRender = () => {
      if (captured) return;
      deck!.pause();
      device!.submit();
      const complete =
        device!.type === 'webgpu'
          ? (device as WebGPUDevice).handle.queue.onSubmittedWorkDone()
          : Promise.resolve();
      complete.then(() => {
        // Effect registration rebuilds source models before the height map becomes valid.
        if (
          !layer.isLoaded ||
          (device!.type === 'webgpu' &&
            layer.getModels().some(model => model.pipeline.isPending)) ||
          (terrain && renderedFrames++ < 2)
        ) {
          deck!.resume();
          return;
        }
        captured = true;
        readFrame().then(resolve, reject);
      }, reject);
    };
    if (deck) {
      deck.setProps({layers: [terrain, layer], onBeforeRender, onAfterRender, onError: reject});
      deck.resume();
    } else {
      deck = new TestDeck({
        device,
        _framebuffer: device!.type === 'webgpu' ? framebuffer : undefined,
        parent: container,
        width: SIZE,
        height: SIZE,
        useDevicePixels: false,
        _animate: true,
        views: new OrbitView({orbitAxis: 'Z', orthographic}),
        initialViewState: {
          target: [0, 0, 0],
          zoom: 0,
          rotationX: typeof sideView === 'number' ? sideView : sideView ? 0 : 90,
          rotationOrbit
        },
        layers: [terrain, layer],
        onBeforeRender,
        onAfterRender,
        onError: reject
      });
    }
  });
}

function totalBrightness(pixels: Uint8Array): number {
  return pixels.reduce((sum, value, index) => sum + (index % 4 === 3 ? 0 : value), 0);
}

function createTerrain(height: (x: number, y: number) => number, draw = false, operation?: 'draw') {
  const positions: number[] = [];
  const indices: number[] = [];
  const segments = 20;
  for (let row = 0; row <= segments; row++) {
    for (let col = 0; col <= segments; col++) {
      const x = -150 + col * 15;
      const y = -150 + row * 15;
      positions.push(x, y, height(x, y));
      if (row < segments && col < segments) {
        const vertex = row * (segments + 1) + col;
        indices.push(
          vertex,
          vertex + 1,
          vertex + segments + 1,
          vertex + 1,
          vertex + segments + 2,
          vertex + segments + 1
        );
      }
    }
  }
  return new SimpleMeshLayer({
    id: 'terrain',
    data: [{}],
    mesh: new Geometry({
      topology: 'triangle-list',
      indices: new Uint16Array(indices),
      attributes: {positions: {size: 3, value: new Float32Array(positions)}}
    }),
    coordinateSystem: 'cartesian',
    _instanced: false,
    getPosition: [0, 0, 0],
    getColor: [0, 0, 0],
    material: {ambient: 1, diffuse: 0, specularColor: [0, 0, 0]},
    operation: operation ?? (draw ? 'terrain+draw' : 'terrain'),
    parameters: {depthWriteEnabled: true, cullMode: 'none'}
  });
}

describe.each(['webgl', 'webgpu'] as const)('TerrainExtension %s rendering', backend => {
  beforeEach(async ({skip}) => {
    if (backend === 'webgpu') {
      const adapter = await navigator.gpu?.requestAdapter();
      if (import.meta.env.RENDER_TEST_DEVICE === 'webgpu') {
        expect(adapter, 'The required WebGPU test lane must expose an adapter').toBeTruthy();
      }
      if (!adapter) skip('WebGPU is unavailable in this browser');
    }
    container = document.createElement('div');
    container.style.cssText = `width: ${SIZE}px; height: ${SIZE}px`;
    document.body.appendChild(container);
    device = await luma.createDevice({
      type: backend,
      _cacheShaders: true,
      _cachePipelines: true,
      adapters: [webgl2Adapter, webgpuAdapter],
      createCanvasContext: {container, width: SIZE, height: SIZE, useDevicePixels: false}
    });
    expect(device.type).toBe(backend);
    if (backend === 'webgpu') {
      (device as WebGPUDevice).handle.addEventListener('uncapturederror', event => {
        validationErrors.push(event.error.message);
      });
    }
    colorTexture = device.createTexture({
      width: SIZE,
      height: SIZE,
      format: 'rgba8unorm',
      usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
    });
    framebuffer = device.createFramebuffer({
      width: SIZE,
      height: SIZE,
      colorAttachments: [colorTexture],
      depthStencilAttachment: 'depth24plus'
    });
  });
  it.each(backend === 'webgpu' ? [40, -40] : [40])(
    'fits a 2D path to a sloping height map at %s elevation',
    async elevation => {
      const height = (x: number, y: number) => elevation + x * 0.15 + y * 0.1;
      const elevatedData = [{...DATA[0], path: DATA[0].path.map(([x, y]) => [x, y, height(x, y)])}];
      const reference = await renderFrame({data: elevatedData}, 35);
      const fitted = await renderFrame(
        {
          extensions: [new TerrainExtension()],
          terrainDrawMode: 'offset'
        },
        35,
        0,
        createTerrain(height)
      );
      expect(totalBrightness(reference)).toBeGreaterThan(1000);
      let difference = 0;
      for (let i = 0; i < fitted.length; i++) {
        if (i % 4 !== 3) difference += Math.abs(fitted[i] - reference[i]);
      }
      expect(difference / totalBrightness(reference)).toBeLessThan(0.08);
    }
  );

  if (backend === 'webgpu')
    it('drapes a path and picks it at the terrain surface', async () => {
      const terrain = createTerrain(() => 40, true);
      const elevated = [{...DATA[0], path: DATA[0].path.map(([x, y]) => [x, y, 40])}];
      const reference = await renderFrame({data: elevated, getWidth: 4}, false);
      const fitted = await renderFrame(
        {extensions: [new TerrainExtension()], terrainDrawMode: 'drape'},
        false,
        0,
        terrain
      );
      expect(totalBrightness(reference)).toBeGreaterThan(1000);
      expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
      const [x, y] = deck!.getViewports()[0].project([-50, 0, 40]);
      const picked = await deck!.pickObjectAsync({x, y, radius: 3});
      expect(picked?.layer?.id).toBe('path-drape');
      expect(picked?.index).toBe(0);
      await renderFrame(
        {data: [DATA[0], DATA[0]], extensions: [new TerrainExtension()], terrainDrawMode: 'drape'},
        false,
        0,
        terrain
      );
      const first = await deck!.pickObjectAsync({x, y, radius: 3});
      const layer = first!.layer!;
      // Exercise the same disabled-index transition used by repeated picking.
      // @ts-expect-error Inspect the disabled-ID state consumed by shader uniforms.
      layer.internalState.disabledPickingIndices.push(first!.index);
      const second = await deck!.pickObjectAsync({x, y, radius: 3});
      expect([first!.index, second!.index].sort()).toEqual([0, 1]);
      // @ts-expect-error Restore the disabled-ID state after the query.
      layer.internalState.disabledPickingIndices.length = 0;
    });

  if (backend === 'webgpu')
    it('composites translucent covers over transparent terrain', async () => {
      const terrain = createTerrain(() => 40, true).clone({getColor: [255, 0, 0, 0]});
      const elevated = [{...DATA[0], path: DATA[0].path.map(([x, y]) => [x, y, 40])}];
      const reference = await renderFrame(
        {data: elevated, getWidth: 4, getColor: [255, 255, 255, 128]},
        false
      );
      const fitted = await renderFrame(
        {
          extensions: [new TerrainExtension()],
          terrainDrawMode: 'drape',
          getColor: [255, 255, 255, 128]
        },
        false,
        0,
        terrain
      );
      expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
    });

  if (backend === 'webgpu')
    it('applies terrain opacity to the draped cover', async () => {
      const terrain = createTerrain(() => 40, true);
      const props = {
        extensions: [new TerrainExtension()],
        terrainDrawMode: 'drape' as const
      };
      const opaque = await renderFrame(props, false, 0, terrain);
      const faded = await renderFrame(props, false, 0, terrain.clone({opacity: 0.5}));
      const brightness = totalBrightness(opaque);
      expect(brightness).toBeGreaterThan(1000);
      expect(totalBrightness(faded) / brightness).toBeCloseTo(Math.pow(0.5, 1 / 2.2), 2);
    });

  it('encodes terrain picking only when the terrain is pickable', async () => {
    const terrain = createTerrain(() => 25, true);
    const props = {extensions: [new TerrainExtension()], terrainDrawMode: 'offset' as const};
    await renderFrame(props, false, 0, terrain);
    const errors = vi.spyOn(log, 'error');
    try {
      // Away from the fitted path, the visible mesh must not decode as layer 255.
      expect(await deck!.pickObjectAsync({x: SIZE / 2, y: SIZE / 4})).toBeNull();
      expect(errors).not.toHaveBeenCalled();
      await renderFrame(props, false, 0, terrain.clone({pickable: true}));
      const picked = await deck!.pickObjectAsync({x: SIZE / 2, y: SIZE / 4});
      expect(picked?.layer?.id).toBe(terrain.id);
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
    }
  });

  it('fits paths to translated terrain and updates its elevation', async () => {
    const terrain = createTerrain(() => 0);
    for (const elevation of backend === 'webgpu' ? [70, -40] : [70, 40]) {
      const reference = await renderFrame(
        {data: [{path: DATA[0].path.map(([x, y]) => [x, y, elevation])}]},
        35
      );
      const fitted = await renderFrame(
        {extensions: [new TerrainExtension()], terrainDrawMode: 'offset'},
        35,
        0,
        terrain.clone({getPosition: [0, 0, elevation]})
      );
      expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
    }
  });

  it('clamps offset vertices outside the height map only within terrain bounds', async () => {
    // Terrain spans [-600, 600] in X while the padded viewport height map spans [-256, 256].
    // With scale 4, world elevation is z(x) = 80 + (x / 4) * 0.5 = 80 + 0.125 * x,
    // so the height map edges sit at 48 (x = -256) and 112 (x = 256).
    const terrain = createTerrain(x => 80 + x * 0.5).clone({getScale: [4, 4, 1]});
    const insideTerrain = [
      [-320, 0],
      [320, 0]
    ];
    const edgeReference = await renderFrame(
      {
        data: [
          {
            path: [
              [-320, 0, 48],
              [320, 0, 112]
            ]
          }
        ]
      },
      35
    );
    const flatReference = await renderFrame(
      {data: [{path: insideTerrain.map(([x, y]) => [x, y, 80])}]},
      35
    );
    const fittedInside = await renderFrame(
      {
        data: [{path: insideTerrain}],
        extensions: [new TerrainExtension()],
        terrainDrawMode: 'offset'
      },
      35,
      0,
      terrain
    );
    expect(pixelDifference(edgeReference, fittedInside)).toBeLessThan(0.08);
    expect(pixelDifference(flatReference, fittedInside)).toBeGreaterThan(0.5);

    // Vertices outside the terrain layers' bounds stay at elevation 0.
    const outsideTerrain = [
      [-700, 0],
      [700, 0]
    ];
    const zeroReference = await renderFrame(
      {data: [{path: outsideTerrain.map(([x, y]) => [x, y, 0])}]},
      35
    );
    const fittedOutside = await renderFrame(
      {
        data: [{path: outsideTerrain}],
        extensions: [new TerrainExtension()],
        terrainDrawMode: 'offset'
      },
      35,
      0,
      // Rendering the zero reference finalized the previous terrain layer.
      terrain.clone({})
    );
    expect(pixelDifference(zeroReference, fittedOutside)).toBeLessThan(0.08);
  });

  it('clears off-map offsets when the last terrain source is removed', async () => {
    const path = [
      [-320, 0],
      [320, 0]
    ];
    const zero = await renderFrame({data: [{path}]}, 35);
    const elevated = await renderFrame({data: [{path: path.map(([x, y]) => [x, y, 60])}]}, 35);
    const terrain = createTerrain(() => 60).clone({getScale: [4, 4, 1]});
    const props = {
      data: [{path}],
      extensions: [new TerrainExtension()],
      terrainDrawMode: 'offset' as const
    };
    const before = await renderFrame(props, 35, 0, terrain);
    const after = await renderFrame(props, 35);
    expect(pixelDifference(elevated, before)).toBeLessThan(0.08);
    expect(pixelDifference(zero, after)).toBeLessThan(0.08);
  });

  it('does not extend the height map edge into a gap between terrain tiles', async () => {
    // The map ends at x=256. The first tile ends at 300 and the second starts at 400.
    const tiles = [
      createTerrain(() => 60).clone({getScale: [2, 2, 1]}),
      createTerrain(() => 60).clone({id: 'east', getPosition: [550, 0, 0]})
    ];
    const reference = await renderFrame(
      {
        data: [
          {
            path: [
              [-280, 0, 60],
              [350, 0, 0]
            ]
          }
        ]
      },
      35
    );
    const fitted = await renderFrame(
      {
        data: [
          {
            path: [
              [-280, 0],
              [350, 0]
            ]
          }
        ],
        extensions: [new TerrainExtension()],
        terrainDrawMode: 'offset'
      },
      35,
      0,
      tiles
    );
    expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
  });

  it('keeps offset anchors outside a small terrain at elevation 0', async () => {
    // Small terrain spans [-60, 60], so it fits inside the padded viewport and its edge is at z = 60.
    const terrain = createTerrain(() => 60).clone({getScale: [0.4, 0.4, 1]});
    const points = [
      [-100, 0],
      [0, 0],
      [100, 0]
    ];
    const scatter = new ScatterplotLayer({
      id: 'points-small-terrain',
      data: [
        [-100, 0, 0],
        [0, 0, 60],
        [100, 0, 0]
      ],
      coordinateSystem: 'cartesian',
      getPosition: d => d,
      radiusUnits: 'pixels',
      getRadius: 10,
      getFillColor: [255, 255, 255],
      billboard: true
    });
    const reference = await renderFrame({}, 35, 0, undefined, 0, scatter);
    const allLifted = await renderFrame(
      {},
      35,
      0,
      undefined,
      0,
      scatter.clone({id: 'points-all-lifted', data: points.map(([x, y]) => [x, y, 60])})
    );
    const fitted = await renderFrame(
      {},
      35,
      0,
      terrain,
      0,
      scatter.clone({
        id: 'points-small-terrain-offset',
        data: points,
        extensions: [new TerrainExtension()],
        terrainDrawMode: 'offset'
      })
    );
    expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
    expect(pixelDifference(allLifted, fitted)).toBeGreaterThan(0.5);
  });

  it('preserves billboard path width and joins while fitting terrain', async () => {
    const props = {
      billboard: true,
      getWidth: 20,
      data: [
        {
          path: [
            [-90, -30, 0],
            [0, 35, 0],
            [90, -30, 0]
          ]
        }
      ]
    };
    const reference = await renderFrame(
      {...props, modelMatrix: new Matrix4().translate([0, 0, 40])},
      35
    );
    const fitted = await renderFrame(
      {...props, extensions: [new TerrainExtension()], terrainDrawMode: 'offset'},
      35,
      0,
      createTerrain(() => 40)
    );
    expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
  });

  it.each([
    ['sizeScale', {sizeScale: 2}],
    ['instance scale', {getScale: [1, 1, 2]}],
    ['instance translation', {getTranslation: [0, 0, 40]}],
    ['instance rotation', {getOrientation: [180, 0, 0], getTranslation: [0, 0, 120]}]
  ])('fits paths to terrain with %s', async (_name, terrainProps) => {
    const reference = await renderFrame(
      {data: [{...DATA[0], path: DATA[0].path.map(([x, y]) => [x, y, 80])}]},
      35
    );
    const terrain = createTerrain(() => 40).clone(terrainProps);
    const fitted = await renderFrame(
      {extensions: [new TerrainExtension()], terrainDrawMode: 'offset'},
      35,
      0,
      terrain
    );
    expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
  });

  it('selects the upper surface regardless of draw order or depth bias and updates meshes', async () => {
    const extensions = [new TerrainExtension()];
    const props = {extensions, terrainDrawMode: 'offset' as const};
    const lower = createTerrain(() => 15).clone({
      id: 'lower',
      parameters: {cullMode: 'none', depthBias: -16777216}
    });
    const upper = createTerrain(() => 55).clone({
      id: 'upper',
      parameters: {cullMode: 'none', depthBias: 16777216}
    });
    const elevatedData = [{...DATA[0], path: DATA[0].path.map(([x, y]) => [x, y, 55])}];
    const reference = await renderFrame({data: elevatedData}, 35);
    for (const terrain of [
      [lower, upper],
      [upper, lower]
    ]) {
      const fitted = await renderFrame(props, 35, 0, terrain);
      expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
    }
    const changed = createTerrain(() => 35).clone({id: 'upper'});
    const updated = await renderFrame(props, 35, 0, [lower, changed]);
    expect(pixelDifference(reference, updated)).toBeGreaterThan(0.5);
    const newReference = await renderFrame(
      {data: [{...DATA[0], path: DATA[0].path.map(([x, y]) => [x, y, 35])}]},
      35
    );
    expect(pixelDifference(newReference, updated)).toBeLessThan(0.08);
  });

  it.each(['arc', 'line', 'column', 'point', 'polygon', 'bitmap', 'icon', 'text', 'scenegraph'])(
    'renders the %s layer with terrain offset',
    async kind => {
      const image = document.createElement('canvas');
      image.width = image.height = 16;
      const context = image.getContext('2d')!;
      context.fillStyle = 'white';
      context.fillRect(0, 0, 16, 16);
      const props = {
        id: kind,
        data: [{}],
        coordinateSystem: 'cartesian',
        extensions: [new TerrainExtension()],
        terrainDrawMode: 'offset' as const,
        getPosition: [0, 0, 0] as [number, number, number],
        getColor: [255, 255, 255] as [number, number, number]
      };
      const line = {
        getSourcePosition: [-60, 0, 0],
        getTargetPosition: [60, 0, 0],
        getWidth: 8,
        getSourceColor: [255, 255, 255],
        getTargetColor: [255, 255, 255]
      };
      const layers = {
        arc: () => new ArcLayer({...props, ...line, getHeight: 0.1}),
        line: () => new LineLayer({...props, ...line}),
        column: () =>
          new ColumnLayer({...props, radius: 20, getElevation: 20, getFillColor: [255, 255, 255]}),
        point: () => new PointCloudLayer({...props, pointSize: 12}),
        polygon: () =>
          new SolidPolygonLayer({
            ...props,
            getPolygon: () => [
              [-30, -20],
              [30, -20],
              [30, 20],
              [-30, 20]
            ],
            getFillColor: [255, 255, 255]
          }),
        bitmap: () => new BitmapLayer({...props, image, bounds: [-30, -20, 30, 20]}),
        icon: () =>
          new IconLayer({
            ...props,
            iconAtlas: image,
            iconMapping: {square: {x: 0, y: 0, width: 16, height: 16}},
            getIcon: () => 'square',
            getSize: 24
          }),
        scenegraph: () =>
          new ScenegraphLayer({...props, scenegraph: '/test/data/BoxAnimated.glb', sizeScale: 20}),
        text: () =>
          new TextLayer({
            ...props,
            getText: () => 'Terrain',
            getSize: 24,
            background: true,
            getBackgroundColor: [255, 255, 255]
          })
      };
      const layer = layers[kind]();
      const reference = await renderFrame(
        {},
        35,
        0,
        undefined,
        0,
        layer.clone({
          id: `${kind}-reference`,
          extensions: [],
          modelMatrix: new Matrix4().translate([0, 0, 40])
        })
      );
      const pixels = await renderFrame(
        {},
        35,
        0,
        createTerrain(() => 40),
        0,
        layer
      );
      expect(pixelDifference(reference, pixels)).toBeLessThan(0.08);
    }
  );

  it.each(['icon', 'path'])('matches elevated billboard %s geometry in perspective', async kind => {
    const image = document.createElement('canvas');
    image.width = image.height = 16;
    const context = image.getContext('2d')!;
    context.fillStyle = 'white';
    context.fillRect(0, 0, 16, 16);
    const props = {
      id: 'perspective-billboard',
      coordinateSystem: 'cartesian' as const,
      billboard: true,
      getColor: [255, 255, 255] as [number, number, number]
    };
    const layer =
      kind === 'icon'
        ? new IconLayer({
            ...props,
            data: [{}],
            getPosition: [0, 0, 0],
            iconAtlas: image,
            iconMapping: {square: {x: 0, y: 0, width: 16, height: 16}},
            getIcon: () => 'square',
            getSize: 40,
            getPixelOffset: [12, 3]
          })
        : new PathLayer({
            ...props,
            data: DATA,
            getPath: d => d.path,
            getWidth: 8,
            widthUnits: 'pixels'
          });
    const reference = await renderFrame(
      {},
      35,
      0,
      undefined,
      0,
      layer.clone({id: 'perspective-reference', modelMatrix: new Matrix4().translate([0, 0, 80])}),
      false
    );
    const fitted = await renderFrame(
      {},
      35,
      0,
      createTerrain(() => 80),
      0,
      layer.clone({extensions: [new TerrainExtension()], terrainDrawMode: 'offset'}),
      false
    );
    expect(totalBrightness(reference)).toBeGreaterThan(1000);
    expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
  });

  if (backend === 'webgpu') {
    it('preserves camera-clipped billboard paths on zero-height terrain', async () => {
      const viewport = new OrbitViewport({width: SIZE, height: SIZE, rotationX: 35});
      const [x, y, z] = viewport.cameraPosition;
      const layer = new PathLayer({
        id: 'camera-clipped-path',
        coordinateSystem: 'cartesian',
        data: [
          {
            path: [
              [0, 0, 0],
              [x * 1.5 + 30, y * 1.5, z * 1.5]
            ]
          }
        ],
        getPath: d => d.path,
        billboard: true,
        widthUnits: 'pixels',
        getWidth: 12,
        getColor: [255, 255, 255]
      });
      const reference = await renderFrame(
        {},
        35,
        0,
        undefined,
        0,
        layer.clone({id: 'camera-clipped-reference'}),
        false
      );
      const fitted = await renderFrame(
        {},
        35,
        0,
        createTerrain(() => 0),
        0,
        layer.clone({extensions: [new TerrainExtension()], terrainDrawMode: 'offset'}),
        false
      );
      expect(totalBrightness(reference)).toBeGreaterThan(1000);
      expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
    });

    it.each([false, true])('clips billboard strokes with terrain first=%s', async terrainFirst => {
      const clip = new ClipExtension();
      const terrain = new TerrainExtension();
      const layer = new PathLayer({
        id: 'clipped-billboard',
        data: DATA,
        coordinateSystem: 'cartesian',
        billboard: true,
        widthUnits: 'pixels',
        getWidth: 60,
        getColor: [255, 255, 255],
        getPath: d => d.path,
        clipByInstance: false,
        clipBounds: [-200, 10, 200, 200]
      });
      const elevated = layer.clone({
        id: 'clipped-reference',
        modelMatrix: new Matrix4().translate([0, 0, 80])
      });
      const full = await renderFrame({}, 35, 0, undefined, 0, elevated, false);
      const reference = await renderFrame(
        {},
        35,
        0,
        undefined,
        0,
        elevated.clone({id: 'clipped-reference-with-clip', extensions: [clip]}),
        false
      );
      expect(totalBrightness(reference)).toBeGreaterThan(1000);
      expect(totalBrightness(reference) / totalBrightness(full)).toBeLessThan(0.8);
      const fitted = await renderFrame(
        {},
        35,
        0,
        createTerrain(() => 80),
        0,
        layer.clone({
          extensions: terrainFirst ? [terrain, clip] : [clip, terrain],
          terrainDrawMode: 'offset'
        }),
        false
      );
      expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
    });
  }

  it('samples the correct texture row and lifts billboard anchors without collapsing their radius', async () => {
    const height = (x: number, y: number) => 50 + x * 0.1 + y * 0.3;
    const points = [
      [-60, 50],
      [70, -50]
    ];
    const scatter = new ScatterplotLayer({
      id: 'points-xyz',
      data: points.map(([x, y]) => [x, y, height(x, y)]),
      coordinateSystem: 'cartesian',
      getPosition: d => d,
      radiusUnits: 'pixels',
      getRadius: 8,
      getFillColor: [255, 255, 255],
      billboard: true
    });
    const reference = await renderFrame({}, 35, 0, undefined, 0, scatter);
    const fitted = await renderFrame(
      {},
      35,
      0,
      createTerrain(height),
      0,
      scatter.clone({
        id: 'points-offset',
        data: points,
        extensions: [new TerrainExtension()],
        terrainDrawMode: 'offset'
      })
    );
    expect(pixelDifference(reference, fitted)).toBeLessThan(0.08);
  });
});

function pixelDifference(reference: Uint8Array, actual: Uint8Array) {
  expect(totalBrightness(reference)).toBeGreaterThan(1000);
  let difference = 0;
  for (let i = 0; i < actual.length; i++) {
    if (i % 4 !== 3) difference += Math.abs(actual[i] - reference[i]);
  }
  return difference / totalBrightness(reference);
}
