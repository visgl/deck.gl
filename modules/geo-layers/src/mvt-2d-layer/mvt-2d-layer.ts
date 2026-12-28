// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  GlobeViewport,
  log,
  type GetPickingInfoParams,
  type UpdateParameters,
  type Layer,
  type Viewport,
  type PickingInfo
} from '@deck.gl/core';
import {GeoJsonLayer, type GeoJsonLayerProps} from '@deck.gl/layers';
import {ClipExtension, type ClipExtensionProps} from '@deck.gl/extensions';
import {Matrix4} from '@math.gl/core/matrix';
import {worldToLngLat} from '@math.gl/geospatial/web-mercator';
import {load} from '@loaders.gl/core';
import type {GeoJSONTable} from '@loaders.gl/core/schema';
import type {PMTilesSourceLoaderOptions} from '@loaders.gl/tiles/pmtiles';
import {MVTWorkerLoader} from '@loaders.gl/tiles/mvt';
import {getVectorTileLoadOptions} from '../mvt-layer/vector-tile-load-options';
import {Tile2DLayer, type Tile2DLayerProps} from '../tile-2d-layer/tile-2d-layer';
import type {Tile2D, TileLoadProps} from '@loaders.gl/tiles/tileset-2d';
import {getTile2DURLFromTemplate} from '../tileset-2d/utils';

/** GeoJSON features decoded in normalized tile-local coordinates. */
export type MVT2DData = Array<any>;

/**
 * Tile-local content stored by MVT2DLayer. A source can cache a GeoJSON table
 * while renderSubLayers receives just its feature array.
 */
export type MVT2DTileContent = MVT2DData | GeoJSONTable;

/** Read a source's tile-local GeoJSON table without replacing its cached content. */
function getTileFeatures(data: MVT2DTileContent): MVT2DData {
  if (Array.isArray(data)) return data;
  if (data.shape === 'geojson-table') return data.features;
  throw new Error('MVT2DLayer requires tile-local GeoJSON features or a geojson-table');
}

/** MVT rendering props. Sources may return tile-local GeoJSON tables or feature arrays. */
export type MVT2DLayerProps = Tile2DLayerProps<MVT2DTileContent, MVT2DData> &
  Omit<GeoJsonLayerProps, 'data'> & {
    /** Feature property used to match highlights across tile boundaries. */
    uniqueIdProperty?: string;
    /** Explicit feature ID to highlight for this layer. */
    highlightedFeatureId?: string | number | null;
  };

const WORLD_SIZE = 512;
const CLIP_BOUNDS = [0, 0, 1, 1] as const;

const geographicTiles = new WeakMap<MVT2DData, Map<string, MVT2DData>>();

/**
 * Transform nested GeoJSON positions without mutating the shared tile or losing elevation.
 */
function transformFeatures(features: MVT2DData, project: (x: number, y: number) => number[]) {
  const convertCoordinates = (coordinates: any): any => {
    if (typeof coordinates[0] === 'number') {
      const [x, y, ...rest] = coordinates;
      return [...project(x, y), ...rest];
    }
    return coordinates.map(convertCoordinates);
  };
  const convertGeometry = (geometry: any): any =>
    geometry &&
    (geometry.type === 'GeometryCollection'
      ? {...geometry, geometries: geometry.geometries.map(convertGeometry)}
      : {...geometry, coordinates: convertCoordinates(geometry.coordinates)});
  return features.map(feature => ({...feature, geometry: convertGeometry(feature.geometry)}));
}

/** Converts local tile geometry without mutating shared decoded content. */
export function getMVTDataInWGS84(
  data: MVT2DData,
  index: {
    /** Horizontal tile index or screen-space position in the enclosing coordinate system. */
    x: number;
    /** Vertical tile index. */
    y: number;
    /** Tile pyramid zoom level. */
    z: number;
  }
): MVT2DData {
  const key = `${index.x}/${index.y}/${index.z}`;
  let cache = geographicTiles.get(data);
  if (!cache) {
    cache = new Map();
    geographicTiles.set(data, cache);
  }
  let converted = cache.get(key);
  if (!converted) {
    const scale = 2 ** index.z;
    converted = transformFeatures(data, (x, y) =>
      worldToLngLat([
        (WORLD_SIZE * (index.x + x)) / scale,
        WORLD_SIZE * (1 - (index.y + y) / scale)
      ])
    );
    cache.set(key, converted);
  }
  return converted;
}

/**
 * MVT adapter with view-independent decoded data and shared cache ownership.
 *
 * @experimental Exported as `_MVT2DLayer`; this API may change.
 */
export class MVT2DLayer extends Tile2DLayer<
  MVT2DTileContent,
  Omit<MVT2DLayerProps, keyof Tile2DLayerProps>,
  MVT2DData
> {
  /** Layer-local render mode and feature highlighting state. */
  declare state: Tile2DLayer<MVT2DTileContent>['state'] & {
    /** Whether sublayers currently use WGS84 coordinates. */
    geographic?: boolean;
    /** Whether any scoped view needs globe rendering without planar clipping. */
    globe?: boolean;
    /** Feature ID highlighted by this layer hover interaction. */
    hoveredFeatureId?: string | number | null;
    /** MVT source-layer name associated with the hovered feature. */
    hoveredFeatureLayerName?: string | null;
    /** Color used for this layer highlight. */
    highlightColor?: number[];
  };

  /** Public layer name used by logging and default IDs. */
  static layerName = 'MVT2DLayer';
  /** Default layer property descriptors. */
  static defaultProps: typeof Tile2DLayer.defaultProps = {
    ...GeoJsonLayer.defaultProps,
    ...Tile2DLayer.defaultProps,
    loaders: [MVTWorkerLoader],
    // External cache owners can load tiles before any consumer is initialized.
    fetch: (url, {layer, loadOptions, signal}) =>
      load(url, layer.props.loaders, {
        ...loadOptions,
        core: {...loadOptions?.core, fetch: {...loadOptions?.core?.fetch, signal}}
      }),
    uniqueIdProperty: '',
    highlightedFeatureId: null
  };

  /** Always decode locally so the same cache can serve map and globe consumers. */
  async getTileData(tile: TileLoadProps): Promise<MVT2DData> {
    const {data, fetch, getTileData, loaders} = this.props;
    if (getTileData) {
      const content = await getTileData(tile);
      return content && getTileFeatures(content);
    }
    const url = getTile2DURLFromTemplate(data as string | string[] | null, tile);
    if (!url) {
      return Promise.reject(new Error('Invalid MVT URL template'));
    }
    const tileData = await fetch(url, {
      propName: 'data',
      layer: this,
      signal: tile.signal,
      loadOptions: getVectorTileLoadOptions(loaders, this.getLoadOptions(), tile.index)
    });
    return tileData && getTileFeatures(tileData);
  }

  /** View changes invalidate render geometry, never the shared decoded cache. */
  updateState(params: UpdateParameters<this>): void {
    const geographic = this._usesGeographicCoordinates();
    const globe = this._getRenderingViewports().some(viewport => viewport instanceof GlobeViewport);
    if (this.state.geographic !== geographic || this.state.globe !== globe) {
      this.state.tileLayers.clear();
      this.state.geographic = geographic;
      this.state.globe = globe;
    }
    super.updateState(params);
    if (params.changeFlags.dataChanged) {
      // Read the resolved source for both direct sources and application-owned tilesets.
      const source = this.state.tileset?.source as {options?: PMTilesSourceLoaderOptions} | null;
      const pmtiles = source?.options?.pmtiles;
      if (pmtiles?.shape === 'geojson-table' && pmtiles.coordinates !== 'local') {
        log.warn(
          "MVT2DLayer requires tile-local coordinates. Set pmtiles.coordinates to 'local'."
        )();
      }
    }
  }

  /** Returns all active views scoped to this layer, independent of activation order. */
  private _getRenderingViewports(): Viewport[] {
    const viewports = this.context.layerManager?.getViewports() || [this.context.viewport];
    return viewports.filter(
      viewport => viewport && (!this.props.viewIds || this.props.viewIds.includes(viewport.id))
    );
  }

  /** Uses geographic geometry in every view if any scoped view requires it. */
  private _usesGeographicCoordinates(): boolean {
    return this._getRenderingViewports().some(
      viewport =>
        viewport instanceof GlobeViewport || Boolean(this.props.extruded && viewport.zoom < 12)
    );
  }

  /** Supplies transforms and clipping compatible with all scoped views. */
  renderSubLayers(props: Parameters<Tile2DLayer<MVT2DTileContent>['renderSubLayers']>[0]) {
    if (!props.data) return null;
    const features = getTileFeatures(props.data);
    const {x, y, z} = props.tile.index;
    const scale = WORLD_SIZE / 2 ** z;
    const {bbox} = props.tile;
    // Native tile rows run from top to bottom, including grids whose Y decreases southward.
    const cartesian = bbox && 'left' in bbox;
    const geographic = !cartesian && this._usesGeographicCoordinates();
    const extensions = props.extensions || [];
    const usesGlobe = this._getRenderingViewports().some(
      viewport => viewport instanceof GlobeViewport
    );
    const needsClipExtension =
      (cartesian || !usesGlobe) &&
      !extensions.some(extension => extension instanceof ClipExtension);
    if (cartesian) {
      const {left, top, right, bottom} = bbox;
      return super.renderSubLayers({
        ...props,
        autoHighlight: false,
        data: transformFeatures(features, (u, v) => [
          left + u * (right - left),
          top + v * (bottom - top)
        ]),
        coordinateSystem: 'cartesian',
        coordinateOrigin: [0, 0, 0],
        extensions: needsClipExtension ? [...extensions, new ClipExtension()] : props.extensions
      });
    }
    return super.renderSubLayers({
      ...props,
      autoHighlight: false,
      data: geographic ? getMVTDataInWGS84(features, props.tile.index) : features,
      modelMatrix: geographic ? new Matrix4() : new Matrix4().scale([scale, scale, 1]),
      coordinateOrigin: geographic ? [0, 0, 0] : [scale * x, scale * y, 0],
      coordinateSystem: geographic ? 'lnglat' : 'OSMTile512',
      extensions: needsClipExtension ? [...extensions, new ClipExtension()] : props.extensions
    });
  }

  /** Highlight matching feature IDs across every tile of this consumer. */
  getSubLayerPropsByTile(tile: Tile2D<MVT2DTileContent>, layer?: Layer): Record<string, any> {
    const {uniqueIdProperty, highlightedFeatureId} = this.props;
    const state = this.state;
    const explicit = highlightedFeatureId !== null && highlightedFeatureId !== undefined;
    const featureId = explicit ? highlightedFeatureId : state.hoveredFeatureId;
    const data = Array.isArray(layer?.props.data)
      ? layer.props.data
      : getTileFeatures(tile.content || []);
    const highlightedObjectIndex =
      featureId === null || featureId === undefined
        ? -1
        : data.findIndex(
            feature =>
              (uniqueIdProperty ? feature.properties?.[uniqueIdProperty] : feature.id) ===
                featureId &&
              (explicit || feature.properties?.layerName === state.hoveredFeatureLayerName)
          );
    const bounds = tile.bbox;
    let clipBounds: NonNullable<ClipExtensionProps['clipBounds']> = CLIP_BOUNDS;
    if (layer?.props.coordinateSystem === 'cartesian' && 'left' in bounds) {
      clipBounds = [
        Math.min(bounds.left, bounds.right),
        Math.min(bounds.top, bounds.bottom),
        Math.max(bounds.left, bounds.right),
        Math.max(bounds.top, bounds.bottom)
      ];
    } else if (layer?.props.coordinateSystem === 'lnglat' && 'west' in bounds) {
      clipBounds = [bounds.west, bounds.south, bounds.east, bounds.north];
    }
    // Tile2DLayer compares props by identity before cloning a cached sublayer.
    const previous = (layer?.props as ClipExtensionProps | undefined)?.clipBounds;
    return {
      clipBounds:
        previous && clipBounds.every((value, i) => value === previous[i]) ? previous : clipBounds,
      highlightedObjectIndex,
      highlightColor: state.highlightColor || this.props.highlightColor
    };
  }

  /** Keep per-consumer highlight state rather than changing shared tile content. */
  protected _updateAutoHighlight(info: PickingInfo): void {
    const feature = info.object;
    const {uniqueIdProperty} = this.props;
    const highlightColor =
      typeof this.props.highlightColor === 'function'
        ? this.props.highlightColor(info)
        : this.props.highlightColor;
    this.setState({
      hoveredFeatureId: feature
        ? uniqueIdProperty
          ? feature.properties?.[uniqueIdProperty]
          : feature.id
        : null,
      hoveredFeatureLayerName: feature?.properties?.layerName,
      highlightColor
    });
  }

  /** Return Cartesian or geographic picked geometry without changing the cached local feature. */
  getPickingInfo(params: GetPickingInfoParams) {
    const info = super.getPickingInfo(params);
    if (info.object && params.sourceLayer?.props.coordinateSystem === 'OSMTile512') {
      info.object = getMVTDataInWGS84([info.object], info.sourceTile.index)[0];
    }
    return info;
  }
}
