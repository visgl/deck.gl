// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe} from 'vitest';
import {runRenderTestSuite} from '../render-test-suite';
import type {TestCase} from '../deck-test-utils';

import {
  OrbitView,
  OrthographicView,
  GlobeView,
  LightingEffect,
  AmbientLight,
  DirectionalLight,
  PointLight
} from '@deck.gl/core';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {Matrix4} from '@math.gl/core/matrix';
import {CubeGeometry, SphereGeometry} from '@luma.gl/engine';
const cube = new CubeGeometry();

const sphere = new SphereGeometry({
  nlat: 20,
  nlong: 20
});
const sphereNoNormal = {
  indices: sphere.indices,
  attributes: {
    positions: sphere.attributes.POSITION,
    texCoords: sphere.attributes.TEXCOORD_0
  }
};

const groundPlane = {
  attributes: {
    positions: {
      size: 3,
      value: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0])
    },
    normals: {
      size: 3,
      value: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])
    }
  }
};

const lightingEffect = new LightingEffect({
  ambient: new AmbientLight({color: [255, 255, 255], intensity: 1.0}),
  dir: new PointLight({color: [255, 255, 255], position: [200, 200, 200], intensity: 2.0})
});

import {meshSampleData} from 'deck.gl-test/data';

const testCases = [
  {
    name: 'simple-mesh-layer-lnglat',
    viewState: {
      latitude: 37.75,
      longitude: -122.45,
      zoom: 14,
      pitch: 0,
      bearing: 0
    },
    layers: [
      new SimpleMeshLayer({
        id: 'simple-mesh-layer-lnglat',
        data: meshSampleData,
        mesh: cube,
        sizeScale: 30,
        modelMatrix: new Matrix4().translate([0, 0, 1000]),
        coordinateOrigin: [-122.45, 37.75, 0],
        coordinateSystem: 'lnglat-offsets',
        getPosition: d => [d.position[0] / 1e5, d.position[1] / 1e5, 10],
        getColor: d => d.color,
        getOrientation: d => d.orientation
      })
    ],
    goldenImage: './test/render/golden-images/simple-mesh-layer-lnglat.png'
  },
  {
    name: 'simple-mesh-layer-cartesian',
    viewState: {
      target: [0, 0, 0],
      rotationX: 0,
      rotationOrbit: 0,
      fov: 30,
      zoom: -1.5
    },
    views: [
      new OrbitView({
        orbitAxis: 'Y',
        near: 0.1,
        far: 2
      })
    ],
    layers: [
      new SimpleMeshLayer({
        id: 'simple-mesh-layer-cartesian',
        data: meshSampleData,
        mesh: cube,
        sizeScale: 30,
        coordinateSystem: 'cartesian',
        modelMatrix: new Matrix4().rotateX((-45 / 180) * Math.PI),
        getPosition: d => d.position,
        getColor: d => d.color,
        getOrientation: d => d.orientation
      })
    ],
    goldenImage: './test/render/golden-images/simple-mesh-layer-cartesian.png'
  },
  {
    name: 'simple-mesh-layer-meter-offsets',
    viewState: {
      latitude: 37.75,
      longitude: -122.45,
      zoom: 14,
      pitch: 0,
      bearing: 0
    },
    layers: [
      new SimpleMeshLayer({
        id: 'simple-mesh-layer-meter-offsets',
        data: meshSampleData,
        mesh: cube,
        sizeScale: 30,
        coordinateOrigin: [-122.45, 37.75, 0],
        coordinateSystem: 'meter-offsets',
        modelMatrix: new Matrix4().rotateX((-45 / 180) * Math.PI),
        getPosition: d => d.position,
        getColor: d => d.color,
        getOrientation: d => d.orientation
      })
    ],
    goldenImage: './test/render/golden-images/simple-mesh-layer-meter-offsets.png'
  },
  {
    // A ground plane and a floating box in meter offsets on the globe, lit straight down along
    // local up at the origin, in globe common space.
    // Golden: the ground and box top are equally bright; the box sides are as dark as ambient alone.
    name: 'simple-mesh-layer-globe-meter-offsets-local-up',
    views: [new GlobeView()],
    effects: [
      new LightingEffect({
        ambientLight: new AmbientLight({intensity: 0.5}),
        dirLight: new DirectionalLight({direction: [0.668, -0.424, -0.612]})
      })
    ],
    viewState: {latitude: 37.74, longitude: -122.4, zoom: 10, pitch: 45, bearing: 20},
    layers: [
      new SimpleMeshLayer({
        id: 'ground',
        data: [0],
        mesh: groundPlane,
        sizeScale: 20000,
        coordinateSystem: 'meter-offsets',
        coordinateOrigin: [-122.4, 37.74, 0],
        getPosition: d => [0, 0, 0],
        getColor: [200, 200, 200]
      }),
      new SimpleMeshLayer({
        id: 'box',
        data: [0],
        mesh: cube,
        sizeScale: 2000,
        coordinateSystem: 'meter-offsets',
        coordinateOrigin: [-122.4, 37.74, 0],
        getPosition: d => [0, 0, 5000],
        getColor: [230, 80, 60]
      })
    ],
    goldenImage: './test/render/golden-images/simple-mesh-layer-globe-meter-offsets-local-up.png'
  },
  {
    // An OrthographicView maps one world unit to one pixel at zoom 0. All three layers draw the
    // same 2x2-unit quad at sizeScale 1, which would be 2 px wide; the left layer keeps the
    // defaults, the middle one raises sizeMinPixels to 40, and the right one scales 100x with
    // sizeMaxPixels 10.
    // Golden: a tiny 2 px red square on the left, an 80 px green square in the middle and a
    // 20 px blue square on the right.
    name: 'simple-mesh-layer-size-pixels',
    views: [new OrthographicView()],
    viewState: {target: [0, 0, 0], zoom: 0},
    layers: [
      new SimpleMeshLayer({
        id: 'simple-mesh-layer-size-default',
        data: [{position: [-250, 0, 0]}],
        mesh: groundPlane,
        coordinateSystem: 'cartesian',
        getPosition: d => d.position,
        getColor: [200, 0, 0]
      }),
      new SimpleMeshLayer({
        id: 'simple-mesh-layer-size-min',
        data: [{position: [0, 0, 0]}],
        mesh: groundPlane,
        coordinateSystem: 'cartesian',
        getPosition: d => d.position,
        getColor: [0, 160, 60],
        sizeMinPixels: 40
      }),
      new SimpleMeshLayer({
        id: 'simple-mesh-layer-size-max',
        data: [{position: [250, 0, 0]}],
        mesh: groundPlane,
        coordinateSystem: 'cartesian',
        getPosition: d => d.position,
        getColor: [0, 80, 220],
        sizeScale: 100,
        sizeMaxPixels: 10
      })
    ],
    goldenImage: './test/render/golden-images/simple-mesh-layer-size-pixels.png'
  },
  {
    name: 'simple-mesh-layer-shading-smooth',
    viewState: {
      target: [0, 0, 0],
      rotationX: 0,
      rotationOrbit: 0,
      zoom: 0
    },
    views: [
      new OrbitView({
        orbitAxis: 'Y',
        near: 0.1,
        far: 10
      })
    ],
    effects: [lightingEffect],
    layers: [
      new SimpleMeshLayer({
        id: 'simple-mesh-layer-shading',
        data: [0],
        mesh: sphere,
        sizeScale: 120,
        getPosition: d => [0, 0, 0],
        getColor: d => [200, 200, 120],
        material: {
          specularColor: [0, 0, 255]
        }
      })
    ],
    goldenImage: './test/render/golden-images/simple-mesh-layer-shading-smooth.png'
  },
  {
    name: 'simple-mesh-layer-shading',
    viewState: {
      target: [0, 0, 0],
      rotationX: 0,
      rotationOrbit: 0,
      zoom: 0
    },
    views: [
      new OrbitView({
        orbitAxis: 'Y',
        near: 0.1,
        far: 10
      })
    ],
    effects: [lightingEffect],
    layers: [
      new SimpleMeshLayer({
        id: 'simple-mesh-layer-shading',
        data: [0],
        mesh: sphereNoNormal,
        sizeScale: 120,
        getPosition: d => [0, 0, 0],
        getColor: d => [200, 200, 120],
        material: {
          specularColor: [0, 0, 255]
        }
      })
    ],
    goldenImage: './test/render/golden-images/simple-mesh-layer-shading-flat.png'
  }
];

describe.each(['webgl', 'webgpu'] as const)('%s', deviceType => {
  runRenderTestSuite(testCases as TestCase[], deviceType);
});
