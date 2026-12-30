// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Type} from 'apache-arrow';
import {isArrowVector} from './upstream-math/is-arrow-vector';

/**
 * Adapts Arrow cells to the values expected by row accessor consumers. Lists become nested arrays.
 * Arrow reads 64-bit integers as BigInt, which attributes treat as missing, so they become numbers.
 */
export function readAccessorValue(value: unknown, color = false): unknown {
  // Most cells are plain numbers. Return them before the Arrow vector check.
  if (typeof value === 'number') {
    return value;
  }
  if (isArrowVector(value)) {
    /** Lists of color tuples keep their per-vertex structure. */
    const typeId = value.type.typeId;
    if (color && (typeId === (2 satisfies Type.Int) || typeId === (3 satisfies Type.Float))) {
      /** Floating-point channels use normalized values; integer channels use bytes. */
      const scale = typeId === (3 satisfies Type.Float) ? 255 : 1;
      return Uint8ClampedArray.from(
        {length: value.length},
        (_, index) => Number(value.get(index)) * scale
      );
    }
    return Array.from({length: value.length}, (_, index) =>
      readAccessorValue(value.get(index), color)
    );
  }
  return typeof value === 'bigint' ? Number(value) : value;
}
