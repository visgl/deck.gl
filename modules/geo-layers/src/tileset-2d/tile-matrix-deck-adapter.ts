// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Viewport} from '@deck.gl/core';
import {
  createTileMatrixTileset2DAdapter,
  type TileMatrixSelectionGrid,
  type TileMatrixTileset2DAdapterOptions,
  type TileMatrixViewFrame
} from '@loaders.gl/tiles/tileset-2d';
import {selectTileMatrix} from '@math.gl/geospatial/tiles';
import type {Tileset2DTileContext, Tileset2DAdapter} from './adapter';

/** Configuration for selecting a native tile matrix from a Deck viewport. */
export type TileMatrixDeckAdapterOptions = TileMatrixTileset2DAdapterOptions & {
  /** Converts the viewport to native grid coordinates and units per pixel. */
  getViewFrame: (viewport: Viewport) => TileMatrixViewFrame;
};

/** Uses loaders.gl tile matrix selection and identity with a caller-provided Deck frame conversion. */
export function createTileMatrixDeckAdapter(
  grid: TileMatrixSelectionGrid,
  {getViewFrame, ...options}: TileMatrixDeckAdapterOptions
): Tileset2DAdapter<Viewport> {
  const adapter = createTileMatrixTileset2DAdapter(grid, options);
  const matrixSet = grid.tileMatrixSet!;
  const ranked = [...matrixSet.matrices].sort((a, b) => b.resolution - a.resolution);
  // Native bounds, metadata and outlines depend on the index alone. Only convert a
  // viewport if a loaders.gl hook actually reads its frame.
  function tileContext(context: Tileset2DTileContext<Viewport>) {
    return {
      tileSize: context.tileSize,
      get viewState() {
        return getViewFrame(context.viewState);
      }
    };
  }
  return {
    ...adapter,
    getTileIndices: context => {
      const {viewState, visibleMinZoom, visibleMaxZoom} = context;
      if (
        (visibleMinZoom != null && viewState.zoom < visibleMinZoom) ||
        (visibleMaxZoom != null && viewState.zoom > visibleMaxZoom)
      ) {
        return [];
      }
      const frame = getViewFrame(viewState);
      if (!context.extent && context.minZoom != null && context.minZoom > 0) {
        const matrix = selectTileMatrix(
          matrixSet,
          frame.resolution / 2 ** (context.zoomOffset ?? 0)
        );
        if (!matrix || ranked.indexOf(matrix) < Math.ceil(context.minZoom)) return [];
      }
      return adapter.getTileIndices({...context, viewState: frame});
    },
    getTileBoundingBox: (context, index) => adapter.getTileBoundingBox(tileContext(context), index),
    getTileMetadata: (context, index) =>
      adapter.getTileMetadata?.(tileContext(context), index) ?? {},
    getTileOutline: (context, index) =>
      adapter.getTileOutline?.(tileContext(context), index) ?? null
  };
}
