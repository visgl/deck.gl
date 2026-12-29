// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {floatEquals, vecEquals} from '../../../utils/utils';
import {getFrustumPlanes, toDoublePrecisionArray} from '@deck.gl/core/utils/math-utils';
import {equals, Matrix4} from '@math.gl/core/matrix';

const ROOT2 = 0.7071;

const EXPECTED_PLANES = {
  near: {
    distance: 0,
    normal: [0, 0, 1]
  },
  far: {
    distance: 9,
    normal: [0, 0, -1]
  },
  left: {
    distance: ROOT2,
    normal: [-ROOT2, 0, ROOT2]
  },
  right: {
    distance: ROOT2,
    normal: [ROOT2, 0, ROOT2]
  },
  top: {
    distance: ROOT2,
    normal: [0, ROOT2, ROOT2]
  },
  bottom: {
    distance: ROOT2,
    normal: [0, -ROOT2, ROOT2]
  }
};

// Test a simple frustum with all planes
// at 45 degree angles
test('getFrustumPlanes#tests', () => {
  const viewMatrix = new Matrix4().lookAt({eye: [0, 0, 1], center: [0, 0, 0], up: [0, 1, 0]});
  const viewProjMatrix = new Matrix4()
    .perspective({
      fovy: Math.PI / 2,
      aspect: 1,
      near: 1,
      far: 10
    })
    .multiplyRight(viewMatrix);
  const planes = getFrustumPlanes(viewProjMatrix);

  for (const plane in planes) {
    const calculated = planes[plane];
    const expected = EXPECTED_PLANES[plane];
    expect(floatEquals(calculated.distance, expected.distance), 'distance is equal').toBeTruthy();
    expect(vecEquals(calculated.normal, expected.normal), 'normal is equal').toBeTruthy();
  }
});

function fromDoublePrecisionArray(array, size) {
  const result = [];
  let i = 0;
  while (i < array.length) {
    result.push(array[i] + array[i + size]);
    i++;
    if (i % size === 0) {
      i += size;
    }
  }
  return result;
}

test('toDoublePrecisionArray', () => {
  const array = Array.from({length: 10}, (d, i) => i + Math.PI);
  let array64 = toDoublePrecisionArray(array, {size: 2});
  expect(array64 instanceof Float32Array, 'returns correct type').toBeTruthy();
  expect(array64.length, 'returns correct length').toBe(20);
  expect(equals(fromDoublePrecisionArray(array64, 2), array), 'array reconstructs ok').toBeTruthy();

  array64 = toDoublePrecisionArray(array, {size: 2, startIndex: 4, endIndex: 8});
  expect(array64 instanceof Float32Array, 'returns correct type').toBeTruthy();
  expect(array64.length, 'returns correct length').toBe(8);
  expect(
    equals(fromDoublePrecisionArray(array64, 2), array.slice(4, 8)),
    'array reconstructs ok'
  ).toBeTruthy();
});

// Copy of the general loop that toDoublePrecisionArray used before the size 2 and size 3 paths.
// The exactness test compares the current output with this reference, bit for bit.
function toDoublePrecisionArrayReference(
  typedArray: Float64Array,
  options: {size?: number; startIndex?: number; endIndex?: number}
): Float32Array {
  const {size = 1, startIndex = 0} = options;
  const endIndex = options.endIndex !== undefined ? options.endIndex : typedArray.length;
  const count = (endIndex - startIndex) / size;
  const target = new Float32Array((Math.ceil(count) + 1) * size * 2);
  let sourceIndex = startIndex;
  let targetIndex = 0;
  while (sourceIndex < endIndex) {
    for (let j = 0; j < size; j++) {
      const value = typedArray[sourceIndex++];
      target[targetIndex + j] = value;
      target[targetIndex + j + size] = value - Math.fround(value);
    }
    targetIndex += size * 2;
  }
  return target.subarray(0, count * size * 2);
}

const EDGE_VALUES = [
  0,
  -0,
  1,
  -1,
  Math.PI,
  11.576 + 1e-9,
  48.137 - 1e-10,
  NaN,
  Infinity,
  -Infinity,
  1e-40, // float32 subnormal
  -1e-45,
  5e-324, // float64 subnormal
  -1e-300,
  3.4028234663852886e38, // float32 max
  3.5e38, // float32 overflow
  -3.5e38,
  1.7976931348623157e308,
  Number.MIN_VALUE,
  2 ** 53 + 2,
  -123456789.123456789,
  6378137.000000001
];

function makeInput(length: number): Float64Array {
  const array = new Float64Array(length);
  for (let i = 0; i < length; i++) {
    array[i] =
      i < EDGE_VALUES.length * 2
        ? EDGE_VALUES[i % EDGE_VALUES.length]
        : ((i * 7919.123456789) % 360) - 180 + i * 1e-11;
  }
  return array;
}

function expectSameBits(actual: Float32Array, expected: Float32Array, message: string): void {
  expect(actual.length, `${message}: length`).toBe(expected.length);
  const actualBits = new Uint32Array(actual.buffer, actual.byteOffset, actual.length);
  const expectedBits = new Uint32Array(expected.buffer, expected.byteOffset, expected.length);
  let firstMismatch = -1;
  for (let i = 0; i < expectedBits.length; i++) {
    if (actualBits[i] !== expectedBits[i]) {
      firstMismatch = i;
      break;
    }
  }
  expect(firstMismatch, `${message}: first word that differs`).toBe(-1);
}

test('toDoublePrecisionArray#matches the general loop bit for bit', () => {
  for (const size of [1, 2, 3, 4]) {
    const vertexCount = 37;
    const input = makeInput(vertexCount * size);
    const ranges: {startIndex?: number; endIndex?: number}[] = [
      {},
      {startIndex: 0, endIndex: input.length},
      {startIndex: size * 3},
      {endIndex: size * 20},
      {startIndex: size * 5, endIndex: size * 30},
      {startIndex: size * 7, endIndex: size * 7},
      {startIndex: size * 36, endIndex: size * 37}
    ];
    for (const range of ranges) {
      const options = {size, ...range};
      const expected = toDoublePrecisionArrayReference(input, options);
      const actual = toDoublePrecisionArray(input, options);
      expectSameBits(actual, expected, `size ${size} ${JSON.stringify(range)}`);
    }
  }
  // Default size is 1
  const input = makeInput(50);
  expectSameBits(
    toDoublePrecisionArray(input, {}),
    toDoublePrecisionArrayReference(input, {}),
    'default size'
  );
  // Plain arrays are also accepted
  const plainArray = Array.from(makeInput(30));
  for (const size of [2, 3]) {
    expectSameBits(
      toDoublePrecisionArray(plainArray as unknown as Float64Array, {size}),
      toDoublePrecisionArrayReference(plainArray as unknown as Float64Array, {size}),
      `plain array size ${size}`
    );
  }
});
