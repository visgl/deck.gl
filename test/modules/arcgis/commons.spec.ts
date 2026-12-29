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
