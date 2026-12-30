// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {DataType, Precision, Vector} from 'apache-arrow';
import {GPUVector} from '@luma.gl/graph/api';
import type {PreparedArrowColumnGPUVector} from '@luma.gl/graph/arrow';
import type {ArrowConverter, ArrowConverterOptions} from './upstream-luma/arrow-converter';

/** A column's source chunks and the conversion handles that own its GPU allocations. */
export type PreparedArrowColumn = {
  /** Immutable Arrow chunks used to identify an unchanged prefix. */
  source: Vector;
  /** Converted values; combined vectors borrow chunks owned by resources. */
  vector: GPUVector;
  /** Low float32 position components sharing the same chunk boundaries. */
  residualVector?: GPUVector;
  /** Conversion handles that own allocations and transfer only on commit. */
  resources: PreparedArrowColumnGPUVector[];
  /** Source-coordinate bounds, extended from appended positions only. */
  bounds?: [number[], number[]];
};

/**
 * Converts only new chunks when the source retains an unchanged prefix. Returned vectors
 * borrow their chunks; the caller transfers resource ownership after committing the update.
 */
export async function appendArrowColumn(
  converter: ArrowConverter,
  source: Vector,
  options: ArrowConverterOptions,
  own: (resource: PreparedArrowColumnGPUVector) => void,
  previous?: PreparedArrowColumn
): Promise<PreparedArrowColumn> {
  const reuse =
    previous &&
    previous.source.data.length <= source.data.length &&
    previous.source.data.every((chunk, index) => source.data[index] === chunk);
  if (reuse && previous.source.data.length === source.data.length) {
    return previous;
  }
  const input = reuse ? new Vector(source.data.slice(previous.source.data.length)) : source;
  let bounds: [number[], number[]] | undefined =
    reuse && previous.bounds ? [[...previous.bounds[0]], [...previous.bounds[1]]] : undefined;
  // Reading bounds up front leaves the conversion without a row callback, so it can copy storage.
  const measured =
    options.semantic === 'position' && !options.transform ? extendBounds(input, bounds) : undefined;
  bounds = measured ?? bounds;
  const result = await converter.convert(input, {
    ...options,
    // A transform always produces low parts, so request them when there is none.
    ...(measured && {fp64: true}),
    ...(!measured &&
      options.semantic === 'position' && {
        transform: value => {
          bounds ??= [
            [Infinity, Infinity, Infinity],
            [-Infinity, -Infinity, -Infinity]
          ];
          for (let index = 0; index < 3; index++) {
            const coordinate = value[index] ?? 0;
            bounds[0][index] = Math.min(bounds[0][index], coordinate);
            bounds[1][index] = Math.max(bounds[1][index], coordinate);
          }
          return options.transform ? options.transform(value) : value;
        }
      })
  });
  own(result);
  if (!reuse) {
    return {source, ...result, bounds, resources: [result]};
  }
  return {
    source,
    bounds,
    vector: joinVectors(previous.vector, result.vector),
    residualVector:
      previous.residualVector && result.residualVector
        ? joinVectors(previous.residualVector, result.residualVector)
        : result.residualVector,
    resources: [...previous.resources, result]
  };
}

/** Extends bounds from packed coordinates, or returns undefined when rows need decoding. */
function extendBounds(
  vector: Vector,
  bounds?: [number[], number[]]
): [number[], number[]] | undefined {
  const {type} = vector;
  if (!DataType.isFixedSizeList(type) || vector.length === 0) return undefined;
  const itemType = type.children[0].type;
  if (!DataType.isFloat(itemType) || itemType.precision === Precision.HALF) return undefined;
  if (vector.data.some(data => data.nullCount > 0 || data.children[0].nullCount > 0))
    return undefined;
  const width = type.listSize;
  const minimum = bounds ? [...bounds[0]] : [Infinity, Infinity, Infinity];
  const maximum = bounds ? [...bounds[1]] : [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < 3; index++) {
    let low = minimum[index];
    let high = maximum[index];
    if (index >= width) {
      low = Math.min(low, 0);
      high = Math.max(high, 0);
    } else {
      for (const data of vector.data) {
        const values = data.children[0].values as Float64Array;
        for (let row = 0, offset = index; row < data.length; row++, offset += width) {
          low = Math.min(low, values[offset]);
          high = Math.max(high, values[offset]);
        }
      }
    }
    minimum[index] = low;
    maximum[index] = high;
  }
  return [minimum, maximum];
}

/** Groups existing allocations without copying them or acquiring buffer ownership. */
function joinVectors(previous: GPUVector, next: GPUVector): GPUVector {
  return new GPUVector({
    type: 'data',
    name: next.name,
    format: next.format,
    data: [...previous.data, ...next.data],
    byteStride: next.byteStride,
    rowByteLength: next.rowByteLength,
    ownsData: false
  });
}
