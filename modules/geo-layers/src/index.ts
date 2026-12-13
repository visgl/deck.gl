// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* eslint-disable max-len */

import type {Viewport} from '@deck.gl/core';
import type {TileLoadProps, Tileset2DProps} from './tileset-2d/index';

export {default as A5Layer} from './a5-layer/a5-layer';
export {WMSLayer as _WMSLayer} from './wms-layer/wms-layer';
export {default as GreatCircleLayer} from './great-circle-layer/great-circle-layer';
export {default as S2Layer} from './s2-layer/s2-layer';
export {default as QuadkeyLayer} from './quadkey-layer/quadkey-layer';
export {default as TileLayer} from './tile-layer/tile-layer';
export {default as TripsLayer} from './trips-layer/trips-layer';
export {default as H3ClusterLayer} from './h3-layers/h3-cluster-layer';
export {default as H3HexagonLayer} from './h3-layers/h3-hexagon-layer';
export {default as Tile3DLayer} from './tile-3d-layer/tile-3d-layer';
export {default as TerrainLayer} from './terrain-layer/terrain-layer';
export {default as MVTLayer} from './mvt-layer/mvt-layer';
export {Tile2DLayer as _Tile2DLayer} from './tile-2d-layer/tile-2d-layer';
export {MVT2DLayer as _MVT2DLayer} from './mvt-2d-layer/mvt-2d-layer';
export {default as GeohashLayer} from './geohash-layer/geohash-layer';

export {default as _GeoCellLayer} from './geo-cell-layer/GeoCellLayer';

// Types
export type {A5LayerProps} from './a5-layer/a5-layer';
export type {WMSLayerProps} from './wms-layer/wms-layer';
export type {H3ClusterLayerProps} from './h3-layers/h3-cluster-layer';
export type {H3HexagonLayerProps} from './h3-layers/h3-hexagon-layer';
export type {GreatCircleLayerProps} from './great-circle-layer/great-circle-layer';
export type {S2LayerProps} from './s2-layer/s2-layer';
export type {TileLayerProps, TileLayerPickingInfo} from './tile-layer/tile-layer';
export type {TripsLayerProps} from './trips-layer/trips-layer';
export type {QuadkeyLayerProps} from './quadkey-layer/quadkey-layer';
export type {TerrainLayerProps} from './terrain-layer/terrain-layer';
export type {Tile3DLayerProps} from './tile-3d-layer/tile-3d-layer';
export type {MVTLayerProps, MVTLayerPickingInfo} from './mvt-layer/mvt-layer';
export type {Tile2DLayerProps, Tile2DLayerPickingInfo} from './tile-2d-layer/tile-2d-layer';
export type {MVT2DData, MVT2DLayerProps} from './mvt-2d-layer/mvt-2d-layer';
export type {GeoCellLayerProps as _GeoCellLayerProps} from './geo-cell-layer/GeoCellLayer';
export type {GeohashLayerProps} from './geohash-layer/geohash-layer';

// Tileset2D

export {createTileMatrixDeckAdapter as _createTileMatrixDeckAdapter} from './tileset-2d/tile-matrix-deck-adapter';
export type {TileMatrixDeckAdapterOptions} from './tileset-2d/tile-matrix-deck-adapter';

export type {GeoBoundingBox, NonGeoBoundingBox} from './tileset-2d/index';
/** @deprecated Use TileLoadProps. */
export type _TileLoadProps = TileLoadProps;
export type {TileLoadProps} from './tileset-2d/index';
/** @deprecated Use Tileset2DProps. */
export type _Tileset2DProps<DataT = any, ViewStateT = Viewport> = Tileset2DProps<DataT, ViewStateT>;
export type {
  RefinementStrategy,
  LODStrategy,
  Tileset2DAdapter,
  Tileset2DListener,
  Tileset2DProps,
  Tileset2DTileContext,
  Tileset2DTraversalContext
} from './tileset-2d/index';

export {getURLFromTemplate as _getURLFromTemplate} from './tileset-2d/index';
export {/** @deprecated Use Tileset2D. */ Tileset2D as _Tileset2D} from './tileset-2d/index';
export {
  /** @deprecated Use Tile2DHeader. */ Tile2DHeader as _Tile2DHeader
} from './tileset-2d/index';
export {Tileset2D} from './tileset-2d/index';
export {Tile2DHeader} from './tileset-2d/index';
export {tile2DDeckAdapter} from './tileset-2d/deck-tileset-adapter';

export {Tile2DView as _Tile2DView} from './tileset-2d/tile-2d-view';
export {TileFrameBudget as _TileFrameBudget} from './tile-layer/tile-frame-budget';
export {urlType as _tileURLType} from './tileset-2d/index';
export type {URLTemplate as _TileURLTemplate} from './tileset-2d/utils';
export {STRATEGY_DEFAULT as _TILE_REFINEMENT_DEFAULT} from './tileset-2d/index';
export type {ZRange as _TileZRange} from './tileset-2d/index';
