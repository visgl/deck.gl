// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// This spec uses a shared Deck instance across tests to keep the animation loop running.
// This is required for animation tests where deck.animationLoop.timeline.setTime()
// needs to trigger re-renders between frames.

import {describe} from 'vitest';
import {runPersistentRenderTestSuite} from '../render-test-suite';
import type {TestCase} from '../deck-test-utils';

import {AmbientLight, DirectionalLight, GlobeView, LightingEffect, OrbitView} from '@deck.gl/core';
import {SphereGeometry} from '@luma.gl/engine';
import {ScenegraphLayer} from '@deck.gl/mesh-layers';
import {Matrix4} from '@math.gl/core/matrix';
import {registerLoaders} from '@loaders.gl/core';
import {GLTFLoader} from '@loaders.gl/scene/gltf';

// Register the proper loader for scenegraph.gltf
registerLoaders(GLTFLoader);

import {meshSampleData} from 'deck.gl-test/data';

/** Fetches a remote model, retrying because GitHub sometimes answers with a 503. */
async function fetchWithRetry(url: string, options?: RequestInit): Promise<Response> {
  const maxAttempts = 5;
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, options).catch(() => null);
    if (response?.ok) {
      return response;
    }
    if (attempt === maxAttempts) {
      throw new Error(
        `${url} failed ${maxAttempts} times (${response?.status ?? 'network error'})`
      );
    }
    await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** (attempt - 1)));
  }
}

/** Indexed triangles with `POSITION` and `NORMAL` attributes, such as a luma.gl `Geometry`. */
type TriangleMesh = {
  attributes: Record<string, {value?: ArrayLike<number> & ArrayBufferView} | undefined>;
  indices?: {value?: Uint16Array | Uint32Array};
};

/** Returns a loaded glTF, as `GLTFLoader` would, with one node drawing `mesh` with `material`. */
function makeGLTF(mesh: TriangleMesh, material: Record<string, unknown>) {
  const positions = mesh.attributes.POSITION!.value!;
  const normals = mesh.attributes.NORMAL!.value!;
  const indices = mesh.indices!.value!;
  const arrays = [positions, normals, indices];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    min[i % 3] = Math.min(min[i % 3], positions[i]);
    max[i % 3] = Math.max(max[i % 3], positions[i]);
  }
  return {
    json: {
      asset: {version: '2.0'},
      scene: 0,
      scenes: [{nodes: [0]}],
      nodes: [{mesh: 0}],
      meshes: [{primitives: [{attributes: {POSITION: 0, NORMAL: 1}, indices: 2, material: 0}]}],
      materials: [material],
      buffers: arrays.map(({byteLength}) => ({byteLength})),
      bufferViews: arrays.map(({byteLength}, buffer) => ({buffer, byteLength})),
      accessors: [
        {bufferView: 0, componentType: 5126, count: positions.length / 3, type: 'VEC3', min, max},
        {bufferView: 1, componentType: 5126, count: normals.length / 3, type: 'VEC3'},
        {
          bufferView: 2,
          componentType: indices instanceof Uint32Array ? 5125 : 5123,
          count: indices.length,
          type: 'SCALAR'
        }
      ]
    },
    buffers: arrays.map(({buffer, byteOffset, byteLength}) => ({
      arrayBuffer: buffer,
      byteOffset,
      byteLength
    })),
    images: []
  };
}

const testCases = [
  // Golden: Animated boxes at frame 1 with directional PBR lighting.
  {
    name: 'scenegraph-layer-frame-1',
    viewState: {
      latitude: 37.75,
      longitude: -122.45,
      zoom: 16,
      pitch: 30,
      bearing: 0
    },
    onBeforeRender: ({deck, layers}) => {
      deck.animationLoop.timeline.pause();
      deck.animationLoop.timeline.setTime(0);
    },
    layers: [
      new ScenegraphLayer({
        id: 'scenegraph-layer',
        data: meshSampleData,
        scenegraph: '/test/data/BoxAnimated.glb',
        coordinateOrigin: [-122.45, 37.75, 0],
        coordinateSystem: 'lnglat-offsets',
        getPosition: d => [d.position[0] / 1e5, d.position[1] / 1e5, 10],
        getOrientation: d => d.orientation,
        _animations: {
          '*': {speed: 5}
        },
        sizeScale: 30,
        _lighting: 'pbr'
      })
    ],
    goldenImage: './test/render/golden-images/scenegraph-layer-frame-1.png'
  },
  // Golden: Animated boxes at frame 2 with directional PBR lighting.
  {
    name: 'scenegraph-layer-frame-2',
    viewState: {
      latitude: 37.75,
      longitude: -122.45,
      zoom: 16,
      pitch: 30,
      bearing: 0
    },
    onBeforeRender: ({deck, layers}) => {
      deck.animationLoop.timeline.pause();
      deck.animationLoop.timeline.setTime(400);
    },
    layers: [
      new ScenegraphLayer({
        id: 'scenegraph-layer',
        data: meshSampleData,
        scenegraph: '/test/data/BoxAnimated.glb',
        coordinateOrigin: [-122.45, 37.75, 0],
        coordinateSystem: 'lnglat-offsets',
        getPosition: d => [d.position[0] / 1e5, d.position[1] / 1e5, 10],
        getOrientation: d => d.orientation,
        _animations: {
          '*': {speed: 5}
        },
        sizeScale: 30,
        _lighting: 'pbr'
      })
    ],
    goldenImage: './test/render/golden-images/scenegraph-layer-frame-2.png'
  },
  // Golden: Animated boxes at frame 3 with directional PBR lighting.
  {
    name: 'scenegraph-layer-frame-3',
    viewState: {
      latitude: 37.75,
      longitude: -122.45,
      zoom: 16,
      pitch: 30,
      bearing: 0
    },
    onBeforeRender: ({deck, layers}) => {
      deck.animationLoop.timeline.pause();
      deck.animationLoop.timeline.setTime(1000);
    },
    layers: [
      new ScenegraphLayer({
        id: 'scenegraph-layer',
        data: meshSampleData,
        scenegraph: '/test/data/BoxAnimated.glb',
        coordinateOrigin: [-122.45, 37.75, 0],
        coordinateSystem: 'lnglat-offsets',
        getPosition: d => [d.position[0] / 1e5, d.position[1] / 1e5, 10],
        getOrientation: d => d.orientation,
        _animations: {
          '*': {speed: 5}
        },
        sizeScale: 30,
        _lighting: 'pbr'
      })
    ],
    goldenImage: './test/render/golden-images/scenegraph-layer-frame-3.png'
  },
  // A glossy sphere under a light from the upper left, in an orbit view whose target, and so the
  // projection origin, is away from the world origin.
  // Golden: a blue sphere with one highlight on its upper left, toward the light.
  {
    name: 'scenegraph-layer-pbr-offset-origin',
    views: [new OrbitView({orbitAxis: 'Y'})],
    viewState: {target: [100, 0, 0], rotationX: 0, rotationOrbit: 0, zoom: 7.6},
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 0.2}),
        light: new DirectionalLight({direction: [1, -1, -1], intensity: 3})
      })
    ],
    layers: [
      new ScenegraphLayer({
        id: 'scenegraph-layer-pbr-offset-origin',
        data: [{position: [100, 0, 0]}],
        scenegraph: makeGLTF(new SphereGeometry({nlat: 32, nlong: 64}), {
          pbrMetallicRoughness: {
            baseColorFactor: [0.2, 0.4, 0.8, 1],
            metallicFactor: 0,
            roughnessFactor: 0.4
          }
        }),
        coordinateSystem: 'cartesian',
        getPosition: d => d.position,
        _lighting: 'pbr'
      })
    ],
    goldenImage: './test/render/golden-images/scenegraph-layer-pbr-offset-origin.png'
  },
  // Golden: Rotated duck models with flat or directional PBR lighting.
  ...['flat', 'pbr'].map(lighting => ({
    name: `scenegraph-layer-duck-${lighting}`,
    viewState: {
      latitude: 37.75,
      longitude: -122.45,
      zoom: 16,
      pitch: 30,
      bearing: 0
    },
    layers: [
      new ScenegraphLayer({
        id: `scenegraph-layer-${lighting}`,
        data: meshSampleData,
        scenegraph:
          'https://raw.githubusercontent.com/visgl/deck.gl-data/master/formats/gltf/duck/duck.glb',
        loadOptions: {core: {fetch: fetchWithRetry}},
        coordinateOrigin: [-122.45, 37.75, 0],
        coordinateSystem: 'lnglat-offsets',
        getPosition: d => [d.position[0] / 1e5, d.position[1] / 1e5, 10],
        getOrientation: (d, {index}) => [-3 * index, -0.5 * index, 0],
        sizeScale: 50,
        _lighting: lighting
      })
    ],
    goldenImage: `./test/render/golden-images/scenegraph-layer-duck-${lighting}.png`
  })),
  // Two squares of a double-sided material under a light from above. The right one is turned
  // over, so its back face is up.
  // Golden: two grey squares, lit alike.
  {
    name: 'scenegraph-layer-double-sided',
    views: [new OrbitView({orbitAxis: 'Y'})],
    viewState: {target: [0, 0, 0], rotationX: 45, rotationOrbit: 0, zoom: 6.5},
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 0.2}),
        light: new DirectionalLight({direction: [0, -1, 0], intensity: 3})
      })
    ],
    layers: [
      new ScenegraphLayer({
        id: 'scenegraph-layer-double-sided',
        data: [
          {position: [-1.5, 0, 0], orientation: [0, 0, 0]},
          {position: [1.5, 0, 0], orientation: [0, 0, 180]}
        ],
        scenegraph: makeGLTF(
          {
            // A 2 by 2 square in the XZ plane, facing +Y
            attributes: {
              POSITION: {value: new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1])},
              NORMAL: {value: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0])}
            },
            indices: {value: new Uint16Array([0, 1, 2, 0, 2, 3])}
          },
          {
            doubleSided: true,
            pbrMetallicRoughness: {baseColorFactor: [0.8, 0.8, 0.8, 1], metallicFactor: 0}
          }
        ),
        coordinateSystem: 'cartesian',
        getPosition: d => d.position,
        getOrientation: d => d.orientation,
        _lighting: 'pbr'
      })
    ],
    goldenImage: './test/render/golden-images/scenegraph-layer-double-sided.png'
  },
  // A sphere in meter offsets on the globe, seen from straight above and lit straight down along
  // local up at the origin, in globe common space.
  // Golden: a blue sphere whose highlight and lit side are centered, not shifted to one side.
  {
    name: 'scenegraph-layer-globe-meter-offsets-local-up',
    views: [new GlobeView()],
    viewState: {latitude: 37.74, longitude: -122.4, zoom: 11, pitch: 0, bearing: 0},
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 0.2}),
        light: new DirectionalLight({direction: [0.668, -0.424, -0.612], intensity: 3})
      })
    ],
    layers: [
      new ScenegraphLayer({
        id: 'scenegraph-layer-globe-meter-offsets-local-up',
        data: [{position: [0, 0, 3000]}],
        scenegraph: makeGLTF(new SphereGeometry({nlat: 32, nlong: 64}), {
          pbrMetallicRoughness: {
            baseColorFactor: [0.2, 0.4, 0.8, 1],
            metallicFactor: 0,
            roughnessFactor: 0.4
          }
        }),
        sizeScale: 3000,
        coordinateSystem: 'meter-offsets',
        coordinateOrigin: [-122.4, 37.74, 0],
        getPosition: d => d.position,
        _lighting: 'pbr'
      })
    ],
    goldenImage: './test/render/golden-images/scenegraph-layer-globe-meter-offsets-local-up.png'
  }
];

describe.each(['webgl', 'webgpu'] as const)('%s', deviceType => {
  runPersistentRenderTestSuite(testCases as TestCase[], deviceType);
});
