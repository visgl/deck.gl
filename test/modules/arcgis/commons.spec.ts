// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, expect, test, vi} from 'vitest';
import {Deck} from '@deck.gl/core';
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

test('finalizeResources gives the ArcGIS canvas back its size style', async () => {
  const canvas = document.createElement('canvas');
  // ArcGIS sizes its canvas to its container.
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  document.body.appendChild(canvas);
  const gl = canvas.getContext('webgl2')!;
  const canvasResources = await initializeResources.call({redraw: () => {}}, gl);

  render(canvasResources, VIEWPORT);
  // The Deck writes its own size into the canvas style.
  expect(canvas.style.width).toBe(`${VIEWPORT.width}px`);

  finalizeResources(canvasResources);
  canvas.remove();

  expect(canvas.style.width).toBe('100%');
  expect(canvas.style.height).toBe('100%');
  expect(canvas.style.position).toBe('');
});

test.each([
  {order: 'first Deck first', firstFinalized: 0},
  {order: 'second Deck first', firstFinalized: 1}
])(
  'finalizeResources gives back the canvas size style when two Decks share it, $order',
  async ({firstFinalized}) => {
    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    document.body.appendChild(canvas);
    const gl = canvas.getContext('webgl2')!;

    // Two DeckLayers in one MapView draw into the same ArcGIS canvas.
    const first = await initializeResources.call({redraw: () => {}}, gl);
    render(first, VIEWPORT);
    const second = await initializeResources.call({redraw: () => {}}, gl);
    render(second, VIEWPORT);

    const decks = [first, second];
    finalizeResources(decks[firstFinalized]);
    // The other Deck still draws, so the canvas keeps its size.
    expect(canvas.style.width).toBe(`${VIEWPORT.width}px`);

    finalizeResources(decks[1 - firstFinalized]);
    canvas.remove();

    expect(canvas.style.width).toBe('100%');
    expect(canvas.style.height).toBe('100%');
    expect(canvas.style.position).toBe('');
  }
);

test('finalizeResources gives back the canvas size style after a Deck fails to initialize', async () => {
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  document.body.appendChild(canvas);
  const gl = canvas.getContext('webgl2')!;

  const resources = await initializeResources.call({redraw: () => {}}, gl);
  render(resources, VIEWPORT);

  // A second Deck on the same canvas fails partway, as when `DeckRenderer` retries a failed setup.
  const devicePrototype = Object.getPrototypeOf(resources.texture.device);
  const createFramebuffer = vi
    .spyOn(devicePrototype, 'createFramebuffer')
    .mockImplementationOnce(() => {
      throw new Error('Framebuffer creation failed');
    });
  const finalizeDeck = vi.spyOn(Deck.prototype, 'finalize');
  await expect(initializeResources.call({redraw: () => {}}, gl)).rejects.toThrow(
    'Framebuffer creation failed'
  );
  createFramebuffer.mockRestore();
  // The failed setup finalizes its own Deck.
  expect(finalizeDeck).toHaveBeenCalledTimes(1);
  finalizeDeck.mockRestore();

  finalizeResources(resources);
  canvas.remove();

  expect(canvas.style.width).toBe('100%');
  expect(canvas.style.height).toBe('100%');
  expect(canvas.style.position).toBe('');
});
