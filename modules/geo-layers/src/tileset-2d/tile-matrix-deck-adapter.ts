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
import type {Tileset2DTileContext, Tileset2DAdapter} from '@loaders.gl/tiles/tileset-2d';

/** Configuration for selecting a native tile matrix from a Deck viewport. */
export type TileMatrixDeckAdapterOptions = Omit<TileMatrixTileset2DAdapterOptions, 'underzoom'> & {
  /** Converts the viewport to native grid coordinates and units per pixel. */
  getViewFrame: (viewport: Viewport) => TileMatrixViewFrame;
};

/** Uses loaders.gl tile matrix selection and identity with a caller-provided Deck frame conversion. */
export function createTileMatrixDeckAdapter(
  grid: TileMatrixSelectionGrid,
  {getViewFrame, ...options}: TileMatrixDeckAdapterOptions
): Tileset2DAdapter<Viewport> {
  const adapter = createTileMatrixTileset2DAdapter(grid, {...options, underzoom: 'skip'});
  /** Supplies the native tile context to loaders.gl metadata and bounds hooks. */
  function tileContext(context: Tileset2DTileContext<Viewport>) {
    return {
      tileSize: context.tileSize,
      /** Converts the viewport only when the hook requests its native frame. */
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
      return adapter.getTileIndices({...context, viewState: getViewFrame(viewState)});
    },
    getTileBoundingBox: (context, index) => adapter.getTileBoundingBox(tileContext(context), index),
    getTileMetadata: (context, index) =>
      adapter.getTileMetadata?.(tileContext(context), index) ?? {},
    getTileOutline: (context, index) =>
      adapter.getTileOutline?.(tileContext(context), index) ?? null,
    getTileCullBoundingBox: (context, index) =>
      adapter.getTileCullBoundingBox?.(tileContext(context), index) ?? null
  };
}
