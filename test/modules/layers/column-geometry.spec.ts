// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {equals} from '@math.gl/core/matrix';

import ColumnGeometry from '@deck.gl/layers/column-layer/column-geometry';

const TEST_VERTICES = [
  [-1, -1, 0],
  [-1, 1, 0],
  [1, 1, 0],
  [1, -1, 0]
];

test('ColumnGeometry#constructor', () => {
  let geometry = new ColumnGeometry({radius: 1, height: 1, nradial: 6});
  let attributes = geometry.getAttributes();

  expect(geometry.topology, 'wireframe topology').toBe('line-list');
  expect(ArrayBuffer.isView(attributes.indices.value), 'indices generated').toBeTruthy();
  expect(ArrayBuffer.isView(attributes.POSITION.value), 'positions generated').toBeTruthy();
  expect(ArrayBuffer.isView(attributes.NORMAL.value), 'normals generated').toBeTruthy();

  geometry = new ColumnGeometry({radius: 1, height: 1, nradial: 4, vertices: TEST_VERTICES});
  attributes = geometry.getAttributes();

  expect(ArrayBuffer.isView(attributes.indices.value), 'indices generated').toBeTruthy();
  expect(ArrayBuffer.isView(attributes.POSITION.value), 'positions generated').toBeTruthy();
  expect(ArrayBuffer.isView(attributes.NORMAL.value), 'normals generated').toBeTruthy();

  expect(
    () => new ColumnGeometry({radius: 1, height: 1, nradial: 6, vertices: TEST_VERTICES}),
    'throws if not enough vertices are provided'
  ).toThrow();
});

test('ColumnGeometry#tesselation', () => {
  console.log('Regular geometry with height');
  let geometry = new ColumnGeometry({radius: 1, height: 1, nradial: 4});
  let attributes = geometry.getAttributes();

  expect(attributes.POSITION.value.length, 'POSITION has correct size').toBe((5 * 3 + 1) * 3);
  expect(attributes.NORMAL.value.length, 'NORMAL has correct size').toBe((5 * 3 + 1) * 3);
  expect(attributes.indices.value.length, 'indices has correct size').toBe(4 * 3 * 2);

  // biome-ignore format: preserve layout
  expect(equals(attributes.POSITION.value.slice(0, 3 * 8), [
    1, 0, 0.5, 1, 0, -0.5, 0, 1, 0.5, 0, 1, -0.5,
    -1, 0, 0.5, -1, 0, -0.5, 0, -1, 0.5, 0, -1, -0.5
  ]), 'positions generated').toBeTruthy();

  // biome-ignore format: preserve layout
  expect(equals(attributes.NORMAL.value.slice(0, 3 * 8), [
    1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0,
    -1, 0, 0, -1, 0, 0, 0, -1, 0, 0, -1, 0
  ]), 'normals generated').toBeTruthy();

  console.log('Custom geometry with height');
  geometry = new ColumnGeometry({radius: 1, height: 1, nradial: 4, vertices: TEST_VERTICES});
  attributes = geometry.getAttributes();

  // biome-ignore format: preserve layout
  expect(equals(attributes.POSITION.value.slice(0, 3 * 8), [
    1, -1, 0.5, 1, -1, -0.5,
    1, 1, 0.5, 1, 1, -0.5,
    -1, 1, 0.5, -1, 1, -0.5,
    -1, -1, 0.5, -1, -1, -0.5
  ]), 'positions generated').toBeTruthy();

  // biome-ignore format: preserve layout
  expect(equals(attributes.NORMAL.value.slice(0, 3 * 8), [
    1, -1, 0, 1, -1, -0,
    1, 1, 0, 1, 1, -0,
    -1, 1, 0, -1, 1, -0,
    -1, -1, 0, -1, -1, -0
  ]), 'normals generated').toBeTruthy();

  console.log('Regular geometry without height');
  geometry = new ColumnGeometry({radius: 1, height: 0, nradial: 4});
  attributes = geometry.getAttributes();

  expect(attributes.POSITION.value.length, 'POSITION has correct size').toBe(4 * 3);
  expect(attributes.NORMAL.value.length, 'NORMAL has correct size').toBe(4 * 3);
  expect(attributes.indices.value.length, 'indices has correct size').toBe(0);

  // biome-ignore format: preserve layout
  expect(equals(attributes.POSITION.value, [
    1, 0, 0,
    0, 1, 0,
    0, -1, 0,
    -1, 0, 0
  ]), 'positions generated').toBeTruthy();
});

test.each(['dome', 'cone'] as const)('ColumnGeometry#%s fits inside the elevation', cap => {
  const options = {radius: 1, height: 2, nradial: 4};
  const flat = new ColumnGeometry(options).getAttributes();
  const {POSITION, NORMAL, indices} = new ColumnGeometry({...options, cap}).getAttributes();
  // Four sides, then one strip for a cone or two strips for a dome.
  expect(POSITION.value.length / 3).toBe(cap === 'cone' ? 22 : 34);
  expect(NORMAL.value.length).toBe(POSITION.value.length);
  expect(indices.value, 'wireframe follows the sides').toEqual(flat.indices.value);

  const heights = [];
  for (let index = 0; index < POSITION.value.length; index += 3) {
    const [x, y, z] = POSITION.value.slice(index, index + 3);
    // Both vertex shaders map z from [-1, 1] to [0, getElevation * elevationScale].
    heights.push((z + 1) / 2);
    if (z === 1) {
      expect(Math.hypot(x, y), 'the apex is centered').toBeCloseTo(0);
    }
  }
  expect(Math.min(...heights)).toBe(0);
  expect(Math.max(...heights)).toBe(1);
  expect(heights[0], 'the sides reach the bottom of the cap').toBeCloseTo(2 / 3);

  const disk = new ColumnGeometry({...options, height: 0, cap}).getAttributes();
  expect(disk.POSITION.value.length, 'unextruded disks ignore caps').toBe(options.nradial * 3);
});

/** Returns the face normals of the non-degenerate triangles of a triangle strip. */
function getStripFaces(positions: ArrayLike<number>): {centroid: number[]; normal: number[]}[] {
  const vertex = (index: number) => [0, 1, 2].map(axis => positions[index * 3 + axis]);
  const faces: {centroid: number[]; normal: number[]}[] = [];
  for (let k = 0; k + 2 < positions.length / 3; k++) {
    // Odd triangles of a strip swap their first two vertices to keep the winding
    const [a, b, c] = (k % 2 ? [k + 1, k, k + 2] : [k, k + 1, k + 2]).map(vertex);
    const ab = [0, 1, 2].map(axis => b[axis] - a[axis]);
    const ac = [0, 1, 2].map(axis => c[axis] - a[axis]);
    const normal = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0]
    ];
    if (Math.hypot(...normal) > 1e-9) {
      faces.push({centroid: [0, 1, 2].map(axis => (a[axis] + b[axis] + c[axis]) / 3), normal});
    }
  }
  return faces;
}

test('ColumnGeometry#cap winding faces outward', () => {
  for (const cap of ['flat', 'dome', 'cone'] as const) {
    for (const options of [{nradial: 4}, {nradial: 12}, {nradial: 4, vertices: TEST_VERTICES}]) {
      const geometry = new ColumnGeometry({radius: 1, height: 1, ...options, cap});
      const faces = getStripFaces(geometry.getAttributes().POSITION.value);
      // The column is convex around the origin, so outward faces point away from it
      const inward = faces.filter(
        ({centroid, normal}) =>
          centroid[0] * normal[0] + centroid[1] * normal[1] + centroid[2] * normal[2] <= 0
      );
      expect(inward, `${cap} cap ${JSON.stringify(options)} has no inward triangles`).toHaveLength(
        0
      );
    }
  }
});

test.each(['dome', 'cone'] as const)('ColumnGeometry#%s normals follow the cap slope', cap => {
  const nradial = 4;
  const geometry = new ColumnGeometry({radius: 1, height: 2, nradial, cap});
  const {POSITION, NORMAL} = geometry.getAttributes();
  const capStart = (nradial + 1) * 2 + 2;
  const capHeight = 2 / 3;
  for (let index = capStart; index < POSITION.value.length / 3; index++) {
    const [x, y, z] = POSITION.value.slice(index * 3, index * 3 + 3);
    const [nx, ny, nz] = NORMAL.value.slice(index * 3, index * 3 + 3);
    expect(Math.hypot(nx, ny, nz), 'unit normal').toBeCloseTo(1);
    if (cap === 'cone') {
      // A straight side runs one radius inward and one cap height up.
      expect(Math.hypot(nx, ny)).toBeCloseTo(nz * capHeight);
    } else {
      // The ellipsoid's gradient scales its vertical component by the inverse squared height.
      const dz = (z - (1 - capHeight)) / (capHeight * capHeight);
      expect(nx * x + ny * y + nz * dz).toBeCloseTo(Math.hypot(x, y, dz));
    }
  }
});
