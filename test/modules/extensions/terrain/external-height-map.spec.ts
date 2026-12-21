// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {WebMercatorViewport} from '@deck.gl/core';
import {ExternalHeightMap} from '@deck.gl/extensions/terrain/external-height-map';
import {createRenderTarget} from '@deck.gl/extensions/terrain/utils';
import {
  lngLatToMercatorCommon,
  mercatorCommonToLngLat
} from '@deck.gl/extensions/utils/projection-utils';
import {device} from '@deck.gl/test-utils/vitest';

import type {ExternalTerrain} from '@deck.gl/extensions/terrain/external-terrain';
import type {Bounds} from '@deck.gl/extensions/utils/projection-utils';

const webglTest = device.type === 'webgl' ? test : test.skip;

const WIDTH = 4;
const HEIGHT = 16;
/** The southern hemisphere is shorter, so that upside down rows get other heights */
const BOUNDS: Bounds = [
  ...lngLatToMercatorCommon([0, -30]),
  ...lngLatToMercatorCommon([10, 70])
] as Bounds;
const ELEVATION = 1000;

webglTest('ExternalHeightMap#converts meters to common space units at each latitude', () => {
  const viewport = new WebMercatorViewport({
    width: 1,
    height: 1,
    longitude: 0,
    latitude: 0,
    zoom: 0
  });
  const heightMap = createRenderTarget(device, {id: 'height-map', float: true});
  heightMap.resize({width: WIDTH, height: HEIGHT});
  const externalHeightMap = new ExternalHeightMap(device);
  // Knows the elevation in the left half only
  const externalTerrain: ExternalTerrain = {
    id: 'terrain',
    renderHeightMap: ({framebuffer}) => {
      const scissorRect = [0, 0, WIDTH / 2, HEIGHT];
      device
        .beginRenderPass({
          framebuffer,
          parameters: {scissorRect},
          clearColor: [ELEVATION, 0, 0, 1]
        })
        .end();
    }
  };

  try {
    externalHeightMap.render(externalTerrain, heightMap, BOUNDS);
    const pixels = device.readPixelsToArrayWebGL(heightMap) as Float32Array;

    for (let row = 0; row < HEIGHT; row++) {
      const y = BOUNDS[1] + ((row + 0.5) / HEIGHT) * (BOUNDS[3] - BOUNDS[1]);
      const [, latitude] = mercatorCommonToLngLat([0, y]);
      // Layers get the height of a position the same way
      const height = viewport.getDistanceScales([0, latitude]).unitsPerMeter[2] * ELEVATION;
      const start = row * WIDTH * 4;
      expect(pixels[start] / height, `Height at latitude ${latitude}`).toBeCloseTo(1, 5);
      expect(pixels[start + 3], 'Elevation is known').toBe(1);
      expect(
        Array.from(pixels.slice(start + (WIDTH / 2) * 4, start + WIDTH * 4)),
        'Elevation is unknown'
      ).toEqual(new Array((WIDTH / 2) * 4).fill(0));
    }
  } finally {
    externalHeightMap.delete();
    heightMap.destroy();
  }
});
