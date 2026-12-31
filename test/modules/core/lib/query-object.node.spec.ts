// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';

import {getUniqueObjects} from '@deck.gl/core/lib/picking/query-object';
import type {Layer} from '@deck.gl/core';

const layer = {id: 'test-layer'} as Layer;

// Same encoding as Layer.decodePickingColor, with the layer index in the alpha channel
const decodePickingColor = (color: number[] | Uint8Array) => ({
  pickedLayer: layer,
  pickedViewports: [],
  pickedObjectIndex: color[0] + color[1] * 256 + color[2] * 65536 - 1
});

test('getUniqueObjects#returns each picked object once with its color', () => {
  // Object 0 covers two pixels, object 1 one pixel, and the last pixel picks nothing
  const pickedColors = new Uint8Array([1, 0, 0, 1, 1, 0, 0, 1, 2, 0, 0, 1, 0, 0, 0, 0]);

  const pickedPixels = getUniqueObjects({pickedColors, decodePickingColor});

  expect(pickedPixels.map(p => p.pickedObjectIndex)).toEqual([0, 1]);
  expect(pickedPixels.map(p => p.pickedLayer)).toEqual([layer, layer]);
  expect(pickedPixels.map(p => p.pickedColor)).toEqual([
    new Uint8Array([1, 0, 0, 1]),
    new Uint8Array([2, 0, 0, 1])
  ]);
});

test('getUniqueObjects#includes the layer byte and preserves first-seen order', () => {
  // An unaligned view with transparent RGB, a repeated color and two layer IDs.
  const first = [255, 254, 253, 255];
  const second = [255, 254, 253, 1];
  const pickedColors = new Uint8Array([0, 1, 2, 3, 0, ...first, ...second, ...first]).subarray(1);
  const hits = getUniqueObjects({pickedColors, decodePickingColor});
  pickedColors.fill(0);
  expect(hits.map(hit => hit.pickedColor)).toEqual([new Uint8Array(first), new Uint8Array(second)]);
});
