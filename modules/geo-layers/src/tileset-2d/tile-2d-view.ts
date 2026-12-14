// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {WebMercatorViewport, type Viewport} from '@deck.gl/core';
import {Matrix4, equals, type NumericArray} from '@math.gl/core/matrix';

import {memoize} from '../tileset-2d/memoize';
import {STRATEGY_DEFAULT, type Tile2D, type Tileset2D} from '@loaders.gl/tiles/tileset-2d';
import type {LODStrategy} from './tileset-2d';
import {getCoverageFloors} from './coverage';
import {getCullBounds, tile2DDeckAdapter, transformBox} from '../tileset-2d/deck-tileset-adapter';
import {canCullTileBoundingBox} from '../tileset-2d/utils';

import {refineTileStates} from './refinement';

/** View-specific visibility state cached per tile. */
type TileViewState = {
  /** Whether the tile was selected directly for the current viewport. */
  isSelected: boolean;
  /** Whether the tile should render in this viewport after refinement. */
  isVisible: boolean;
  /** Bit field used by refinement helpers while traversing ancestors and children. */
  state: number;
};

/** Per-viewport traversal state for the deck-facing shared tile layer. */
export class Tile2DView<DataT = any> {
  /** Unique consumer identifier used by the shared tileset cache. */
  readonly id = Symbol('tile-2d-view');

  /** Shared tileset queried by this view. */
  private _tileset: Tileset2D<DataT, Viewport>;
  /** Tiles selected during the latest traversal. */
  private _selectedTiles: Tile2D<DataT>[] | null = null;
  /** Last visible tiles, including fallback tiles outside the selection. */
  private _visibleTiles: Tile2D<DataT>[] = [];
  /** Coverage ancestors prefetched for the latest traversal, by request rank. */
  private _prefetchTiles = new Map<Tile2D<DataT>, number>();
  /** Coverage policy belongs to the view sharing this tileset. */
  private _lodStrategy: LODStrategy = 'none';
  /** Incremented whenever this view's visible tile set changes. */
  private _frameNumber = 0;
  /** Last viewport used to compute tile selection. */
  private _viewport: Viewport | null = null;
  /** Last z-range used during tile selection. */
  private _zRange: [number, number] | null = null;
  /** Last model matrix applied to tile selection. */
  private _modelMatrix = new Matrix4();
  /** Inverse of the current model matrix. */
  private _modelMatrixInverse = new Matrix4();
  /** Per-tile visibility and selection flags for this view. */
  private _state = new Map<Tile2D<DataT>, TileViewState>();
  /** Last observed traversal configuration revision. */
  private _traversalRevision = -1;

  /** Creates a viewport-specific view of a shared tileset. */
  constructor(tileset: Tileset2D<DataT, Viewport>) {
    this._tileset = tileset;
    if (!this._tileset.adapter) {
      this._tileset.setOptions({adapter: tile2DDeckAdapter});
    }
    this._tileset.attachConsumer(this.id);
  }

  /** Releases this view and detaches it from the shared tileset. */
  finalize(): void {
    this._tileset.detachConsumer(this.id);
    this._selectedTiles = null;
    this._visibleTiles = [];
    this._prefetchTiles = new Map();
    this._state.clear();
  }

  /** Tiles selected for the last viewport update. */
  get selectedTiles(): Tile2D<DataT>[] | null {
    return this._selectedTiles;
  }

  /** Indicates whether all selected tiles are fully loaded for this view. */
  get isLoaded(): boolean {
    return this._selectedTiles !== null && this._selectedTiles.every(tile => tile.isSettled);
  }

  /** Whether the selection or an invalidated fallback needs a fresh request. */
  get needsReload(): boolean {
    if (this._selectedTiles?.some(tile => tile.needsReload)) return true;
    if (this._visibleTiles.some(tile => tile.contentState === 'expired')) return true;
    for (const tile of this._prefetchTiles.keys()) {
      if (tile.contentState === 'expired') return true;
    }
    return false;
  }

  /** Updates tile selection and visibility for a viewport and returns the current frame number. */
  update(
    viewport: Viewport,
    {
      zRange,
      modelMatrix,
      preloadViewport,
      lodStrategy = 'none'
    }: {
      /** Minimum and maximum elevations considered during this view's traversal. */
      zRange: [number, number] | null;
      /** Layer-to-world transform applied only to this consumer. */
      modelMatrix: NumericArray | null;
      /**
       * Experimental. A second viewport, for example the end of a view transition, whose tiles
       * load first without being selected. Null or omitted clears the preload set.
       */
      preloadViewport?: Viewport | null;
      /** Whether this view requests ancestor placeholders. */
      lodStrategy?: LODStrategy;
    } = {zRange: null, modelMatrix: null}
  ): number {
    const modelMatrixAsMatrix4 = modelMatrix ? new Matrix4(modelMatrix) : new Matrix4();
    const isModelMatrixNew = !modelMatrixAsMatrix4.equals(this._modelMatrix);

    if (
      !this._viewport ||
      lodStrategy !== this._lodStrategy ||
      this._traversalRevision !== this._tileset.traversalRevision ||
      !viewport.equals(this._viewport) ||
      !equals(this._zRange, zRange) ||
      isModelMatrixNew
    ) {
      if (isModelMatrixNew) {
        this._modelMatrixInverse = modelMatrixAsMatrix4.clone().invert();
        this._modelMatrix = modelMatrixAsMatrix4;
      }
      this._viewport = viewport;
      this._lodStrategy = lodStrategy;
      this._traversalRevision = this._tileset.traversalRevision;
      this._zRange = zRange;
      const tileIndices = this._tileset.getTileIndices({
        viewState: viewport,
        maxZoom: this._tileset.maxZoom,
        minZoom: this._tileset.minZoom,
        zRange,
        modelMatrix: this._modelMatrix,
        modelMatrixInverse: this._modelMatrixInverse
      });
      this._selectedTiles = tileIndices.map(index => this._tileset.getTile(index, true));
      this._prefetchTiles = this._getCoverageTiles(viewport, this._selectedTiles);
      this._tileset.prepareTiles();
    } else if (this.needsReload) {
      for (const tile of this._visibleTiles) {
        if (tile.contentState === 'expired') this._tileset.getTile(tile.index, true);
      }
      this._selectedTiles = (this._selectedTiles || []).map(tile =>
        this._tileset.getTile(tile.index, true)
      );
      this._prefetchTiles = this._getCoverageTiles(viewport, this._selectedTiles);
      this._tileset.prepareTiles();
    }

    const changed = this._updateTileStates();
    const preloadIndices = preloadViewport
      ? this._tileset.getPreloadIndices({
          viewState: preloadViewport,
          maxZoom: this._tileset.maxZoom,
          minZoom: this._tileset.minZoom,
          zRange,
          modelMatrix: this._modelMatrix,
          modelMatrixInverse: this._modelMatrixInverse
        })
      : [];
    this._visibleTiles = this._getVisibleTiles();
    this._tileset.updateConsumer(this.id, this._selectedTiles || [], this._visibleTiles, {
      coverageTiles: this._prefetchTiles,
      preloadIndices
    });

    if (changed) {
      this._frameNumber++;
    }
    return this._frameNumber;
  }

  /** Let the viewport choose the levels and the tileset resolve and rank ancestors. */
  private _getCoverageTiles(viewport: Viewport, selected: Tile2D<DataT>[]) {
    return this._lodStrategy === 'coverage'
      ? this._tileset.getCoverageTiles(selected, getCoverageFloors(viewport, this._tileset.minZoom))
      : new Map<Tile2D<DataT>, number>();
  }

  /** Tests whether a tile should render in the current viewport and culling rectangle. */
  isTileVisible(
    tile: Tile2D<DataT>,
    cullRect?: {
      /** Horizontal screen-space origin. */
      x: number;
      /** Vertical screen-space origin. */
      y: number;
      /** Screen-space width in pixels. */
      width: number;
      /** Screen-space height in pixels. */
      height: number;
    },
    modelMatrix?: Matrix4 | null
  ): boolean {
    const state = this._state.get(tile);
    if (!state?.isVisible) {
      return false;
    }

    if (!cullRect || !this._viewport) return true;
    // A projected tile's native bounds may be in meters. Only use a conservative
    // geographic box where the pick rectangle also has conservative geographic bounds.
    const geographicBox =
      this._viewport instanceof WebMercatorViewport ? tile.cullBoundingBox : null;
    // A tile with a conservative box that this view cannot use is kept: its plain bbox
    // can miss the tile, for example near a pole in GlobeView.
    if (
      !geographicBox &&
      (tile.cullBoundingBox || !canCullTileBoundingBox(this._viewport, tile.bbox))
    ) {
      return true;
    }
    const boundsArr = this._getCullBounds({
      viewport: this._viewport,
      z: this._zRange,
      cullRect
    });
    if (geographicBox) {
      const {west, east, south, north} = geographicBox;
      if (![west, east, south, north].every(Number.isFinite)) return true;
      const right = east < west ? east + 360 : east;
      return boundsArr.some(([minX, minY, maxX, maxY]) => {
        if (south >= maxY || north <= minY) return false;
        // Use the first world copy whose eastern edge reaches the pick rectangle.
        const shift = 360 * Math.ceil((minX - right) / 360);
        return west + shift <= maxX;
      });
    }
    return boundsArr.some(bounds => this._tileOverlapsBounds(tile, bounds, modelMatrix));
  }

  /** Collects tiles currently marked visible for this view. */
  private _getVisibleTiles(): Tile2D<DataT>[] {
    const result: Tile2D<DataT>[] = [];
    for (const tile of this._tileset.tiles) {
      if (this._state.get(tile)?.isVisible) {
        result.push(tile);
      }
    }
    return result;
  }

  /** Memoized screen-space culling bounds helper. */
  private _getCullBounds = memoize(getCullBounds);

  /** Recomputes selected and placeholder-visible tiles for the current view. */
  private _updateTileStates(): boolean {
    const refinementStrategy = this._tileset.refinementStrategy || STRATEGY_DEFAULT;
    const allTiles = this._tileset.tiles;
    const previousVisibility = new Map<Tile2D<DataT>, boolean>();
    const retainedTiles = new Set(allTiles);
    for (const tile of this._state.keys()) {
      if (!retainedTiles.has(tile)) this._state.delete(tile);
    }

    for (const tile of allTiles) {
      const existing = this._state.get(tile);
      previousVisibility.set(tile, existing?.isVisible || false);
      this._state.set(tile, {isSelected: false, isVisible: false, state: 0});
    }

    for (const tile of this._selectedTiles || []) {
      const state = this._state.get(tile) || {isSelected: false, isVisible: false, state: 0};
      state.isSelected = true;
      state.isVisible = true;
      this._state.set(tile, state);
    }

    if (typeof refinementStrategy === 'function') {
      // A callback may sort its input. Keep the shared tileset's render order intact.
      refinementStrategy(allTiles.slice(), (tile, visible) => {
        getTileState(this._state, tile).isVisible = visible;
      });
    } else {
      refineTileStates(
        allTiles,
        refinementStrategy,
        tile => getTileState(this._state, tile),
        this._lodStrategy
      );
    }

    let changed = false;
    for (const tile of allTiles) {
      const state = this._state.get(tile);
      if (state && state.isVisible !== previousVisibility.get(tile)) {
        changed = true;
      }
    }
    return changed;
  }

  /** Tests one tile against one culling bounds rectangle. */
  private _tileOverlapsBounds(
    tile: Tile2D<DataT>,
    [minX, minY, maxX, maxY]: [number, number, number, number],
    modelMatrix?: Matrix4 | null
  ): boolean {
    const bbox = this._getTileBoundingBox(tile, modelMatrix);
    if ('west' in bbox) {
      return bbox.west < maxX && bbox.east > minX && bbox.south < maxY && bbox.north > minY;
    }
    const y0 = Math.min(bbox.top, bbox.bottom);
    const y1 = Math.max(bbox.top, bbox.bottom);
    return bbox.left < maxX && bbox.right > minX && y0 < maxY && y1 > minY;
  }

  /** Applies model-matrix transforms to non-geospatial tile bounds when needed. */
  private _getTileBoundingBox(tile: Tile2D<DataT>, modelMatrix?: Matrix4 | null) {
    const {bbox} = tile;
    if ('west' in bbox || !modelMatrix || Matrix4.IDENTITY.equals(modelMatrix)) {
      return bbox;
    }
    const [left, top, right, bottom] = transformBox(
      [bbox.left, bbox.top, bbox.right, bbox.bottom],
      modelMatrix
    );
    return {left, top, right, bottom};
  }
}

/** Returns view state for a tile, creating a default record when needed. */
function getTileState(stateMap: Map<Tile2D, TileViewState>, tile: Tile2D): TileViewState {
  let tileState = stateMap.get(tile);
  if (!tileState) {
    tileState = {isSelected: false, isVisible: false, state: 0};
    stateMap.set(tile, tileState);
  }
  return tileState;
}
