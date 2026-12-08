// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {AmbientLight, Deck, LightingEffect, OrbitView, PointLight} from '@deck.gl/core';
import {ScenegraphLayer, SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {device} from '@deck.gl/test-utils/vitest';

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

const webglTest = device.type === 'webgl' ? test : test.skip;

for (const kind of ['instance', 'glTF node'] as const) {
  webglTest(`mesh lighting matches baked geometry after scaling the ${kind}`, async () => {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const gl = canvas.getContext('webgl2', {antialias: false, preserveDrawingBuffer: true})!;
    const makeLayer = (x: number, slope: number, zScale: number) => {
      const common = {
        id: `normal-${x}`,
        data: [0],
        coordinateSystem: 'cartesian' as const,
        getPosition: [x, 0, 0] as [number, number, number]
      };
      const attributes = makeTriangle(slope);
      if (kind === 'instance') {
        return new SimpleMeshLayer({
          ...common,
          mesh: {attributes},
          getScale: [1, 1, zScale],
          getColor: [180, 180, 180],
          material: {ambient: 0, diffuse: 1, specularColor: [0, 0, 0]}
        });
      }
      const buffers = [attributes.POSITION.value, attributes.NORMAL.value];
      const scenegraph = {
        json: {
          asset: {version: '2.0'},
          scene: 0,
          scenes: [{nodes: [0]}],
          nodes: [{mesh: 0, scale: [1, 1, zScale]}],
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
              min: [-8, -8, -8 * slope],
              max: [8, 8, 8 * slope]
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
      return new ScenegraphLayer({...common, scenegraph, _lighting: 'pbr'});
    };

    const layers = [makeLayer(-16, 1, 0.1), makeLayer(16, 0.1, 1)];
    const deck = new Deck({
      gl,
      width: size,
      height: size,
      useDevicePixels: false,
      views: new OrbitView({orbitAxis: 'Y'}),
      initialViewState: {target: [0, 0, 0], rotationX: 0, rotationOrbit: 0, zoom: 0},
      layers,
      effects: [
        new LightingEffect({
          ambient: new AmbientLight({intensity: 0}),
          point: new PointLight({position: [0, 0, 1000], intensity: 1})
        })
      ]
    });
    try {
      await new Promise<void>((resolve, reject) =>
        deck.setProps({
          onError: reject,
          onAfterRender: () => {
            if (layers.every(layer => layer.getModels().length)) resolve();
          }
        })
      );
      const red = (x: number) => {
        const pixel = new Uint8Array(4);
        const [px, py] = deck.getViewports()[0].project([x, 0, 0]);
        gl.readPixels(px, size - py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        return pixel[0];
      };
      const baked = red(16);
      expect(baked, 'the reference surface is lit').toBeGreaterThan(50);
      expect(Math.abs(red(-16) - baked)).toBeLessThanOrEqual(1);
    } finally {
      deck.finalize();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  });
}
