// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Renders a mirror-like sphere lit only by a prefiltered environment, and measures the pixels.
// The environment is red on one side and blue on the other side, so its rotation changes the
// color of the reflections. The checks use ratios, not golden images.
import {test, expect} from 'vitest';
import {Deck, OrbitView} from '@deck.gl/core';
import {ScenegraphLayer, type ScenegraphLayerProps} from '@deck.gl/mesh-layers';
import {device as webglDevice} from '@deck.gl/test-utils/vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Buffer, Texture, type Device, type Framebuffer} from '@luma.gl/core';
import {createPrefilteredEnvironment} from '@luma.gl/engine/lighting';
import {parse} from '@loaders.gl/core';
import {GLTFLoader} from '@loaders.gl/scene/gltf';

/** Width and height of the square render target, in pixels. */
const SIZE = 64;

/** A glTF document with one UV sphere of radius 1 and a smooth, fully metallic material. */
function createSphereGLTF(): ArrayBuffer {
  const rings = 24;
  const segments = 48;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const theta = (ring / rings) * Math.PI;
    for (let segment = 0; segment <= segments; segment++) {
      const phi = (segment / segments) * 2 * Math.PI;
      positions.push(
        Math.sin(theta) * Math.cos(phi),
        Math.cos(theta),
        Math.sin(theta) * Math.sin(phi)
      );
    }
  }
  for (let ring = 0; ring < rings; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const a = ring * (segments + 1) + segment;
      const b = a + segments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const positionBytes = new Float32Array(positions);
  const indexBytes = new Uint16Array(indices);
  const binary = new Uint8Array(positionBytes.byteLength * 2 + indexBytes.byteLength);
  binary.set(new Uint8Array(positionBytes.buffer), 0);
  // The normals of a unit sphere are its positions.
  binary.set(new Uint8Array(positionBytes.buffer), positionBytes.byteLength);
  binary.set(new Uint8Array(indexBytes.buffer), positionBytes.byteLength * 2);
  const base64 = btoa(String.fromCharCode(...binary));

  const vertexCount = positions.length / 3;
  const gltf = {
    asset: {version: '2.0'},
    scene: 0,
    scenes: [{nodes: [0]}],
    nodes: [{mesh: 0}],
    meshes: [{primitives: [{attributes: {POSITION: 0, NORMAL: 1}, indices: 2, material: 0}]}],
    materials: [
      {
        pbrMetallicRoughness: {
          baseColorFactor: [1, 1, 1, 1],
          metallicFactor: 1,
          roughnessFactor: 0.2
        }
      }
    ],
    buffers: [
      {byteLength: binary.byteLength, uri: `data:application/octet-stream;base64,${base64}`}
    ],
    bufferViews: [
      {buffer: 0, byteOffset: 0, byteLength: positionBytes.byteLength, target: 34962},
      {
        buffer: 0,
        byteOffset: positionBytes.byteLength,
        byteLength: positionBytes.byteLength,
        target: 34962
      },
      {
        buffer: 0,
        byteOffset: positionBytes.byteLength * 2,
        byteLength: indexBytes.byteLength,
        target: 34963
      }
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: vertexCount,
        type: 'VEC3',
        min: [-1, -1, -1],
        max: [1, 1, 1]
      },
      {bufferView: 1, componentType: 5126, count: vertexCount, type: 'VEC3'},
      {bufferView: 2, componentType: 5123, count: indices.length, type: 'SCALAR'}
    ]
  };
  return new TextEncoder().encode(JSON.stringify(gltf)).buffer as ArrayBuffer;
}

/** An environment that is red on one half of the horizon and blue on the other, prefiltered by luma.gl. */
function createEnvironment(device: Device) {
  const width = 32;
  const height = 16;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // A quarter turn from the seam, so the split is across the view direction.
      const red = x >= width / 4 && x < (3 * width) / 4;
      data.set(red ? [255, 40, 40, 255] : [40, 40, 255, 255], i);
    }
  }
  const source = device.createTexture({width, height, format: 'rgba8unorm', data});
  const environment = createPrefilteredEnvironment(device, {
    source,
    sourceEncoding: 'srgb',
    format: 'rgba8unorm',
    size: 32,
    irradianceSize: 8,
    brdfLUTSize: 32,
    sampleCount: 32
  });
  source.destroy();
  return environment;
}

/** Luma, tint and coverage measurements for the rendered sphere. */
type Measure = {luma: number; pixels: number; tint: number; tints: Float32Array};

/**
 * Measures the pixels that the sphere covers: their mean luma, and the tint of each pixel (red
 * minus blue). `tint` is the mean size of the tints.
 */
function measure(rgba: Uint8Array): Measure {
  const tints = new Float32Array(rgba.length / 4).fill(NaN);
  let luma = 0;
  let tint = 0;
  let pixels = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;
    pixels++;
    luma += 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
    tints[i / 4] = rgba[i] - rgba[i + 2];
    tint += Math.abs(tints[i / 4]);
  }
  return {luma: luma / pixels, pixels, tint: tint / pixels, tints};
}

/** Mean change of the per-pixel tint between two images of the sphere. */
function getTintChange(a: Measure, b: Measure): number {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < a.tints.length; i++) {
    if (Number.isNaN(a.tints[i]) || Number.isNaN(b.tints[i])) continue;
    sum += Math.abs(a.tints[i] - b.tints[i]);
    count++;
  }
  return sum / count;
}

/** Reads the color texture as tightly packed RGBA rows. */
async function readPixels(device: Device, texture: Texture): Promise<Uint8Array> {
  const {bytesPerRow, byteLength} = texture.computeMemoryLayout();
  const buffer = device.createBuffer({byteLength, usage: Buffer.COPY_DST | Buffer.MAP_READ});
  try {
    texture.readBuffer({}, buffer);
    const bytes = await buffer.readAsync();
    // Remove the row padding that a backend can add.
    const rgba = new Uint8Array(SIZE * SIZE * 4);
    for (let row = 0; row < SIZE; row++) {
      rgba.set(bytes.subarray(row * bytesPerRow, row * bytesPerRow + SIZE * 4), row * SIZE * 4);
    }
    return rgba;
  } finally {
    buffer.destroy();
  }
}

/** Renders the sphere with an environment prop into a framebuffer and measures its pixels. */
async function render(
  device: Device,
  scenegraph: unknown,
  environment: ScenegraphLayerProps['_imageBasedLightingEnvironment']
): Promise<Measure> {
  // The color texture needs COPY_SRC for the read on WebGPU.
  const texture = device.createTexture({
    format: 'rgba8unorm',
    width: SIZE,
    height: SIZE,
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer: Framebuffer = device.createFramebuffer({
    width: SIZE,
    height: SIZE,
    colorAttachments: [texture],
    depthStencilAttachment: 'depth24plus'
  });
  let onFrame: (() => void) | null = null;
  const nextFrame = () =>
    new Promise<void>(resolve => {
      onFrame = resolve;
      deck.redraw('measure the sphere');
    });
  const deck = new Deck({
    device,
    width: SIZE,
    height: SIZE,
    useDevicePixels: false,
    _framebuffer: framebuffer,
    views: new OrbitView({id: 'orbit', orbitAxis: 'Y'}),
    viewState: {target: [0, 0, 0], zoom: 4.6, rotationOrbit: 0, rotationX: 0},
    layers: [
      new ScenegraphLayer({
        id: 'sphere',
        data: [{position: [0, 0, 0]}],
        coordinateSystem: 'cartesian',
        scenegraph: scenegraph as any,
        getPosition: d => d.position,
        sizeScale: 1,
        _lighting: 'pbr',
        _imageBasedLightingEnvironment: environment
      })
    ],
    onError: error => {
      throw error;
    },
    onAfterRender: () => {
      const resolve = onFrame;
      onFrame = null;
      resolve?.();
    }
  });
  try {
    // Shaders and textures can become ready some frames after the layer has its models. Read
    // the image until two reads in a row give the same result.
    let previous: Measure | null = null;
    for (let attempt = 0; attempt < 50; attempt++) {
      await nextFrame();
      await new Promise(resolve => setTimeout(resolve, 20));
      const layer = (deck as any).layerManager?.getLayers()[0];
      if (!layer?.isLoaded || !layer.state.models?.length) {
        continue;
      }
      const current = measure(await readPixels(device, texture));
      if (
        previous &&
        current.pixels > 0 &&
        current.pixels === previous.pixels &&
        current.luma === previous.luma
      ) {
        return current;
      }
      previous = current;
    }
    throw new Error(`the sphere did not render: ${JSON.stringify(previous)}`);
  } finally {
    deck.finalize();
    framebuffer.destroy();
    texture.destroy();
  }
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`ScenegraphLayer#prefiltered environment renders on ${backend}`, async ({skip}) => {
    const device = backend === 'webgl' ? webglDevice : await getWebGPUTestDevice();
    if (!device) {
      skip();
      return;
    }
    const scenegraph = await parse(createSphereGLTF(), GLTFLoader);
    const environment = createEnvironment(device);
    const {textures} = environment;
    try {
      // Before #11118: the linear-light textures in `{texture}` objects, with a cast.
      const legacy = await render(device, scenegraph, {
        brdfLutTexture: {texture: textures.brdfLUTTexture},
        diffuseEnvSampler: {texture: textures.diffuseTexture},
        specularEnvSampler: {texture: textures.specularTexture}
      } as any);
      const direct = await render(device, scenegraph, {...textures});
      const dimmer = await render(device, scenegraph, {...textures, intensity: 0.5});
      const brighter = await render(device, scenegraph, {...textures, intensity: 2});
      const rotated = await render(device, scenegraph, {...textures, rotation: Math.PI});
      const tintChange = getTintChange(direct, rotated);
      const report = JSON.stringify(
        {legacy, direct, dimmer, brighter, rotated, tintChange},
        (key, value) => (key === 'tints' ? undefined : value)
      );

      expect(direct.pixels, report).toBeGreaterThan(SIZE * SIZE * 0.3);
      expect(legacy.pixels, report).toBe(direct.pixels);
      // The environment is decoded as linear light with its real mip count: brighter reflections
      // than the earlier work-around.
      expect(direct.luma / legacy.luma, report).toBeGreaterThan(1.2);
      // Intensity scales the light.
      expect(direct.luma / dimmer.luma, report).toBeGreaterThan(1.1);
      expect(brighter.luma / direct.luma, report).toBeGreaterThan(1.08);
      // The reflections show the red and the blue side of the environment.
      expect(direct.tint, report).toBeGreaterThan(80);
      // A half turn swaps the sides: each pixel changes its tint, but not the total light.
      expect(tintChange, report).toBeGreaterThan(direct.tint);
      expect(Math.abs(rotated.luma - direct.luma), report).toBeLessThan(3);
    } finally {
      environment.destroy();
    }
  });
}
