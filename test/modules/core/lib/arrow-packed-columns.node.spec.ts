// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {
  Field,
  FixedSizeList,
  Float32,
  Float64,
  Int32,
  Int64,
  Table,
  Uint8,
  Vector,
  vectorFromArray
} from 'apache-arrow';
import {NullDevice} from '@luma.gl/core/test-utils';
import {evaluateAccessorQueries} from '../../../../modules/core/src/arrow/accessor-queries';
import {appendArrowColumn} from '../../../../modules/core/src/arrow/append-arrow-column';
import {ArrowConverter} from '../../../../modules/core/src/arrow/upstream-luma/arrow-converter';

/** Evaluates one accessor expression against a table. */
function evaluate(table: Table, expression: string): Vector {
  const {table: result} = evaluateAccessorQueries(table, {value: expression}, undefined);
  return result.getChild('value')!;
}

/** Reads list rows as plain arrays, keeping null rows. */
function readRows(vector: Vector): (number[] | null)[] {
  return Array.from(vector, row => row && Array.from(row as Iterable<number>));
}

const TABLE = new Table({
  x: vectorFromArray([0.1, 1.1, 2.1, 3.1, 4.1], new Float64()),
  y: vectorFromArray([10, 11, 12, 13, 14], new Int32()),
  red: vectorFromArray([-1, 0, 0.5, 1, 2], new Float32()),
  partial: vectorFromArray([0, 1, null, 3, 4], new Float64()),
  invalid: vectorFromArray([0, 1, 2, NaN, 4], new Float64()),
  big: vectorFromArray([0n, 1n, 2n, 3n, 4n], new Int64())
});

test('typed constructors read null-free columns without decoding rows', () => {
  const readRow = vi.spyOn(Vector.prototype, 'get');
  const positions = evaluate(TABLE, 'FLOAT64x2(x, y)');
  expect(readRow).not.toHaveBeenCalled();
  readRow.mockRestore();
  expect(readRows(positions)).toEqual([
    [0.1, 10],
    [1.1, 11],
    [2.1, 12],
    [3.1, 13],
    [4.1, 14]
  ]);
});

test('typed constructors keep types, slices and batches', () => {
  const batches = new Table([...TABLE.slice(1, 3).batches, ...TABLE.slice(4).batches]);
  const positions = evaluate(batches, 'FLOAT64x2(x, y)');
  expect(positions.data.map(chunk => chunk.length)).toEqual([2, 1]);
  expect(readRows(positions)).toEqual([
    [1.1, 11],
    [2.1, 12],
    [4.1, 14]
  ]);
  // The packed column has the same type as one that decodes rows for its nulls.
  const decoded = evaluate(batches, 'FLOAT64x2(x, partial)');
  expect(String(positions.type)).toBe(String(decoded.type));
  expect(positions.type.children[0].nullable).toBe(decoded.type.children[0].nullable);
  expect(readRows(decoded)[1]).toBeNull();
});

test('typed color constructors clamp and round packed channels', () => {
  const colors = evaluate(TABLE, 'RGBA8(red, red, red, 1)');
  expect(colors.type.children[0].type).toBeInstanceOf(Uint8);
  expect(readRows(colors).map(row => row![0])).toEqual([0, 0, 128, 255, 255]);
  expect(readRows(colors).every(row => row![3] === 255)).toBe(true);
});

test('typed constructors still reject non-finite and 64-bit integer channels', () => {
  expect(() => evaluate(TABLE, 'FLOAT64x2(x, invalid)')).toThrow('finite numeric channels (row 3)');
  expect(() => evaluate(TABLE, 'FLOAT64x2(x, big)')).toThrow('finite numeric channels (row 0)');
});

test.each([2, 3])('position bounds of %s-component columns extend on append', async width => {
  const device = new NullDevice({});
  const converter = new ArrowConverter(device);
  const type = new FixedSizeList(width, new Field('item', new Float64(), true));
  const [first, second] = [
    [
      [1, 5, 9],
      [-2, 6, 8]
    ],
    [[4, -7, 11]]
  ].map(rows =>
    vectorFromArray(
      rows.map(row => row.slice(0, width)),
      type
    )
  );
  const resources: {destroy: () => void}[] = [];
  const own = (resource: {destroy: () => void}) => void resources.push(resource);
  try {
    const initial = await appendArrowColumn(converter, first, {semantic: 'position'}, own);
    expect(initial.bounds).toEqual(
      width === 2
        ? [
            [-2, 5, 0],
            [1, 6, 0]
          ]
        : [
            [-2, 5, 8],
            [1, 6, 9]
          ]
    );
    expect(initial.residualVector).toBeDefined();
    const appended = await appendArrowColumn(
      converter,
      first.concat(second),
      {semantic: 'position'},
      own,
      initial
    );
    expect(appended.bounds).toEqual(
      width === 2
        ? [
            [-2, -7, 0],
            [4, 6, 0]
          ]
        : [
            [-2, -7, 8],
            [4, 6, 11]
          ]
    );
    expect(appended.residualVector?.length).toBe(3);
    // The first result keeps its own bounds.
    expect(initial.bounds![1][0]).toBe(1);
  } finally {
    for (const resource of resources) resource.destroy();
    device.destroy();
  }
});
