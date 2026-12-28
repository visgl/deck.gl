// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';

import PathTesselator from '@deck.gl/layers/path-layer/path-tesselator';
import PolygonTesselator from '@deck.gl/layers/solid-polygon-layer/polygon-tesselator';

test('PathTesselator#partial update after an external buffer', () => {
  const tesselator = new PathTesselator({
    data: [
      [1, 1, 2, 2],
      [3, 3, 4, 4]
    ],
    getGeometry: d => d,
    positionFormat: 'XY',
    normalize: false
  });
  const startIndices = new Uint32Array([0, 2, 4]);
  tesselator.updateGeometry({
    data: {length: 2, startIndices},
    buffers: {},
    geometryBuffer: {value: new Float64Array([5, 5, 6, 6, 7, 7, 8, 8]), size: 2}
  });
  // Only the second row differs from the external buffer. It has one more vertex.
  tesselator.updateGeometry({
    data: [
      [5, 5, 6, 6],
      [0, 0, 1, 0, 2, 0]
    ],
    buffers: {},
    geometryBuffer: undefined,
    dataChanged: [{startRow: 1, endRow: 2}]
  });

  const positions = tesselator.get('positions').slice(0, tesselator.instanceCount * 3);
  expect(Array.from(positions), 'positions of all rows').toEqual([
    5, 5, 0, 6, 6, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0
  ]);
  expect(Array.from(startIndices), 'index array of the user').toEqual([0, 2, 4]);
});

test('PolygonTesselator#partial update after an external buffer', () => {
  const tesselator = new PolygonTesselator({
    data: [
      [0, 0, 1, 1, 1, 0, 0, 0],
      [2, 0, 3, 1, 3, 0, 2, 0]
    ],
    getGeometry: d => d,
    positionFormat: 'XY',
    normalize: false
  });
  const startIndices = new Uint32Array([0, 4, 8]);
  tesselator.updateGeometry({
    data: {length: 2, startIndices},
    buffers: {},
    geometryBuffer: {
      value: new Float64Array([4, 0, 5, 1, 5, 0, 4, 0, 6, 0, 7, 1, 7, 0, 6, 0]),
      size: 2
    }
  });
  // Only the second row differs from the external buffer. It has one more vertex.
  tesselator.updateGeometry({
    data: [
      [4, 0, 5, 1, 5, 0, 4, 0],
      [8, 0, 8, 1, 9, 1, 9, 0, 8, 0]
    ],
    buffers: {},
    geometryBuffer: undefined,
    dataChanged: [{startRow: 1, endRow: 2}]
  });

  const positions = tesselator.get('positions').slice(0, tesselator.instanceCount * 3);
  expect(Array.from(positions), 'positions of all rows').toEqual([
    4, 0, 0, 5, 1, 0, 5, 0, 0, 4, 0, 0, 8, 0, 0, 8, 1, 0, 9, 1, 0, 9, 0, 0, 8, 0, 0
  ]);
  expect(Array.from(startIndices), 'index array of the user').toEqual([0, 4, 8]);
});
