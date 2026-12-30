// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {
  AmbientLight,
  Deck,
  LightingEffect,
  MapView,
  OrbitView,
  PointLight,
  type Layer,
  type View
} from '@deck.gl/core';
import {ScenegraphLayer, SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {device as webglDevice} from '@deck.gl/test-utils/vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Buffer, Texture, type Device} from '@luma.gl/core';
import {Matrix4} from '@math.gl/core/matrix';

/** Width and height of the square render target, in pixels. */
const SIZE = 64;

/** A triangle on z = slope * y, with its perpendicular vertex normals. */
function makeTriangle(slope: number) {
  const normal = [0, -slope, 1].map(component => component / Math.hypot(slope, 1));
  return {
    POSITION: {
      size: 3,
      value: new Float32Array([-8, -8, -8 * slope, 8, -8, -8 * slope, 0, 8, 8 * slope])
    },
    NORMAL: {size: 3, value: new Float32Array([...normal, ...normal, ...normal])}
  };
}

/** Transforms for a slope-1 triangle. None of them moves the anchors on the x axis. */
type TransformCase = {
  /** Describes the transforms in the test name. */
  name: string;
  /** In lnglat, the model matrix moves only the anchor, not the mesh. Default cartesian. */
  coordinateSystem?: 'cartesian' | 'lnglat';
  /** Instance or glTF node scale, applied before `rotationX`. */
  scale: [number, number, number];
  /** Instance or glTF node rotation about the x axis, in degrees. */
  rotationX?: number;
  /** Diagonal of the layer model matrix, applied after the instance or glTF node transform. */
  modelScale?: [number, number, number];
};

/** Each case is compared with a triangle that has the transformed slope and no transforms. */
const TRANSFORM_CASES: TransformCase[] = [
  {name: 'a non-uniform scale', scale: [1, 1, 0.1]},
  {name: 'a reflected, non-uniform scale', scale: [-1, 2, 0.5]},
  {name: 'a zero scale', scale: [1, 1, 0]},
  // The model matrix does not commute with the rotation, so the order of the transforms matters.
  {
    name: 'a rotation and a reflected, non-uniform model matrix',
    scale: [1, 1, 0.5],
    rotationX: -20,
    modelScale: [1, -1, 4]
  },
  {
    name: 'a model matrix that moves only the anchor',
    coordinateSystem: 'lnglat',
    scale: [1, 1, 1],
    modelScale: [1, 1, 10]
  }
];

/** A view of each coordinate system, and two anchors on its x axis about 30 pixels apart. */
const SCENES = {
  cartesian: {
    view: new OrbitView({orbitAxis: 'Y'}),
    viewState: {
      target: [0, 0, 0] as [number, number, number],
      rotationX: 0,
      rotationOrbit: 0,
      zoom: 0
    },
    anchors: [-16, 16]
  },
  lnglat: {
    view: new MapView(),
    viewState: {longitude: 0, latitude: 0, zoom: 17},
    anchors: [-0.00015, 0.00015]
  }
} satisfies Record<string, {view: View; viewState: object; anchors: number[]}>;

/** The slope of the transformed surface, from the image of its direction (0, 1, 1). */
function getTransformedSlope({
  coordinateSystem,
  scale,
  rotationX = 0,
  modelScale = [1, 1, 1]
}: TransformCase) {
  const angle = (rotationX * Math.PI) / 180;
  const [y, z] = [scale[1], scale[2]];
  const rotatedY = y * Math.cos(angle) - z * Math.sin(angle);
  const rotatedZ = y * Math.sin(angle) + z * Math.cos(angle);
  const [, modelY, modelZ] = coordinateSystem === 'lnglat' ? [1, 1, 1] : modelScale;
  return (rotatedZ * modelZ) / (rotatedY * modelY);
}

/** Builds the transformed slope-1 triangle at `x`, or the baked triangle without transforms. */
function makeLayer(
  kind: 'instance' | 'glTF node',
  transform: TransformCase,
  x: number,
  baked: boolean
): Layer {
  const slope = baked ? getTransformedSlope(transform) : 1;
  const {
    scale,
    rotationX = 0,
    modelScale = [1, 1, 1]
  } = baked ? {scale: [1, 1, 1] as TransformCase['scale']} : transform;
  const common = {
    id: `normal-${x}`,
    data: [0],
    coordinateSystem: transform.coordinateSystem ?? 'cartesian',
    getPosition: [x, 0, 0] as [number, number, number],
    modelMatrix: new Matrix4().scale(modelScale)
  };
  const attributes = makeTriangle(slope);
  if (kind === 'instance') {
    return new SimpleMeshLayer({
      ...common,
      mesh: {attributes},
      getScale: scale,
      getOrientation: [0, 0, rotationX],
      getColor: [180, 180, 180],
      material: {ambient: 0, diffuse: 1, specularColor: [0, 0, 0]}
    });
  }
  const halfAngle = (rotationX * Math.PI) / 360;
  const buffers = [attributes.POSITION.value, attributes.NORMAL.value];
  const scenegraph = {
    json: {
      asset: {version: '2.0'},
      scene: 0,
      scenes: [{nodes: [0]}],
      nodes: [{mesh: 0, scale, rotation: [Math.sin(halfAngle), 0, 0, Math.cos(halfAngle)]}],
      meshes: [{primitives: [{attributes: {POSITION: 0, NORMAL: 1}, material: 0}]}],
      materials: [{pbrMetallicRoughness: {metallicFactor: 0, roughnessFactor: 1}}],
      buffers: buffers.map(({byteLength}) => ({byteLength})),
      bufferViews: buffers.map(({byteLength}, buffer) => ({buffer, byteLength})),
      accessors: [
        {
          bufferView: 0,
          componentType: 5126,
          count: 3,
          type: 'VEC3',
          min: [-8, -8, -8 * Math.abs(slope)],
          max: [8, 8, 8 * Math.abs(slope)]
        },
        {bufferView: 1, componentType: 5126, count: 3, type: 'VEC3'}
      ]
    },
    buffers: buffers.map(({buffer, byteLength}) => ({
      arrayBuffer: buffer,
      byteOffset: 0,
      byteLength
    })),
    images: []
  };
  // glTF materials cull back faces, and only a mirrored glTF node reverses the front face.
  // Draw both faces so that the reflected model matrix compares normals, not winding.
  return new ScenegraphLayer({
    ...common,
    scenegraph,
    _lighting: 'pbr',
    parameters: {cullMode: 'none'}
  });
}

/** Renders the layers under a point light and reads the red channel at each x-axis anchor. */
async function renderRed(
  device: Device,
  layers: Layer[],
  {view, viewState, anchors}: (typeof SCENES)[keyof typeof SCENES]
): Promise<number[]> {
  // The color texture needs COPY_SRC for the read on WebGPU.
  const texture = device.createTexture({
    format: 'rgba8unorm',
    width: SIZE,
    height: SIZE,
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({
    width: SIZE,
    height: SIZE,
    colorAttachments: [texture],
    depthStencilAttachment: 'depth24plus'
  });
  const {bytesPerRow, byteLength} = texture.computeMemoryLayout();
  const readback = device.createBuffer({byteLength, usage: Buffer.COPY_DST | Buffer.MAP_READ});
  let onFrame: (() => void) | null = null;
  const deck = new Deck({
    device,
    width: SIZE,
    height: SIZE,
    useDevicePixels: false,
    _framebuffer: framebuffer,
    views: view,
    viewState,
    layers,
    effects: [
      new LightingEffect({
        ambient: new AmbientLight({intensity: 0}),
        point: new PointLight({position: [0, 0, 1000], intensity: 1})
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
    // Pipelines can become ready some frames after the layers have their models. Read until
    // two frames in a row give the same values, with at least one triangle lit.
    let previous: number[] | null = null;
    for (let attempt = 0; attempt < 50; attempt++) {
      await new Promise<void>(resolve => {
        onFrame = resolve;
        deck.redraw('read the triangles');
      });
      // Gives luma.gl's resize observer a chance to report the canvas size.
      await new Promise(resolve => setTimeout(resolve, 20));
      const viewport = deck.getViewports()[0];
      if (viewport?.width !== SIZE || !layers.every(layer => layer.getModels().length)) {
        continue;
      }
      texture.readBuffer({}, readback);
      const bytes = await readback.readAsync();
      // Both anchors are read on the same row, so the row order of the readback does not matter.
      const current = anchors.map(x => {
        const [px, py] = viewport.project([x, 0, 0]);
        return bytes[Math.floor(py) * bytesPerRow + Math.floor(px) * 4];
      });
      if (
        previous &&
        current.some(value => value > 0) &&
        current.every((value, index) => value === previous![index])
      ) {
        return current;
      }
      previous = current;
    }
    throw new Error(`the triangles did not render: ${JSON.stringify(previous)}`);
  } finally {
    deck.finalize();
    readback.destroy();
    framebuffer.destroy();
    texture.destroy();
  }
}

for (const backend of ['webgl', 'webgpu'] as const) {
  for (const kind of ['instance', 'glTF node'] as const) {
    for (const transform of TRANSFORM_CASES) {
      test(`mesh lighting matches baked geometry after ${transform.name} of the ${kind} on ${backend}`, async ({
        skip
      }) => {
        const device = backend === 'webgl' ? webglDevice : await getWebGPUTestDevice();
        if (!device || device.type !== backend) {
          skip();
          return;
        }
        const scene = SCENES[transform.coordinateSystem ?? 'cartesian'];
        const transformed = makeLayer(kind, transform, scene.anchors[0], false);
        const baked = makeLayer(kind, transform, scene.anchors[1], true);
        const [actualRed, bakedRed] = await renderRed(device, [transformed, baked], scene);
        expect(bakedRed, 'the reference surface is lit').toBeGreaterThan(50);
        expect(Math.abs(actualRed - bakedRed)).toBeLessThanOrEqual(1);
      }, 30000);
    }
  }
}
