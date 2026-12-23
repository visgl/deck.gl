// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {AmbientLight, Deck, DirectionalLight, LightingEffect, OrbitView} from '@deck.gl/core';
import {SolidPolygonLayer} from '@deck.gl/layers';
import {webgl2Adapter, type WebGLDevice} from '@luma.gl/core/webgl';

/** An RGBA color, 0 to 255 per channel. */
type RGBA = [number, number, number, number];

/** Canvas width and height, in pixels. */
const SIZE = 64;
/** Color of the floating square, read back to tell when it has drawn. */
const CASTER_COLOR: RGBA = [200, 120, 60, 255];
/** How long to wait for the scene to draw, in milliseconds. */
const RENDER_TIMEOUT = 5000;

/**
 * Looks down on a square that floats over a floor, and reads canvas pixels.
 * The light is slanted, so the shadow lands next to the square.
 */
async function renderShadow(floorColor: RGBA): Promise<{shadow: RGBA; lit: RGBA}> {
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  let deck: Deck<OrbitView> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise((resolve, reject) => {
      // Fail before the test does, so that the deck below is always finalized.
      timer = setTimeout(() => reject(new Error('The shadow did not render')), RENDER_TIMEOUT);
      deck = new Deck({
        canvas,
        width: SIZE,
        height: SIZE,
        useDevicePixels: false,
        deviceProps: {type: 'webgl', adapters: [webgl2Adapter]},
        // The shadow map covers the whole view, so a near far plane keeps the shadow edge sharp.
        views: new OrbitView({orbitAxis: 'Z', orthographic: true, far: 2}),
        initialViewState: {target: [0, 0, 0], zoom: 0, rotationX: 90, rotationOrbit: 0},
        _animate: true,
        effects: [
          new LightingEffect({
            ambient: new AmbientLight({intensity: 1}),
            sun: new DirectionalLight({direction: [1, 0, -1], intensity: 1, castShadows: true})
          })
        ],
        layers: [
          new SolidPolygonLayer<number[][]>({
            id: 'floor',
            data: [
              [
                [-32, -32],
                [32, -32],
                [32, 32],
                [-32, 32]
              ]
            ],
            getPolygon: d => d,
            getFillColor: floorColor
          }),
          new SolidPolygonLayer<number[][]>({
            id: 'caster',
            data: [
              [
                [-24, -8, 24],
                [-8, -8, 24],
                [-8, 8, 24],
                [-24, 8, 24]
              ]
            ],
            getPolygon: d => d,
            getFillColor: CASTER_COLOR
          })
        ],
        onError: reject,
        onAfterRender: ({device}) => {
          const {gl} = device as WebGLDevice;
          const readPixel = (x: number): RGBA => {
            const pixel = new Uint8Array(4);
            gl.readPixels(SIZE / 2 + x, SIZE / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            return Array.from(pixel) as RGBA;
          };
          // The first frames can be empty while the shaders compile.
          if (readPixel(-16)[3] === 255 && readPixel(-16)[0] === CASTER_COLOR[0]) {
            resolve({shadow: readPixel(4), lit: readPixel(24)});
          }
        }
      });
    });
  } finally {
    clearTimeout(timer);
    deck?.finalize();
    canvas.remove();
  }
}

test('LightingEffect shadows show on transparent layers', async () => {
  // Canvas colors are premultiplied. The default shadow color is black with an alpha of 200.
  const transparent = await renderShadow([255, 255, 255, 0]);
  expect(transparent.lit).toEqual([0, 0, 0, 0]);
  expect(transparent.shadow).toEqual([0, 0, 0, 200]);

  const translucent = await renderShadow([230, 230, 230, 128]);
  expect(translucent.lit).toEqual([115, 115, 115, 128]);
  expect(translucent.shadow).toEqual([25, 25, 25, 228]);

  const opaque = await renderShadow([230, 230, 230, 255]);
  expect(opaque.lit).toEqual([230, 230, 230, 255]);
  expect(opaque.shadow).toEqual([50, 50, 50, 255]);
});
