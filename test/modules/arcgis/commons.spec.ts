// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {ColumnLayer} from '@deck.gl/layers';

import {
  initializeResources,
  render,
  finalizeResources,
  type RenderResources
} from '../../../modules/arcgis/src/commons';

/** Width and height of the test canvas, in CSS pixels. */
const SIZE = 64;
/** View that looks straight down at the column. */
const VIEWPORT = {
  width: SIZE,
  height: SIZE,
  longitude: 0,
  latitude: 0,
  zoom: 14,
  pitch: 0,
  bearing: 0
};

/** Creates a column at the center of the view that covers the whole canvas. */
function createColumnLayer(elevation: number, color: [number, number, number]): ColumnLayer {
  return new ColumnLayer({
    id: `column-${elevation}`,
    data: [[0, 0]],
    getPosition: d => d,
    radius: 1000,
    extruded: true,
    material: false,
    getElevation: elevation,
    getFillColor: color
  });
}

/** Draws one frame the way ArcGIS does, and returns the color at the center of the canvas. */
async function renderFrame(
  resources: RenderResources,
  gl: WebGL2RenderingContext,
  layer: ColumnLayer
): Promise<number[]> {
  resources.deck.setProps({layers: [layer]});
  await vi.waitFor(() => expect(layer.isLoaded).toBe(true));

  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  // ArcGIS calls render nodes with depth writes off
  gl.depthMask(false);
  render(resources, VIEWPORT);

  const pixel = new Uint8Array(4);
  gl.readPixels(
    gl.drawingBufferWidth / 2,
    gl.drawingBufferHeight / 2,
    1,
    1,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    pixel
  );
  return Array.from(pixel);
}

test('arcgis#render clears depth when ArcGIS turns depth writes off', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE * window.devicePixelRatio;
  const gl = canvas.getContext('webgl2', {preserveDrawingBuffer: true})!;
  const resources = await initializeResources.call({redraw: () => {}}, gl);

  try {
    expect(await renderFrame(resources, gl, createColumnLayer(200, [255, 0, 0]))).toEqual([
      255, 0, 0, 255
    ]);
    // The top of this column is farther from the camera than the one in the previous frame
    expect(await renderFrame(resources, gl, createColumnLayer(10, [0, 0, 255]))).toEqual([
      0, 0, 255, 255
    ]);
    expect(gl.getParameter(gl.DEPTH_WRITEMASK), 'restores the depth mask of ArcGIS').toBe(false);
  } finally {
    finalizeResources(resources);
  }
});
