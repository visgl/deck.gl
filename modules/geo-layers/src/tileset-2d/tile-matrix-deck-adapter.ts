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
import type {Tileset2DAdapter} from './adapter';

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
    getTileBoundingBox: ({viewState, tileSize}, index) =>
      adapter.getTileBoundingBox({viewState: getViewFrame(viewState), tileSize}, index),
    getTileMetadata: ({viewState, tileSize}, index) =>
      adapter.getTileMetadata?.({viewState: getViewFrame(viewState), tileSize}, index) ?? {}
  };
}
