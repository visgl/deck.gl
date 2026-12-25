// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {Deck, OrthographicView} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {CollisionFilterExtension} from '@deck.gl/extensions';
import {webgl2Adapter} from '@luma.gl/core/webgl';

/** Canvas size in CSS pixels. */
const WIDTH = 320;
const HEIGHT = 80;
/** Point radius in pixels. */
const RADIUS = 8;
/** Distances in pixels from each high-priority point to the low-priority point that it partly covers. */
const GAPS = [9, 10];
/** Pan step in pixels: part of a collision map texel. */
const PAN_STEP = 0.05;
const PAN_STEPS = 40;

type Datum = {position: [number, number]; priority: number; color: [number, number, number]};

/** Waits for the next deck render. */
async function waitForRender(deck: Deck): Promise<void> {
  await new Promise<void>(resolve => {
    deck.setProps({onAfterRender: () => resolve()});
  });
}

/** Returns the x position of the pair at `index`, at a fraction of a pixel. */
function getPairX(index: number): number {
  return -WIDTH / 2 + 20 + index * 36 + 0.37;
}

// Issue #7797: a pan by part of a pixel changed the fade of partly covered points.
test('CollisionFilterEffect#fade of partly covered points is stable during a pan', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  document.body.append(canvas);
  const gl = canvas.getContext('webgl2', {preserveDrawingBuffer: true, antialias: false});
  expect(gl, 'WebGL2 context is created').toBeTruthy();

  const data: Datum[] = GAPS.flatMap((gap, index) => {
    const x = getPairX(index);
    return [
      {position: [x, 0.21], priority: 1, color: [255, 0, 0]},
      {position: [x + gap, 0.21], priority: 0, color: [0, 0, 255]}
    ] as Datum[];
  });
  const deck = new Deck({
    device: webgl2Adapter.attach(gl!),
    width: WIDTH,
    height: HEIGHT,
    useDevicePixels: false,
    views: new OrthographicView(),
    viewState: {target: [0, 0, 0], zoom: 0},
    layers: [
      new ScatterplotLayer<Datum>({
        id: 'points',
        data,
        coordinateSystem: 'cartesian',
        getPosition: d => d.position,
        getRadius: RADIUS,
        radiusUnits: 'pixels',
        getFillColor: d => d.color,
        antialiasing: false,
        getCollisionPriority: d => d.priority,
        extensions: [new CollisionFilterExtension()]
      })
    ]
  });

  const fades: number[][] = GAPS.map(() => []);
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  try {
    await waitForRender(deck);
    for (let step = 0; step <= PAN_STEPS; step++) {
      const offset = step * PAN_STEP;
      // Panning the view moves the points right by `offset` pixels
      deck.setProps({viewState: {target: [-offset, 0, 0], zoom: 0}});
      await waitForRender(deck);
      // The collision map is drawn in the render before it is used
      await waitForRender(deck);
      gl!.readPixels(0, 0, WIDTH, HEIGHT, gl!.RGBA, gl!.UNSIGNED_BYTE, pixels);
      GAPS.forEach((gap, index) => {
        // A pixel on the far side of the low-priority point, which the other point never covers
        const x = Math.round(WIDTH / 2 + getPairX(index) + gap + RADIUS - 3 + offset);
        const y = HEIGHT / 2;
        fades[index].push(pixels[(y * WIDTH + x) * 4 + 2] / 255);
      });
    }
  } finally {
    deck.finalize();
    // Deck does not release the context of a device that it did not create
    gl!.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  }

  GAPS.forEach((gap, index) => {
    const series = fades[index];
    expect(Math.max(...series), `point at gap ${gap} is drawn`).toBeGreaterThan(0.1);
    expect(
      Math.max(...series) - Math.min(...series),
      `fade at gap ${gap} does not change during the pan (${series.map(v => v.toFixed(2))})`
    ).toBeLessThan(0.02);
  });
}, 60000);
