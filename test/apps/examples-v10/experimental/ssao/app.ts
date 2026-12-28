// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  AmbientLight,
  Deck,
  DirectionalLight,
  LightingEffect,
  OrbitView,
  PostProcessEffect
} from '@deck.gl/core';
import {SolidPolygonLayer} from '@deck.gl/layers';
import {ssaoEffect} from '@luma.gl/engine/effects';
import {webgpuAdapter} from '@luma.gl/core/webgpu';

/** Extruded footprint in the orbit scene. */
type Block = {
  /** Floor coordinates in winding order. */
  polygon: [number, number][];
  /** Elevation above the base. */
  height: number;
  /** RGB material in bytes. */
  color: [number, number, number];
};

/** Create an axis-aligned rectangular prism. */
function block(
  x: number,
  y: number,
  width: number,
  depth: number,
  height: number,
  color: Block['color']
): Block {
  return {
    polygon: [
      [x, y],
      [x + width, y],
      [x + width, y + depth],
      [x, y + depth]
    ],
    height,
    color
  };
}

/** Light stone material. */
const stone: Block['color'] = [213, 195, 170];
/** Warm sandstone material. */
const sand: Block['color'] = [232, 175, 134];
/** Cool blue material. */
const blue: Block['color'] = [142, 173, 188];
/** Platform under the blocks. */
const floor = block(-8, -6, 16, 12, 0.24, [183, 177, 164]);
/** Adjacent prisms with different heights to show contact shadows. */
const blocks = [
  block(-5.8, -1.8, 3.1, 3.3, 4.1, stone),
  block(-2.7, -1.8, 1.6, 3.3, 1.35, stone),
  block(-2.4, 1.5, 2.8, 1.5, 2.4, sand),
  block(0.4, 1.5, 3.7, 2.8, 3.65, sand),
  block(3.2, -2.7, 2.3, 3.2, 2.4, blue),
  block(2.1, -2.7, 1.1, 2.3, 0.9, blue),
  block(-4.9, -4.4, 2.2, 1.45, 0.72, stone),
  block(-1.8, -4.4, 1.8, 1.45, 1.15, stone)
];

/** Separate platform and building geometry. */
const layers = [
  new SolidPolygonLayer<Block>({
    id: 'floor',
    data: [floor],
    coordinateSystem: 'cartesian',
    extruded: true,
    getPolygon: item => item.polygon,
    getElevation: item => item.height,
    getFillColor: item => item.color
  }),
  new SolidPolygonLayer<Block>({
    id: 'blocks',
    data: blocks,
    coordinateSystem: 'cartesian',
    extruded: true,
    getPolygon: item =>
      item.polygon.map(([x, y]): [number, number, number] => [x, y, floor.height]),
    getElevation: item => item.height,
    getFillColor: item => item.color
  })
];

/** Fixed lighting for both comparisons. */
const lighting = new LightingEffect({
  ambient: new AmbientLight({intensity: 1.4}),
  directional: new DirectionalLight({direction: [-1, -2, -4], intensity: 0.85})
});
// Deck supplies scene depth and the perspective camera's near and far planes.
/** Depth-based ambient occlusion pass. */
const ssao = new PostProcessEffect(ssaoEffect, {
  uniforms: {ssaoEvaluate: {radius: 12, bias: 0.03, intensity: 2}}
});

/** Container for the orbit view. */
const scene = document.querySelector<HTMLDivElement>('#scene')!;
/** Enable or disable ambient occlusion. */
const toggle = document.querySelector<HTMLInputElement>('#ssao')!;
/** Device initialization and error message. */
const status = document.querySelector<HTMLElement>('#status')!;

/** WebGPU scene shared by both effect settings. */
const deck = new Deck({
  parent: scene,
  deviceProps: {type: 'webgpu', adapters: [webgpuAdapter]},
  views: new OrbitView({fovy: 42}),
  initialViewState: {
    target: [0, 0, 0.6],
    zoom: Math.log2(Math.min(scene.clientWidth, scene.clientHeight) / 19),
    rotationX: 44,
    rotationOrbit: -24
  },
  controller: true,
  layers,
  effects: [lighting, ssao],
  onLoad: () => {
    status.hidden = true;
    toggle.disabled = false;
  },
  onError: error => {
    status.textContent = error.message;
    status.hidden = false;
  }
});

toggle.addEventListener('change', () => {
  deck.setProps({effects: toggle.checked ? [lighting, ssao] : [lighting]});
});
