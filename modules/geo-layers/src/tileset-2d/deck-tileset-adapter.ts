// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Viewport} from '@deck.gl/core';
import {Matrix4} from '@math.gl/core/matrix';
import type {Tileset2DAdapter} from '@loaders.gl/tiles/tileset-2d';
import {getTileIndices, tileToBoundingBox} from './utils';

export {getCullBounds, transformBox} from './utils';

/** Standard viewport adapter using the same traversal as the compatibility layers. */
export const tile2DDeckAdapter: Tileset2DAdapter<Viewport> = {
  getTileIndices: ({viewState, modelMatrix, modelMatrixInverse, ...options}) =>
    getTileIndices({
      ...options,
      viewport: viewState,
      zRange: options.zRange || null,
      extent: options.extent || undefined,
      modelMatrix: asMatrix4(modelMatrix),
      modelMatrixInverse: asMatrix4(modelMatrixInverse)
    }),
  getTileBoundingBox: ({viewState, tileSize}, {x, y, z}) =>
    tileToBoundingBox(viewState, x, y, z, tileSize)
};

/** Preserve view-owned matrices and normalize arrays supplied by other consumers. */
function asMatrix4(matrix?: readonly number[] | null): Matrix4 | undefined {
  if (!matrix) return undefined;
  return matrix instanceof Matrix4 ? matrix : new Matrix4([...matrix]);
}
