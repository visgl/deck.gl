// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, expect, test} from 'vitest';
import {
  finalizeResources,
  initializeResources,
  render,
  type RenderResources
} from '@deck.gl/arcgis/commons';

/** The view that `render` gets from `DeckRenderer` and `DeckLayer`, at a fixed camera. */
const VIEWPORT = {
  width: 64,
  height: 64,
  longitude: -122.4,
  latitude: 37.78,
  zoom: 12,
  pitch: 30,
  bearing: 0
};

/** Resources created by the test, finalized after it. */
let resources: RenderResources | null = null;

afterEach(() => {
  if (resources) {
    finalizeResources(resources);
    resources = null;
  }
});

test('render clears the deck framebuffer depth when ArcGIS turns depth writes off', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = VIEWPORT.width;
  canvas.height = VIEWPORT.height;
  const gl = canvas.getContext('webgl2')!;
  resources = await initializeResources.call({redraw: () => {}}, gl);

  // Record the depth write mask at each depth clear.
  const depthWriteMasks: boolean[] = [];
  const clear = gl.clear.bind(gl);
  gl.clear = (mask: number) => {
    if (mask & gl.DEPTH_BUFFER_BIT) {
      depthWriteMasks.push(gl.getParameter(gl.DEPTH_WRITEMASK));
    }
    clear(mask);
  };

  // ArcGIS calls render nodes with depth writes off.
  gl.depthMask(false);
  render(resources, VIEWPORT);

  expect(depthWriteMasks.length).toBeGreaterThan(0);
  expect(depthWriteMasks.every(Boolean)).toBe(true);
  expect(gl.getParameter(gl.DEPTH_WRITEMASK)).toBe(false);
});

test('render enables non-premultiplied blending and disables face culling for ArcGIS views', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = VIEWPORT.width;
  canvas.height = VIEWPORT.height;
  const gl = canvas.getContext('webgl2')!;
  resources = await initializeResources.call({redraw: () => {}}, gl);

  // Record blend and cull state when the deck framebuffer is cleared for drawing.
  const states: Array<{blend: boolean; cull: boolean; srcRgb: number; dstRgb: number}> = [];
  const clear = gl.clear.bind(gl);
  gl.clear = (mask: number) => {
    if (mask & gl.COLOR_BUFFER_BIT) {
      states.push({
        blend: gl.isEnabled(gl.BLEND),
        cull: gl.isEnabled(gl.CULL_FACE),
        srcRgb: gl.getParameter(gl.BLEND_SRC_RGB),
        dstRgb: gl.getParameter(gl.BLEND_DST_RGB)
      });
    }
    clear(mask);
  };

  // Simulate ArcGIS MapView (blend off) and SceneView (cull face on, wrong blend factor).
  gl.disable(gl.BLEND);
  gl.enable(gl.CULL_FACE);
  gl.blendFuncSeparate(gl.ONE, gl.ZERO, gl.ZERO, gl.ONE);
  render(resources, VIEWPORT);

  expect(states.length).toBeGreaterThan(0);
  for (const state of states) {
    expect(state.blend).toBe(true);
    expect(state.cull).toBe(false);
    expect(state.srcRgb).toBe(gl.SRC_ALPHA);
    expect(state.dstRgb).toBe(gl.ONE_MINUS_SRC_ALPHA);
  }
});
