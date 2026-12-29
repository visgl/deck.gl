// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';

import PathTesselator from '@deck.gl/layers/path-layer/path-tesselator';

test('PathTesselator clears only the position padding on rebuild', () => {
  const path = [
    [1, 2],
    [3, 4]
  ];
  const data = [{path}];
  const tesselator = new PathTesselator({
    data,
    getGeometry: (row: (typeof data)[number]) => row.path,
    positionFormat: 'XY'
  });
  // A first typed array has the exact size. Grow the path once, so that the typed array has
  // room for the growth below.
  path.push([5, 6]);
  tesselator.updateGeometry({data});
  path.length = 2;
  tesselator.updateGeometry({data});
  const positions = tesselator.get('positions')!;
  const buffer = positions.buffer;

  positions.fill(NaN, 6);
  path.push([5, 6], [7, 8], [9, 10], [11, 12]);
  tesselator.updatePartialGeometry({startRow: 0, endRow: 1});

  const grown = tesselator.get('positions')!;
  expect(grown.buffer).toBe(buffer);
  expect(Array.from(grown.slice(12, 18))).toEqual([9, 10, 0, 11, 12, 0]);
  expect(Array.from(grown.slice(18, 36))).toEqual(new Array(18).fill(0));
  expect(grown[36]).toBeNaN();

  path.length = 2;
  tesselator.updateGeometry({data});

  const shrunk = tesselator.get('positions')!;
  expect(shrunk.buffer).toBe(buffer);
  expect(Array.from(shrunk.slice(0, 6))).toEqual([1, 2, 0, 3, 4, 0]);
  expect(Array.from(shrunk.slice(6, 24))).toEqual(new Array(18).fill(0));
  expect(shrunk[36]).toBeNaN();
});
