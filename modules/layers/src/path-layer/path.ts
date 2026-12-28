// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {cutPolylineByGrid, cutPolylineByMercatorBounds} from '@math.gl/geometry/polygon';

import type {NumericArray} from '@math.gl/core/matrix';
import type {Position} from '@deck.gl/core';

/**
 * A path as an array of points. Each point is a `Position` or any array of numbers,
 * so plain `number[][]` data (e.g. parsed JSON) is accepted without casting.
 * Read-only arrays are accepted because paths are never mutated.
 */
export type NestedPathGeometry = ReadonlyArray<Position | Readonly<number[]>>;
/** A path as a flat array of coordinates, in the shape of `[x0, y0, z0, x1, y1, z1, ...]` */
export type FlatPathGeometry = NumericArray;
/** Any path format accepted by `PathLayer`'s `getPath` accessor */
export type PathGeometry = NestedPathGeometry | FlatPathGeometry;
/** A flat path, or a list of flat paths when the input was cut into several parts */
export type NormalizedPathGeometry = FlatPathGeometry[] | FlatPathGeometry;

/**
 * Flattens a nested path object
 * Cut the feature if needed (globe projection, wrap longitude, etc.)
 * Returns a flat array of path positions, or a list of flat arrays representing multiple paths
 */
export function normalizePath(
  path: PathGeometry,
  size: number,
  gridResolution?: number,
  wrapLongitude?: boolean
): NormalizedPathGeometry {
  let flatPath: NumericArray;
  if (Array.isArray(path[0])) {
    const length = path.length * size;
    flatPath = new Array(length);
    for (let i = 0; i < path.length; i++) {
      for (let j = 0; j < size; j++) {
        flatPath[i * size + j] = path[i][j] || 0;
      }
    }
  } else {
    flatPath = path as NumericArray;
  }
  if (gridResolution) {
    return cutPolylineByGrid(flatPath, {size, gridResolution}) as
      | FlatPathGeometry
      | FlatPathGeometry[];
  }
  if (wrapLongitude) {
    return cutPolylineByMercatorBounds(flatPath, {size}) as FlatPathGeometry[];
  }
  return flatPath;
}
