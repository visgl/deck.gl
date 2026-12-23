// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  CompositeLayer,
  type CompositeLayerProps,
  Layer,
  type LayersList,
  type LayerProps,
  type UpdateParameters,
  type PickingInfo,
  type GetPickingInfoParams,
  type DefaultProps,
  type FilterContext,
  type Viewport,
  _flatten as flatten
} from '@deck.gl/core';
import {GeoJsonLayer} from '@deck.gl/layers';
import {Matrix4} from '@math.gl/core/matrix';
import type {TileSource} from '@loaders.gl/core/loader-utils';

import {
  Tileset2D,
  type Tile2D,
  STRATEGY_DEFAULT,
  type TileLoadProps,
  type ZRange,
  type RefinementStrategy,
  type Tileset2DAdapter,
  type Tileset2DProps
} from '@loaders.gl/tiles/tileset-2d';
import {getTile2DURLFromTemplate} from '../tileset-2d/utils';
import {urlType, type LODStrategy, type URLTemplate} from '../tileset-2d/index';
import {Tile2DView} from '../tileset-2d/tile-2d-view';
import {tile2DDeckAdapter} from '../tileset-2d/deck-tileset-adapter';
import {TileFrameBudget} from '../tile-layer/tile-frame-budget';

/**
 * A shared tileset may come from a separate copy of loaders.gl in an application bundle.
 * Require the loaders.gl coverage and scheduling API to distinguish the classic deck.gl class.
 */
function isSharedTileset(value: unknown): value is Tileset2D<any, Viewport> {
  return (
    value instanceof Tileset2D ||
    Boolean(
      value &&
        typeof value === 'object' &&
        'getCoverageTiles' in value &&
        typeof value.getCoverageTiles === 'function' &&
        'getTileRequestPriority' in value &&
        typeof value.getTileRequestPriority === 'function' &&
        'subscribe' in value &&
        typeof value.subscribe === 'function'
    )
  );
}

/** Tests whether a value looks like a loaders.gl {@link TileSource}. */
function isTileSource(value: unknown): value is TileSource {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'getTileData' in value &&
      typeof (value as TileSource).getTileData === 'function' &&
      'getMetadata' in value &&
      typeof (value as TileSource).getMetadata === 'function'
  );
}

/** Tests whether a value is a supported URL-template input for tiled requests. */
function isURLTemplate(value: unknown): value is URLTemplate {
  return (
    value === null ||
    typeof value === 'string' ||
    (Array.isArray(value) && value.every(url => typeof url === 'string'))
  );
}

/** Prop-type validator for `data` inputs accepted by {@link Tile2DLayer}. */
const tile2DDataType = {
  type: 'object' as const,
  value: null as URLTemplate | Tileset2D | TileSource,
  validate: (value, propType) =>
    (propType.optional && value === null) ||
    isSharedTileset(value) ||
    isTileSource(value) ||
    isURLTemplate(value),
  equal: (value1, value2) =>
    isURLTemplate(value1) && isURLTemplate(value2)
      ? urlType.equal(value1, value2)
      : value1 === value2
};

/** Applies the parent tile layer's color convention in the default renderer. */
class TileGeoJsonLayer extends GeoJsonLayer<any, {_normalizedTileColors?: boolean}> {
  /** Identifies the default GeoJSON tile sublayer in deck.gl diagnostics. */
  static layerName = 'TileGeoJsonLayer';

  /** Reads the color convention forwarded by the parent tile layer. */
  protected usesNormalizedColors(): boolean {
    return Boolean(this.props._normalizedTileColors);
  }
}

/** Creates the default GeoJSON sublayer for a loaded tile. */
const renderGeoJsonTile = (props: {id: string; data: unknown; _normalizedTileColors?: boolean}) =>
  new TileGeoJsonLayer(props as ConstructorParameters<typeof TileGeoJsonLayer>[0]);

/** Default prop values for {@link Tile2DLayer}. */
const defaultProps: DefaultProps<Tile2DLayerProps> = {
  TilesetClass: Tileset2D,
  data: tile2DDataType,
  adapter: {type: 'object', value: null, optional: true},
  dataComparator: tile2DDataType.equal,
  viewIds: {type: 'array', optional: true, value: null, compare: true},
  renderSubLayers: {type: 'function', value: renderGeoJsonTile},
  getTileData: {type: 'function', optional: true, value: null},
  onViewportLoad: {type: 'function', optional: true, value: null},
  onTileLoad: {type: 'function', value: () => {}},
  onTileUnload: {type: 'function', value: () => {}},
  onTileError: {type: 'function', value: error => console.error(error)},
  extent: {type: 'array', optional: true, value: null, compare: true},
  tileSize: 512,
  maxZoom: null,
  minZoom: 0,
  maxCacheSize: null,
  maxCacheByteSize: null,
  refinementStrategy: STRATEGY_DEFAULT,
  lodStrategy: 'none',
  zRange: null,
  maxRequests: 6,
  _preloadTransitionTarget: false,
  debounceTime: 0,
  zoomOffset: 0,
  visibleMinZoom: null,
  visibleMaxZoom: null,
  _maxNewTilesPerFrame: {type: 'number', value: Number.MAX_SAFE_INTEGER, min: 1}
};

/** Internal defaults used to detect whether layer props were explicitly overridden. */
const TILE2D_LAYER_DEFAULT_OPTION_VALUES = {
  maxCacheSize: null,
  maxCacheByteSize: null,
  maxZoom: null,
  minZoom: 0,
  tileSize: 512,
  refinementStrategy: STRATEGY_DEFAULT,
  extent: null,
  maxRequests: 6,
  debounceTime: 0,
  zoomOffset: 0,
  visibleMinZoom: null,
  visibleMaxZoom: null
} as const;

/** A layer accepting multiple payloads can also read a tileset specialized to just one of them. */
type SharedTileset<DataT> = DataT extends unknown ? Tileset2D<DataT, any> : never;

/** Props for {@link Tile2DLayer}. RenderDataT is the payload supplied to the sublayer factory. */
export type Tile2DLayerProps<DataT = unknown, RenderDataT = DataT> = CompositeLayerProps & {
  /** URL template, shared tileset, or loaders.gl TileSource backing the layer. */
  data: URLTemplate | Tileset2D<DataT, any> | SharedTileset<DataT> | TileSource;
  /** View IDs that select and render tiles; null includes every active view. */
  viewIds?: string[] | null;
  /** Traversal adapter for a layer-owned tileset. External tilesets retain their own adapter. */
  adapter?: Tileset2DAdapter<Viewport> | null;
  /** Subclass of Tileset2D from @loaders.gl/tiles/tileset-2d for layer-owned caches. */
  TilesetClass?: typeof Tileset2D;
  /** Sub-layer factory invoked for each loaded tile. */
  renderSubLayers?: (
    props: Omit<Tile2DLayerProps<DataT, RenderDataT>, 'data'> & {
      /** Stable identifier assigned by the tileset. */
      id: string;
      /** Render-ready payload derived from the cached tile. */
      data: RenderDataT;
      /** Tile-local rendering offset reserved for sublayer compatibility. */
      _offset: number;
      /** Tile cache entry associated with these sublayer props. */
      tile: Tile2D<DataT>;
      /** Source metadata bounds in source coordinates, when available. */
      sourceBounds: readonly [number, number, number, number] | null;
    }
  ) => Layer | null | LayersList;
  /** Optional tile loader used with URL-template data. */
  getTileData?: ((props: TileLoadProps) => Promise<DataT> | DataT) | null;
  /** Reports settled selected tiles and the viewport independently for each enabled view. */
  onViewportLoad?: ((tiles: Tile2D<DataT>[], viewport: Viewport) => void) | null;
  /** Callback fired when any tile loads. */
  onTileLoad?: (tile: Tile2D<DataT>) => void;
  /** Callback fired when any tile is evicted. */
  onTileUnload?: (tile: Tile2D<DataT>) => void;
  /** Callback fired when any tile fails to load. */
  onTileError?: (err: any, tile?: Tile2D<DataT>) => void;
  /** Bounding box limiting tile generation. */
  extent?: number[] | null;
  /** Tile size in pixels. */
  tileSize?: number;
  /** Maximum zoom level to request. */
  maxZoom?: number | null;
  /** Minimum zoom level to request. */
  minZoom?: number | null;
  /** Cache high-water mark; selected and visible tiles are never evicted to meet it. */
  maxCacheSize?: number | null;
  /** Maximum byte size kept in cache. */
  maxCacheByteSize?: number | null;
  /** Placeholder refinement strategy. */
  refinementStrategy?: RefinementStrategy;
  /** Whether lower resolution ancestors of selected tiles are prefetched as coverage. */
  lodStrategy?: LODStrategy;
  /** Elevation bounds used during geospatial tile selection. */
  zRange?: ZRange | null;
  /** Maximum concurrent requests. */
  maxRequests?: number;
  /**
   * Experimental. While a view state transition of a view runs, load the tiles of its end
   * viewport first, without selecting them. Needs a view with a controller.
   */
  _preloadTransitionTarget?: boolean;
  /** Debounce interval before issuing queued requests. */
  debounceTime?: number;
  /** Integer zoom offset applied during tile selection. */
  zoomOffset?: number;
  /** Lower bound for rendering a viewport. */
  visibleMinZoom?: number | null;
  /** Upper bound for rendering a viewport. */
  visibleMaxZoom?: number | null;
  /** (Experimental) Maximum new tile sub-layers per frame; tiles hidden in every view wait. */
  _maxNewTilesPerFrame?: number;
};

/** Picking info returned from {@link Tile2DLayer}. */
export type Tile2DLayerPickingInfo<
  DataT = any,
  SubLayerPickingInfo = PickingInfo
> = SubLayerPickingInfo & {
  /** Picked tile when a tile sub-layer is hit. */
  tile?: Tile2D<DataT>;
  /** Tile that produced the picked sub-layer. */
  sourceTile: Tile2D<DataT>;
  /** Concrete sub-layer instance that handled the pick. */
  sourceTileSubLayer: Layer;
};

/** Internal mutable state owned by {@link Tile2DLayer}. */
type Tile2DLayerState<DataT> = {
  /** Shared or owned tileset used by the layer. */
  tileset: Tileset2D<DataT, any> | null;
  /** Per-viewport traversal state. */
  tilesetViews: Map<string, Tile2DView<DataT>>;
  /** Whether the layer owns and should finalize the tileset. */
  ownsTileset: boolean;
  /** Cached aggregate load state. */
  isLoaded: boolean;
  /** Last frame number observed for each viewport. */
  frameNumbers: Map<string, number>;
  /** Views whose selection was loaded at their previous traversal update. */
  loadedViewIds: Set<string>;
  /** Cached sub-layers per tile id. */
  tileLayers: Map<string, Layer[]>;
  /** Color convention used by the cached default renderers. */
  normalizedTileColors?: boolean;
  /** Subscription disposer for tileset events. */
  unsubscribeTilesetEvents: (() => void) | null;
  /** Per-frame budget shared by successive render passes. */
  tileFrameBudget?: TileFrameBudget;
};

/**
 * Composite layer that can reuse a shared {@link Tileset2D} across layers and views.
 *
 * @experimental Exported as `_Tile2DLayer`; this API may change.
 */
export class Tile2DLayer<
  DataT = any,
  ExtraPropsT extends {} = {},
  RenderDataT = DataT
> extends CompositeLayer<ExtraPropsT & Required<Tile2DLayerProps<DataT, RenderDataT>>> {
  /** Layer default props consumed by deck.gl prop management. */
  static defaultProps: DefaultProps = defaultProps;
  /** Stable layer name used in logs and devtools. */
  static layerName = 'Tile2DLayer';

  /** Viewports currently known to this layer during multi-view rendering. */
  private _knownViewports: Map<string, Viewport> = new Map();

  /** Internal layer state shared across render passes. */
  state = null as unknown as Tile2DLayerState<DataT>;

  /** Initializes layer-owned tileset state. */
  initializeState(): void {
    this._knownViewports.clear();
    if (this.context.viewport) {
      this._knownViewports.set(this.context.viewport.id || 'default', this.context.viewport);
    }
    this.state = {
      tileset: null,
      tilesetViews: new Map(),
      ownsTileset: false,
      isLoaded: false,
      frameNumbers: new Map(),
      loadedViewIds: new Set(),
      tileLayers: new Map(),
      unsubscribeTilesetEvents: null
    };
  }

  /** Finalizes owned resources and detaches from any shared tileset. */
  finalizeState(): void {
    this.state.tileFrameBudget?.finalize();
    this._releaseTileset(this.state.tileset, this.state.ownsTileset);
  }

  /** Wait for selected requests and the sublayers needed to draw each enabled view. */
  get isLoaded(): boolean {
    const {tilesetViews, tileLayers} = this.state;
    if (!tilesetViews.size) return false;
    for (const view of tilesetViews.values()) {
      if (!view.isLoaded) return false;
      // A load can settle between frames, before refinement updates the visible set.
      if (
        this.internalState?.needsUpdate &&
        view.selectedTiles?.some(tile => tile.content != null && !tileLayers.has(tile.id))
      ) {
        return false;
      }
      for (const tile of view.visibleTiles) {
        // A missing entry still needs rendering. An empty entry means the renderer returned no layers.
        if (tile.content != null && !tileLayers.get(tile.id)?.every(layer => layer.isLoaded)) {
          return false;
        }
      }
    }
    return true;
  }

  /**
   * Count selected requests in one view, or once per tile across this layer's enabled views.
   * Returns null before selection or for an inactive view. Empty responses count as loaded.
   * Canceled or expired requests remain pending until retried or deselected.
   */
  getTileLoadingState(viewId?: string): {
    /** Successful requests, including empty tiles. */
    loaded: number;
    /** Requests that settled with an error. */
    failed: number;
    /** Selected tiles awaiting a successful response or error. */
    pending: number;
  } | null {
    const views = this.state?.tilesetViews;
    if (!views?.size || (viewId !== undefined && !views.has(viewId))) return null;
    const tiles = new Set<Tile2D<DataT>>();
    for (const [id, view] of views) {
      if (viewId !== undefined && id !== viewId) continue;
      if (!view.selectedTiles) return null;
      for (const tile of view.selectedTiles) tiles.add(tile);
    }
    const counts = {loaded: 0, failed: 0, pending: 0};
    for (const tile of tiles) {
      if (tile.contentReady) counts.loaded++;
      else if (tile.contentState === 'failed') counts.failed++;
      else counts.pending++;
    }
    return counts;
  }

  /** Triggers updates whenever props, data, or update triggers change. */
  shouldUpdateState({changeFlags}: UpdateParameters<this>): boolean {
    return changeFlags.somethingChanged;
  }

  /** Creates, reuses, or reconfigures the backing shared tileset and per-view state. */
  updateState({changeFlags}: UpdateParameters<this>): void {
    if (this.context.viewport) {
      this._knownViewports.set(this._getViewportKey(), this.context.viewport);
    }
    // Built-in renderers (GeoJSON or a subclass default such as terrain) consume Deck colors.
    const normalizedTileColors =
      (!this.props.renderSubLayers || this.props.renderSubLayers === renderGeoJsonTile) &&
      this.usesNormalizedColors();
    if (normalizedTileColors !== this.state.normalizedTileColors) {
      this.state.normalizedTileColors = normalizedTileColors;
      this.state.tileLayers.clear();
    }
    const propsChanged = Boolean(
      changeFlags.propsOrDataChanged || changeFlags.updateTriggersChanged
    );
    const dataChanged =
      changeFlags.dataChanged ||
      (changeFlags.updateTriggersChanged &&
        (changeFlags.updateTriggersChanged.all || changeFlags.updateTriggersChanged.getTileData));

    let {tileset, ownsTileset} = this.state;
    const nextExternalTileset = isSharedTileset(this.props.data) ? this.props.data : null;
    if (nextExternalTileset && !nextExternalTileset.adapter) {
      nextExternalTileset.setOptions({adapter: tile2DDeckAdapter});
    }
    const nextOwnsTileset = !nextExternalTileset;
    const nextTileset = this._resolveTileset(tileset, ownsTileset, nextExternalTileset);

    const tilesetChanged = nextTileset !== tileset || nextOwnsTileset !== ownsTileset;

    if (tilesetChanged) {
      this._releaseTileset(tileset, ownsTileset);
      tileset = nextTileset;
      ownsTileset = nextOwnsTileset;
      /** Only metadata changes that affect renderer inputs invalidate cached sublayers. */
      let sourceBox = nextTileset.sourceMetadata?.boundingBox;
      this.setState({
        tileset,
        tilesetViews: new Map(),
        ownsTileset,
        tileLayers: new Map(),
        frameNumbers: new Map(),
        loadedViewIds: new Set(),
        unsubscribeTilesetEvents: nextTileset.subscribe({
          onTileLoad: tile => this._getCurrentTilesetLayer()._onTileLoad(tile),
          onTileError: (error, tile) => this._getCurrentTilesetLayer()._onTileError(error, tile),
          onTileUnload: tile => this._getCurrentTilesetLayer()._onTileUnload(tile),
          onUpdate: () => {
            const layer = this._getCurrentTilesetLayer();
            const nextBox = nextTileset.sourceMetadata?.boundingBox;
            if (sourceBox !== nextBox) {
              sourceBox = nextBox;
              layer.state.tileLayers.clear();
            }
            layer.setNeedsUpdate();
          },
          // External reloadAll and invalidateTile publish stats without a traversal revision.
          onStatsChange: () => {
            if (nextOwnsTileset) return;
            const layer = this._getCurrentTilesetLayer();
            for (const view of layer.state.tilesetViews.values()) {
              if (view.needsReload) {
                layer.setNeedsUpdate();
                break;
              }
            }
          },
          onError: error =>
            this._getCurrentTilesetLayer().raiseError(error, 'loading TileSource metadata')
        })
      });
    } else {
      this._updateExistingTileset(propsChanged, ownsTileset, Boolean(dataChanged), nextTileset);
    }

    this._updateTileset();
  }

  /** Routes asynchronous cache events to the matched layer after state transfers. */
  private _getCurrentTilesetLayer(): this {
    return (this.getCurrentLayer() || this) as this;
  }

  /** Resolves whether to reuse a shared tileset, reuse an owned tileset, or create a new one. */
  private _resolveTileset(
    currentTileset: Tileset2D<DataT, any> | null,
    ownsCurrentTileset: boolean,
    nextExternalTileset: Tileset2D<DataT, any> | null
  ): Tileset2D<DataT, any> {
    if (nextExternalTileset) {
      return nextExternalTileset;
    }
    if (
      currentTileset &&
      ownsCurrentTileset &&
      currentTileset.adapter === (this.props.adapter ?? tile2DDeckAdapter)
    ) {
      return currentTileset;
    }
    return new this.props.TilesetClass(this._getTilesetOptions());
  }

  /** Tears down subscriptions and per-view state for the outgoing tileset. */
  private _releaseTileset(tileset: Tileset2D<DataT, any> | null, ownsTileset: boolean): void {
    if (!ownsTileset) {
      this.state.unsubscribeTilesetEvents?.();
    }
    for (const tilesetView of this.state.tilesetViews.values()) {
      tilesetView.finalize();
    }
    if (ownsTileset) {
      try {
        tileset?.finalize();
      } finally {
        this.state.unsubscribeTilesetEvents?.();
      }
    }
  }

  /** Applies prop updates to an existing tileset without replacing it. */
  private _updateExistingTileset(
    propsChanged: boolean,
    ownsTileset: boolean,
    dataChanged: boolean,
    tileset: Tileset2D<DataT, any>
  ): void {
    if (!propsChanged) {
      return;
    }
    if (ownsTileset) {
      tileset.setOptions(this._getTilesetOptions(), {replace: true});
      if (dataChanged) {
        tileset.reloadAll();
        return;
      }
    }
    this.state.tileLayers.clear();
  }

  /** Resolves the current tileset configuration from layer props. */
  _getTilesetOptions(): Tileset2DProps<DataT, Viewport> {
    const {
      tileSize,
      maxCacheSize,
      maxCacheByteSize,
      refinementStrategy,
      extent,
      maxZoom,
      minZoom,
      maxRequests,
      debounceTime,
      zoomOffset,
      visibleMinZoom,
      visibleMaxZoom
    } = this.props;

    const tileSource = isTileSource(this.props.data) ? this.props.data : undefined;
    const options: Tileset2DProps<DataT, Viewport> = {
      source: tileSource,
      adapter: this.props.adapter ?? tile2DDeckAdapter,
      getTileData: tileSource ? undefined : this.getTileData.bind(this)
    };

    this._assignTilesetOptionIfExplicit(
      options,
      'maxCacheSize',
      maxCacheSize,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.maxCacheSize
    );
    this._assignTilesetOptionIfExplicit(
      options,
      'maxCacheByteSize',
      maxCacheByteSize,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.maxCacheByteSize
    );
    this._assignTilesetOptionIfExplicit(
      options,
      'maxZoom',
      maxZoom,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.maxZoom
    );
    this._assignTilesetOptionIfExplicit(
      options,
      'minZoom',
      minZoom,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.minZoom
    );
    this._assignTilesetOptionIfExplicit(
      options,
      'tileSize',
      tileSize,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.tileSize
    );
    this._assignTilesetOptionIfExplicit(
      options,
      'refinementStrategy',
      refinementStrategy,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.refinementStrategy
    );
    this._assignTilesetOptionIfExplicit(
      options,
      'extent',
      extent,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.extent
    );
    this._assignTilesetOptionIfExplicit(
      options,
      'maxRequests',
      maxRequests,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.maxRequests
    );
    this._assignTilesetOptionIfExplicit(
      options,
      'debounceTime',
      debounceTime,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.debounceTime
    );
    this._assignTilesetOptionIfExplicit(
      options,
      'zoomOffset',
      zoomOffset,
      TILE2D_LAYER_DEFAULT_OPTION_VALUES.zoomOffset
    );

    this._assignTilesetOptionIfExplicit(options, 'visibleMinZoom', visibleMinZoom, null);
    this._assignTilesetOptionIfExplicit(options, 'visibleMaxZoom', visibleMaxZoom, null);
    return options;
  }

  /** Updates traversal and releases consumers outside the layer's active view IDs. */
  private _updateTileset(): void {
    const {zRange, modelMatrix, _preloadTransitionTarget} = this.props;
    const {deck} = this.context;
    let anyTilesetChanged = false;
    const activeViewports = (
      this.context.layerManager?.getViewports() || Array.from(this._knownViewports.values())
    ).filter(viewport => this._isViewEnabled(viewport.id));
    const activeIds = new Set(activeViewports.map(viewport => viewport.id));
    for (const [id, view] of this.state.tilesetViews) {
      if (!activeIds.has(id)) {
        view.finalize();
        this.state.tilesetViews.delete(id);
        this.state.frameNumbers.delete(id);
        this.state.loadedViewIds.delete(id);
      }
    }
    this._knownViewports = new Map(activeViewports.map(viewport => [viewport.id, viewport]));

    for (const [viewportKey, viewport] of this._knownViewports) {
      this._prunePlaceholderViewportView(viewportKey);
      const tilesetView = this._getOrCreateTilesetView(viewportKey);
      const preloadViewport = _preloadTransitionTarget
        ? deck?._getTransitionTarget(viewport.id)?.viewport
        : null;
      const frameNumber = tilesetView.update(viewport, {
        zRange,
        modelMatrix,
        preloadViewport,
        lodStrategy: this.props.lodStrategy
      });
      const previousFrameNumber = this.state.frameNumbers.get(viewportKey);
      const tilesetChanged = previousFrameNumber !== frameNumber;
      anyTilesetChanged ||= tilesetChanged;

      if (tilesetView.isLoaded) {
        if (tilesetChanged || !this.state.loadedViewIds.has(viewportKey)) {
          this._onViewportLoad(tilesetView, viewport);
        }
        this.state.loadedViewIds.add(viewportKey);
      } else {
        this.state.loadedViewIds.delete(viewportKey);
      }
      if (tilesetChanged) {
        this.state.frameNumbers.set(viewportKey, frameNumber);
      }
    }

    if (anyTilesetChanged) {
      this.setState({frameNumbers: new Map(this.state.frameNumbers)});
    }
    this.state.isLoaded = this.isLoaded;
  }

  /** Emits the viewport-load callback for one view. */
  _onViewportLoad(
    tilesetView: Tile2DView<DataT>,
    viewport: Viewport = this.context.viewport
  ): void {
    if (tilesetView.selectedTiles) {
      this.props.onViewportLoad?.(tilesetView.selectedTiles, viewport);
    }
  }

  /** Clears cached sub-layers when a tile loads. */
  _onTileLoad(tile: Tile2D<DataT>): void {
    this.state.tileLayers.delete(tile.id);
    this.setNeedsUpdate();
    this.props.onTileLoad(tile);
  }

  /** Clears cached sub-layers when a tile errors. */
  _onTileError(error: any, tile: Tile2D<DataT>): void {
    this.state.tileLayers.delete(tile.id);
    this.props.onTileError(error, tile);
    this.setNeedsUpdate();
  }

  /** Removes cached sub-layers when a tile is evicted. */
  _onTileUnload(tile: Tile2D<DataT>): void {
    this.state.tileLayers.delete(tile.id);
    this.props.onTileUnload(tile);
  }

  /** Calls the URL-template loader path for a tile when the layer owns the tileset. */
  getTileData(tile: TileLoadProps): Promise<DataT> | DataT | null {
    const {data, getTileData, fetch} = this.props;
    const {signal} = tile;
    if (!isURLTemplate(data)) {
      return null;
    }
    tile.url = getTile2DURLFromTemplate(data, tile);
    if (getTileData) {
      return getTileData(tile);
    }
    if (fetch && tile.url) {
      return fetch(tile.url, {propName: 'data', layer: this, signal});
    }
    return null;
  }

  /** Default tile sub-layer renderer, delegating to `renderSubLayers`. */
  renderSubLayers(
    props: Omit<Tile2DLayer['props'], 'data'> & {
      /** Stable identifier assigned by the tileset. */
      id: string;
      /** Render-ready payload for the sublayer factory. */
      data: RenderDataT;
      /** Tile-local rendering offset reserved for sublayer compatibility. */
      _offset: number;
      /** Tile cache entry associated with these sublayer props. */
      tile: Tile2D<DataT>;
      /** Source metadata bounds in source coordinates, when available. */
      sourceBounds: readonly [number, number, number, number] | null;
    }
  ): Layer | null | LayersList {
    const {renderSubLayers} = this.props;
    if (renderSubLayers === renderGeoJsonTile) {
      return renderGeoJsonTile({...props, _normalizedTileColors: this.usesNormalizedColors()});
    }
    return renderSubLayers(props);
  }

  /** Hook for subclasses to provide extra sub-layer props per tile. */
  getSubLayerPropsByTile(_tile: Tile2D<DataT>, _layer?: Layer): Partial<LayerProps> | null {
    return null;
  }

  /** Adds tile references to picking info returned from sub-layers. */
  getPickingInfo(params: GetPickingInfoParams): Tile2DLayerPickingInfo<DataT> {
    const {sourceLayer} = params;
    if (!sourceLayer) {
      throw new Error('Tile2DLayer picking info requires a source layer.');
    }
    const sourceTile: Tile2D<DataT> = (sourceLayer.props as any).tile;
    const info = params.info as Tile2DLayerPickingInfo<DataT>;
    if (info.picked) {
      info.tile = sourceTile;
    }
    info.sourceTile = sourceTile;
    info.sourceTileSubLayer = sourceLayer;
    return info;
  }

  /** Forwards auto-highlight updates to the picked sub-layer. */
  protected _updateAutoHighlight(info: Tile2DLayerPickingInfo<DataT>): void {
    info.sourceTileSubLayer.updateAutoHighlight(info);
  }

  /** Returns tiles hidden in every view whose sub-layers wait to stay within `_maxNewTilesPerFrame`. */
  private _getDeferredTiles(tileset: Tileset2D<DataT, any>): Set<Tile2D<DataT>> | null {
    const {_maxNewTilesPerFrame} = this.props;
    if (_maxNewTilesPerFrame === Number.MAX_SAFE_INTEGER) {
      return null;
    }
    const {tileLayers, tilesetViews} = this.state;
    const newTiles = tileset.tiles.filter(
      tile => (tile.isSettled || tile.content) && !tileLayers.has(tile.id)
    );
    // Tiles visible in any view are always created, so that pacing never opens a hole. At least
    // one hidden tile is created too, so that hidden tiles advance while visible ones fill the
    // limit.
    const views = Array.from(tilesetViews.values());
    const hiddenTiles = newTiles.filter(tile => !views.some(view => view.isTileVisible(tile)));
    const budget = (this.state.tileFrameBudget ??= new TileFrameBudget());
    return budget.getDeferredTiles(
      _maxNewTilesPerFrame,
      newTiles.length - hiddenTiles.length,
      hiddenTiles,
      tile => {
        // Ordinary requests have rank 1, including stale tiles no longer used by this layer.
        // Render destinations and coverage before spending a frame on those stale entries.
        const priority = tileset.getTileRequestPriority(tile);
        return priority === 1 ? Infinity : priority;
      },
      () => this.getCurrentLayer()?.setNeedsUpdate()
    );
  }

  /** Renders cached or newly generated sub-layers for each loaded tile. */
  renderLayers(): Layer | null | LayersList {
    const {tileset, tileLayers} = this.state;
    if (!tileset) {
      return null;
    }
    /** Source coverage can arrive asynchronously after the first render. */
    const bounds = tileset.sourceMetadata?.boundingBox;
    /** Flatten the metadata corners for renderers without modifying native tile bounds. */
    const sourceBounds = bounds
      ? ([bounds[0][0], bounds[0][1], bounds[1][0], bounds[1][1]] as const)
      : null;
    const deferredTiles = this._getDeferredTiles(tileset);
    return tileset.tiles.map(tile => {
      let layers = tileLayers.get(tile.id);
      if ((!tile.isSettled && !tile.content) || deferredTiles?.has(tile)) {
        return layers;
      }
      if (!layers) {
        const rendered = this.renderSubLayers({
          ...this.props,
          // A parent aggregate must not be recomputed independently for each tile.
          _queryProps: null,
          ...this.getSubLayerProps({
            id: tile.id,
            updateTriggers: this.props.updateTriggers
          }),
          data: tile.content,
          _offset: 0,
          sourceBounds,
          tile
        });
        layers = this._flattenTileLayers(rendered).map(layer =>
          layer.clone({tile, ...this.getSubLayerPropsByTile(tile, layer)})
        );
        tileLayers.set(tile.id, layers);
      } else {
        layers = layers.map(layer => {
          const props = this.getSubLayerPropsByTile(tile, layer);
          return props && Object.keys(props).some(key => layer.props[key] !== props[key])
            ? layer.clone(props)
            : layer;
        });
        tileLayers.set(tile.id, layers);
      }
      return layers;
    });
  }

  /** Filters tile sub-layers based on the active view-specific visibility state. */
  filterSubLayer({layer, cullRect, viewport}: FilterContext) {
    const viewportKey = viewport?.id || this._getViewportKey();
    if (!this._isViewEnabled(viewportKey)) return false;
    const {tile} = (
      layer as Layer<{
        /** Tile cache entry associated with these sublayer props. */ tile: Tile2D<DataT>;
      }>
    ).props;
    const tilesetView = this.state.tilesetViews.get(viewportKey);
    if (!tilesetView) return false;
    return tilesetView.isTileVisible(
      tile,
      cullRect,
      this.props.modelMatrix ? new Matrix4(this.props.modelMatrix) : null
    );
  }

  /** Returns the active viewport key used to isolate per-view traversal state. */
  private _getViewportKey(): string {
    return this.context.viewport?.id || 'default';
  }

  /** Tests whether traversal and drawing are enabled for a view ID. */
  private _isViewEnabled(viewId: string): boolean {
    return !this.props.viewIds || this.props.viewIds.includes(viewId);
  }

  /** Copies a tileset option only when the layer prop was explicitly set. */
  private _assignTilesetOptionIfExplicit(
    options: Record<string, unknown>,
    key: string,
    value: unknown,
    defaultValue: unknown
  ): void {
    if (!this._isDefaultOptionValue(value, defaultValue)) {
      options[key] = value;
    }
  }

  /** Tests whether a layer prop still has its default value. */
  private _isDefaultOptionValue(value: unknown, defaultValue: unknown): boolean {
    if (Array.isArray(value) || Array.isArray(defaultValue)) {
      return (
        Array.isArray(value) &&
        Array.isArray(defaultValue) &&
        value.length === defaultValue.length &&
        value.every((entry, index) => entry === defaultValue[index])
      );
    }
    return value === defaultValue;
  }

  /** Drops the bootstrap placeholder viewport after a real viewport is known. */
  private _prunePlaceholderViewportView(viewportKey: string): void {
    const placeholderViewportKey = 'DEFAULT-INITIAL-VIEWPORT';
    if (viewportKey !== placeholderViewportKey) {
      const placeholderView = this.state.tilesetViews.get(placeholderViewportKey);
      if (placeholderView) {
        placeholderView.finalize();
        this.state.tilesetViews.delete(placeholderViewportKey);
        this.state.frameNumbers.delete(placeholderViewportKey);
        this.state.loadedViewIds.delete(placeholderViewportKey);
      }
    }
  }

  /** Returns the per-viewport traversal state, creating it on demand. */
  private _getOrCreateTilesetView(viewportKey: string): Tile2DView<DataT> {
    let tilesetView = this.state.tilesetViews.get(viewportKey);
    if (!tilesetView) {
      const tileset = this.state.tileset;
      if (!tileset) {
        throw new Error('Tile2DLayer tileset was not initialized.');
      }
      tilesetView = new Tile2DView(tileset);
      this.state.tilesetViews.set(viewportKey, tilesetView);
    }
    return tilesetView;
  }

  /** Registers additional viewports in multi-view rendering scenarios. */
  activateViewport(viewport: Viewport): void {
    const viewportKey = viewport.id || 'default';
    if (this._isViewEnabled(viewportKey)) {
      const previousViewport = this._knownViewports.get(viewportKey);
      this._knownViewports.set(viewportKey, viewport);
      if (!previousViewport || !viewport.equals(previousViewport)) {
        this.setNeedsUpdate();
      }
    }
    super.activateViewport(viewport);
  }

  /** Normalizes nested render output into a flat tile sub-layer array. */
  private _flattenTileLayers(rendered: Layer | null | LayersList): Layer<{
    /** Tile cache entry associated with these sublayer props. */ tile?: Tile2D<DataT>;
  }>[] {
    return flatten(rendered as any, Boolean) as Layer<{
      /** Tile cache entry associated with these sublayer props. */ tile?: Tile2D<DataT>;
    }>[];
  }
}

export default Tile2DLayer;
