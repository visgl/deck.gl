// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Matrix4} from '@math.gl/core/matrix';
import type {Bounds, TileBoundingBox, TileIndex, ZRange} from './types';

/** Traversal inputs required by a {@link Tileset2DAdapter}. */
export type Tileset2DTraversalContext<ViewStateT> = {
  /** Consumer-defined view state used by the adapter. */
  viewState: ViewStateT;
  /** Tile size in pixels. */
  tileSize: number;
  /** Bounding box limiting tile generation. */
  extent?: Bounds | null;
  /** Minimum zoom level to request. */
  minZoom?: number;
  /** Maximum zoom level to request. */
  maxZoom?: number;
  /** Integer zoom offset applied during tile selection. */
  zoomOffset?: number;
  /** Minimum viewport zoom at which tiles are visible. */
  visibleMinZoom?: number | null;
  /** Maximum viewport zoom at which tiles are visible. */
  visibleMaxZoom?: number | null;
  /** Elevation range used during geospatial tile selection. */
  zRange?: ZRange | null;
  /** Optional model matrix applied by the surrounding layer stack. */
  modelMatrix?: Matrix4 | null;
  /** Inverse of the current model matrix. */
  modelMatrixInverse?: Matrix4 | null;
};

/** Minimal tile metadata inputs required by a {@link Tileset2DAdapter}. */
export type Tileset2DTileContext<ViewStateT> = {
  /** Consumer-defined view state used by the adapter. */
  viewState: ViewStateT;
  /** Tile size in pixels. */
  tileSize: number;
};

/** Adapter used by {@link Tileset2D} to compute traversal and tile bounds without depending on a specific viewport implementation. */
export type Tileset2DAdapter<ViewStateT> = {
  /** Whether source metadata bounds use the same coordinates as traversal. Defaults to true. */
  useSourceExtent?: boolean;
  /** Validates an explicit extent in adapter coordinates. */
  validateExtent?: (extent: readonly number[]) => void;
  /** Normalizes source coordinates before lookup or loading. */
  resolveTileIndex?: (index: TileIndex) => TileIndex;
  /** Returns a source-scoped cache key. */
  getTileId?: (index: TileIndex) => string;
  /** Returns the next coarser tile, or null at the root or outside coverage. */
  getParentIndex?: (index: TileIndex) => TileIndex | null;
  /** Returns native matrix metadata for the tile and its source request. */
  getTileMetadata?: (
    context: Tileset2DTileContext<ViewStateT>,
    index: TileIndex
  ) => Record<string, unknown>;
  /** Approximate longitude/latitude ring used to prioritize requests in geographic views. */
  getTileOutline?: (
    context: Tileset2DTileContext<ViewStateT>,
    index: TileIndex
  ) => number[][] | null;
  /** Returns tile indices that should be selected for one traversal context. */
  getTileIndices: (context: Tileset2DTraversalContext<ViewStateT>) => TileIndex[];
  /** Returns the structured bounding box for one tile index. */
  getTileBoundingBox: (
    context: Tileset2DTileContext<ViewStateT>,
    index: TileIndex
  ) => TileBoundingBox;
};
