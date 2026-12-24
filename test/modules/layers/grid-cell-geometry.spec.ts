// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {CubeGeometry} from '@luma.gl/engine';

import {_GridCellGeometry as GridCellGeometry} from '@deck.gl/layers';

/** Returns the z component of each triangle's vertex normals. */
function getTriangleNormalsZ(geometry: CubeGeometry | GridCellGeometry): number[][] {
  const normals = geometry.attributes.NORMAL!.value;
  const indices = geometry.indices!.value;
  const triangles: number[][] = [];
  for (let i = 0; i < indices.length; i += 3) {
    triangles.push(Array.from(indices.subarray(i, i + 3), index => normals[index * 3 + 2]));
  }
  return triangles;
}

test('GridCellGeometry leaves out the bottom face of the cube', () => {
  const cubeTriangles = getTriangleNormalsZ(new CubeGeometry());
  const triangles = getTriangleNormalsZ(new GridCellGeometry());

  expect(triangles, 'keeps the top and side faces').toEqual(
    cubeTriangles.filter(normalsZ => normalsZ.some(z => z >= 0))
  );
  expect(cubeTriangles.length - triangles.length, 'drops two triangles').toBe(2);
  expect(
    triangles.every(normalsZ => normalsZ.some(z => z >= 0)),
    'no triangle faces down'
  ).toBe(true);
});
