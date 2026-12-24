// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Geometry} from '@luma.gl/engine';
import {mat4, vec3} from '@math.gl/core/matrix';
import {eastNorthUpToFixedFrame} from '@math.gl/geospatial/coordinates';
import {Ellipsoid} from '@math.gl/geospatial/ellipsoid';

import {
  Accessor,
  Color,
  CompositeLayer,
  CompositeLayerProps,
  CoordinateSystem,
  FilterContext,
  GlobeViewport,
  GetPickingInfoParams,
  Layer,
  LayersList,
  PickingInfo,
  Unit,
  UpdateParameters,
  Viewport,
  DefaultProps,
  LayerContext,
  _CustomProjectionViewport
} from '@deck.gl/core';
import {PointCloudLayer} from '@deck.gl/layers';
import {ScenegraphLayer} from '@deck.gl/mesh-layers';
import {default as MeshLayer} from '../mesh-layer/mesh-layer';

import {coreApi} from '@loaders.gl/core';
import {MeshAttributes} from '@loaders.gl/core/schema';
import {Tileset3D, Tile3D, TILE_TYPE} from '@loaders.gl/tiles-3d/tileset';
import {Tiles3DSource} from '@loaders.gl/tiles-3d/tiles-3d-source';
import {I3SSource} from '@loaders.gl/tiles-3d/i3s-source';
import {Tiles3DLoader} from '@loaders.gl/tiles-3d/3d-tiles';

import {toByteColor} from '../utils/normalized-color';
import {TileFrameBudget} from '../tile-layer/tile-frame-budget';

const SINGLE_DATA = [0];

/**
 * Numeric `COORDINATE_SYSTEM` values used by deck.gl before v9.3, still emitted on tile content by
 * released versions of loaders such as `@loaders.gl/tiles-3d/i3s`. Mapped back to the string constants that
 * the layers understand.
 */
const LEGACY_COORDINATE_SYSTEMS: Record<number, CoordinateSystem> = {
  [-1]: 'default',
  0: 'cartesian',
  1: 'lnglat',
  2: 'meter-offsets',
  3: 'lnglat-offsets'
};

/** @internal Exported for testing. */
export function normalizeCoordinateSystem(
  coordinateSystem: CoordinateSystem | number
): CoordinateSystem | number {
  if (typeof coordinateSystem === 'number') {
    // Unrecognized values are passed through so that the core reports `Invalid coordinateSystem`
    return LEGACY_COORDINATE_SYSTEMS[coordinateSystem] ?? coordinateSystem;
  }
  return coordinateSystem;
}

/** Byte RGBA for tiles with no point color. */
const DEFAULT_POINT_COLOR: Color = [0, 0, 0, 255];
/** Supplies the default byte RGB for mesh tiles. */
const getDefaultMeshColor = (): Color => [255, 255, 255];

const defaultProps: DefaultProps<Tile3DLayerProps> = {
  getPointColor: {type: 'accessor', value: DEFAULT_POINT_COLOR},
  pointSize: 1.0,

  // Disable async data loading (handling it in _loadTileSet)
  data: '',

  onTilesetLoad: {type: 'function', value: tileset3d => {}},
  onTileLoad: {type: 'function', value: tileHeader => {}},
  onTileUnload: {type: 'function', value: tileHeader => {}},
  onTileError: {type: 'function', value: (tile, message, url) => {}},
  _getMeshColor: {type: 'function', value: getDefaultMeshColor},
  _maxNewTilesPerFrame: {type: 'number', value: Number.MAX_SAFE_INTEGER, min: 1}
};

/** All properties supported by Tile3DLayer */
export type Tile3DLayerProps<DataT = unknown> = _Tile3DLayerProps<DataT> & CompositeLayerProps;

/** Props added by the Tile3DLayer */
type _Tile3DLayerProps<DataT> = {
  data: string;
  /** Fallback point cloud color. Plain arrays use 0–1 with Deck normalizedColors. */
  getPointColor?: Accessor<DataT, Color>;

  /** Global radius of all points in pixels. **/
  pointSize?: number;

  /** Called when Tileset JSON file is loaded. **/
  onTilesetLoad?: (tile: Tileset3D) => void;

  /** Called when a tile in the tileset hierarchy is loaded. **/
  onTileLoad?: (tile: Tile3D) => void;

  /** Called when a tile is unloaded. **/
  onTileUnload?: (tile: Tile3D) => void;

  /** Called when a tile fails to load. **/
  onTileError?: (tile: Tile3D, url: string, message: string) => void;

  /** (Experimental) Mesh color accessor. Plain arrays use 0–1 with Deck normalizedColors. */
  _getMeshColor?: (tile: Tile3D) => Color;

  /**
   * (Experimental) Maximum number of loaded glTF tiles that get a sublayer per frame.
   * Creating a sublayer uploads its tile to the GPU, so bursts of arriving tiles can stall
   * frames. Tiles over the limit wait for later frames while their parent stays visible.
   * Siblings take priority but may span frames. Existing sublayers do not count.
   * @default no limit
   */
  _maxNewTilesPerFrame?: number;
};

/** Screen margin, in pixels, added around a tile's projected bounds before comparing to a pick area. */
const PICKING_CULL_MARGIN = 2;

/** Corner order for the 8 corners of a [min, max] box. */
const BOX_CORNERS = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * Bounds of the tile's bounding volume, in meters, along the east, north and up directions at the
 * tile's origin. The content is drawn in this frame. Returns null if the tile does not have one.
 */
function getLocalBounds(tile: Tile3D): [min: number[], max: number[]] | null {
  const {center, halfAxes, radius} = tile.boundingVolume || {};
  const origin = tile.content?.cartesianOrigin;
  if (!center || !origin) {
    return null;
  }
  const frame = eastNorthUpToFixedFrame(Ellipsoid.WGS84, origin);
  const min: number[] = [];
  const max: number[] = [];
  for (let i = 0; i < 12; i += 4) {
    const x = frame[i];
    const y = frame[i + 1];
    const z = frame[i + 2];
    const offset =
      (center[0] - origin[0]) * x + (center[1] - origin[1]) * y + (center[2] - origin[2]) * z;
    const extent = halfAxes
      ? Math.abs(halfAxes[0] * x + halfAxes[1] * y + halfAxes[2] * z) +
        Math.abs(halfAxes[3] * x + halfAxes[4] * y + halfAxes[5] * z) +
        Math.abs(halfAxes[6] * x + halfAxes[7] * y + halfAxes[8] * z)
      : radius;
    min.push(offset - extent);
    max.push(offset + extent);
  }
  return [min, max];
}

/**
 * Matrix from meters east, north and up of `coordinateOrigin` to clip space. It leaves out the
 * change of the Web Mercator scale with latitude.
 */
function getLocalToClipMatrix(viewport: Viewport, coordinateOrigin: number[]): number[] {
  const origin = viewport.projectPosition(coordinateOrigin);
  const {unitsPerMeter} = viewport.getDistanceScales(coordinateOrigin);
  const matrix = mat4.translate([], viewport.viewProjectionMatrix, origin);
  if (viewport instanceof GlobeViewport) {
    // Same axes as `project_get_orientation_matrix` in the project shader module
    const [x, y, z] = vec3.normalize([], origin);
    const r = Math.hypot(x, y);
    const [eastX, eastY] = r > 0 ? [-y / r, x / r] : [1, 0];
    const east = [eastX, eastY, 0, 0];
    const north = [-z * eastY, z * eastX, x * eastY - y * eastX, 0];
    const up = [x, y, z, 0];
    mat4.multiply(matrix, matrix, [...east, ...north, ...up, 0, 0, 0, 1]);
  }
  return mat4.scale(matrix, matrix, unitsPerMeter);
}

/** Radius of the sub layer's points at the focal distance, in pixels. 0 if it does not draw points. */
function getPointRadius(layer: Layer, viewport: Viewport): number {
  const {pointSize = 0, sizeUnits} = layer.props as {pointSize?: number; sizeUnits?: Unit};
  switch (sizeUnits) {
    case 'meters':
      return pointSize * viewport.distanceScales.unitsPerMeter[2] * viewport.scale;
    case 'common':
      return pointSize * viewport.scale;
    default:
      return pointSize;
  }
}

/**
 * Whether the tile's content can be drawn inside the rectangle. Projects the tile's bounding volume
 * the way the sub layer projects the content. Returns true when this cannot be decided, so that the
 * tile is still drawn.
 */
function isTileNearRect(
  tile: Tile3D,
  layer: Layer,
  viewport: Viewport,
  rect: NonNullable<FilterContext['cullRect']>
): boolean {
  const {coordinateOrigin, coordinateSystem} = layer.props;
  if (
    !viewport.isGeospatial ||
    viewport instanceof _CustomProjectionViewport ||
    coordinateSystem !== 'meter-offsets'
  ) {
    return true;
  }
  const bounds = getLocalBounds(tile);
  if (!bounds) {
    return true;
  }

  const {projectionMatrix, focalDistance, width, height} = viewport;
  const {unitsPerMeter, unitsPerMeter2} = viewport.getDistanceScales(coordinateOrigin);
  const matrix = getLocalToClipMatrix(viewport, coordinateOrigin);
  // A point is this large at the focal distance, where w is `focalW`, and larger closer to the camera
  const pointRadius = getPointRadius(layer, viewport);
  const focalW = projectionMatrix[15] - projectionMatrix[11] * focalDistance;
  // Relative change of the scale per meter to the north, as in `project_offset_` in the project
  // shader module. It keeps the edges of the box straight, so the corners bound everything inside.
  const scaleSlope = unitsPerMeter2[0] / unitsPerMeter[0];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const corner of BOX_CORNERS) {
    const y = bounds[(corner >> 1) & 1][1];
    const scale = 1 + scaleSlope * y;
    const x = bounds[corner & 1][0] * scale;
    const z = bounds[corner >> 2][2] * scale;
    const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
    if (!(w > 0)) {
      // A corner at or behind the camera has no usable screen position
      return true;
    }
    const clipX = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
    const clipY = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
    const screenX = ((clipX / w + 1) / 2) * width;
    const screenY = ((1 - clipY / w) / 2) * height;
    const margin = PICKING_CULL_MARGIN + (pointRadius * focalW) / w;
    minX = Math.min(minX, screenX - margin);
    maxX = Math.max(maxX, screenX + margin);
    minY = Math.min(minY, screenY - margin);
    maxY = Math.max(maxY, screenY + margin);
  }

  // The pick area is in canvas pixels, the projection is relative to the viewport
  const left = rect.x - viewport.x;
  const top = rect.y - viewport.y;
  return maxX >= left && minX <= left + rect.width && maxY >= top && minY <= top + rect.height;
}

/** Render 3d tiles data formatted according to the [3D Tiles Specification](https://www.opengeospatial.org/standards/3DTiles) and [`ESRI I3S`](https://github.com/Esri/i3s-spec) */
export default class Tile3DLayer<DataT = any, ExtraPropsT extends {} = {}> extends CompositeLayer<
  ExtraPropsT & Required<_Tile3DLayerProps<DataT>>
> {
  static defaultProps = defaultProps;
  static layerName = 'Tile3DLayer';

  state!: {
    activeViewports: {};
    frameNumber?: number;
    lastUpdatedViewports: {[viewportId: string]: Viewport} | null;
    layerMap: {[layerId: string]: any};
    /** Color convention applied to cached tile sublayers. */
    normalizedColors?: boolean;
    tileset3d: Tileset3D | null;
    /** Per-frame budget for `_maxNewTilesPerFrame`, shared by successive updates */
    tileFrameBudget?: TileFrameBudget;
    /** Whether the latest render left tiles waiting for a later frame */
    hasDeferredTiles?: boolean;
  };

  initializeState() {
    // prop verification
    this.state = {
      layerMap: {},
      tileset3d: null,
      activeViewports: {},
      lastUpdatedViewports: null
    };
  }

  get isLoaded(): boolean {
    return Boolean(
      this.state?.tileset3d?.isLoaded() && !this.state.hasDeferredTiles && super.isLoaded
    );
  }

  shouldUpdateState({changeFlags}: UpdateParameters<this>): boolean {
    return changeFlags.somethingChanged;
  }

  updateState({props, oldProps, changeFlags}: UpdateParameters<this>): void {
    if (props.data && props.data !== oldProps.data) {
      // The load is async, so report its errors here. Deck catches only synchronous errors.
      const tilesetUrl = props.data;
      this._loadTileset(tilesetUrl).catch(error => {
        // Ignore the error if the layer was removed or now loads other data
        const layer = this.getCurrentLayer();
        if (layer && layer.props.data === tilesetUrl) {
          layer.raiseError(error, 'loading tileset');
        }
      });
    }

    if (changeFlags.viewportChanged) {
      const {activeViewports} = this.state;
      const viewportsNumber = Object.keys(activeViewports).length;
      if (viewportsNumber) {
        this._updateTileset(activeViewports);
        this.state.lastUpdatedViewports = activeViewports;
        this.state.activeViewports = {};
      }
    }
    const normalizedColors = this.usesNormalizedColors();
    if (
      changeFlags.propsChanged ||
      changeFlags.updateTriggersChanged ||
      normalizedColors !== this.state.normalizedColors
    ) {
      this.state.normalizedColors = normalizedColors;
      const {layerMap} = this.state;
      for (const key in layerMap) {
        layerMap[key].needsUpdate = true;
      }
    }
  }

  finalizeState(context: LayerContext): void {
    this.state.tileFrameBudget?.finalize();
    this.state.tileset3d?.destroy();
    this.state.tileset3d = null;
    this.state.layerMap = {};
    this.state.activeViewports = {};
    this.state.lastUpdatedViewports = null;
    super.finalizeState(context);
  }

  activateViewport(viewport: Viewport): void {
    const {activeViewports, lastUpdatedViewports} = this.state;
    this.internalState!.viewport = viewport;

    activeViewports[viewport.id] = viewport;
    const lastViewport = lastUpdatedViewports?.[viewport.id];
    if (!lastViewport || !viewport.equals(lastViewport)) {
      this.setChangeFlags({viewportChanged: true});
      this.setNeedsUpdate();
    }
  }

  getPickingInfo({info, sourceLayer}: GetPickingInfoParams) {
    const sourceTile = sourceLayer && (sourceLayer.props as any).tile;
    if (info.picked) {
      info.object = sourceTile;
    }
    (info as any).sourceTile = sourceTile;

    return info;
  }

  filterSubLayer({layer, viewport, cullRect, isPicking}: FilterContext): boolean {
    // All sublayers will have a tile prop
    const {tile} = layer.props as unknown as {tile: Tile3D};
    const {id: viewportId} = viewport;
    if (!tile.selected || !tile.viewportIds.includes(viewportId)) {
      return false;
    }

    // When picking, skip tiles that cannot be drawn in the pick area.
    // Avoids unnecessary draw calls.
    if (isPicking && cullRect && !isTileNearRect(tile, layer, viewport, cullRect)) {
      return false;
    }

    return true;
  }

  protected _updateAutoHighlight(info: PickingInfo): void {
    const sourceTile = (info as any).sourceTile;
    const layerCache = this.state.layerMap[sourceTile?.id];
    if (layerCache && layerCache.layer) {
      layerCache.layer.updateAutoHighlight(info);
    }
  }

  private async _loadTileset(tilesetUrl: string): Promise<void> {
    const loadOptions = this.props.loadOptions || {};

    // The first of `loaders` decodes the tiles; 3D Tiles is the default format
    const loader = this.props.loaders?.[0] ?? Tiles3DLoader;

    // Extract tileset-specific options so they are passed to the Tileset3D constructor
    const {tileset: tilesetOptions, ...remainingLoadOptions} = loadOptions;

    const options = {loadOptions: {...remainingLoadOptions}, ...tilesetOptions};
    const sourceInput = {url: tilesetUrl, loader, coreApi};
    const source =
      loader.id === 'i3s'
        ? new I3SSource(sourceInput, options.loadOptions)
        : new Tiles3DSource(sourceInput, options.loadOptions);

    const tileset3d = new Tileset3D(source, {
      onTileLoad: this._onTileLoad.bind(this),
      onTileUnload: this._onTileUnload.bind(this),
      onTileError: this.props.onTileError,
      onUpdate: () => this.setNeedsUpdate(),
      ...options
    });

    await tileset3d.tilesetInitializationPromise;

    this.setState({
      tileset3d,
      layerMap: {}
    });

    this._updateTileset(this.state.activeViewports);
    this.props.onTilesetLoad(tileset3d);
  }

  private _onTileLoad(tileHeader: Tile3D): void {
    const {lastUpdatedViewports} = this.state;
    // Mark as not yet drawn so transition hold keeps previous tiles
    // visible until this tile's sublayer renders for the first time
    tileHeader.tileDrawn = false;
    this.props.onTileLoad(tileHeader);
    this._updateTileset(lastUpdatedViewports);
    this.setNeedsUpdate();
  }

  private _onTileUnload(tileHeader: Tile3D): void {
    // Was cleaned up from tileset cache. We no longer need to track it.
    delete this.state.layerMap[tileHeader.id];
    this.props.onTileUnload(tileHeader);
  }

  private _updateTileset(viewports: {[viewportId: string]: Viewport} | null): void {
    if (!viewports) {
      return;
    }
    const {tileset3d} = this.state;
    const {timeline} = this.context;
    const viewportsNumber = Object.keys(viewports).length;
    if (!timeline || !viewportsNumber || !tileset3d) {
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    tileset3d.selectTiles(Object.values(viewports)).then(frameNumber => {
      const tilesetChanged = this.state.frameNumber !== frameNumber;
      if (tilesetChanged) {
        this.setState({frameNumber});
      }
    });
  }

  private _getSubLayer(
    tileHeader: Tile3D,
    oldLayer?: Layer
  ): MeshLayer<DataT> | PointCloudLayer<DataT> | ScenegraphLayer<DataT> | null {
    if (!tileHeader.content) {
      return null;
    }

    switch (tileHeader.type as TILE_TYPE) {
      case TILE_TYPE.POINTCLOUD:
        return this._makePointCloudLayer(tileHeader, oldLayer as PointCloudLayer<DataT>);
      case TILE_TYPE.SCENEGRAPH:
        return this._make3DModelLayer(tileHeader);
      case TILE_TYPE.MESH:
        return this._makeSimpleMeshLayer(tileHeader, oldLayer as MeshLayer<DataT>);
      default:
        throw new Error(`Tile3DLayer: Failed to render layer of type ${tileHeader.content.type}`);
    }
  }

  private _makePointCloudLayer(
    tileHeader: Tile3D,
    oldLayer?: PointCloudLayer<DataT>
  ): PointCloudLayer<DataT> | null {
    const {attributes, pointCount, constantRGBA, cartographicOrigin, modelMatrix} =
      tileHeader.content;
    const {positions, normals, colors} = attributes;

    if (!positions) {
      return null;
    }
    const data = (oldLayer && oldLayer.props.data) || {
      header: {
        vertexCount: pointCount
      },
      attributes: {
        POSITION: positions,
        NORMAL: normals,
        COLOR_0: colors
      }
    };

    const {pointSize, getPointColor} = this.props;
    let color = getPointColor;
    if (!constantRGBA && getPointColor !== DEFAULT_POINT_COLOR && this.usesNormalizedColors()) {
      color =
        typeof getPointColor === 'function'
          ? (object, info) => toByteColor(getPointColor(object, info))
          : toByteColor(getPointColor);
    }
    const SubLayerClass = this.getSubLayerClass('pointcloud', PointCloudLayer);
    return new SubLayerClass(
      {
        pointSize
      },
      this.getSubLayerProps({
        id: 'pointcloud',
        updateTriggers: {
          getColor: [this.props.updateTriggers.getPointColor, this.state.normalizedColors]
        }
      }),
      {
        id: `${this.id}-pointcloud-${tileHeader.id}`,
        tile: tileHeader,
        data,
        coordinateSystem: 'meter-offsets',
        coordinateOrigin: cartographicOrigin,
        modelMatrix,
        getColor: constantRGBA || color,
        _offset: 0
      }
    );
  }

  private _make3DModelLayer(tileHeader: Tile3D): ScenegraphLayer<DataT> {
    const {gltf, instances, cartographicOrigin, modelMatrix} = tileHeader.content;

    const SubLayerClass = this.getSubLayerClass('scenegraph', ScenegraphLayer);

    return new SubLayerClass(
      {
        _lighting: 'pbr'
      },
      this.getSubLayerProps({
        id: 'scenegraph'
      }),
      {
        id: `${this.id}-scenegraph-${tileHeader.id}`,
        tile: tileHeader,
        data: instances || SINGLE_DATA,
        scenegraph: gltf,

        coordinateSystem: 'meter-offsets',
        coordinateOrigin: cartographicOrigin,
        modelMatrix,
        getTransformMatrix: instance => instance.modelMatrix,
        getPosition: [0, 0, 0],
        _offset: 0,
        onFirstDraw: () => {
          tileHeader.tileDrawn = true;
        }
      }
    );
  }

  private _makeSimpleMeshLayer(tileHeader: Tile3D, oldLayer?: MeshLayer<DataT>): MeshLayer<DataT> {
    const content = tileHeader.content;
    const {
      attributes,
      indices,
      modelMatrix,
      cartographicOrigin,
      coordinateSystem = 'meter-offsets',
      material,
      featureIds
    } = content;
    const {_getMeshColor} = this.props;
    const color = _getMeshColor(tileHeader);
    const normalize = _getMeshColor !== getDefaultMeshColor && this.usesNormalizedColors();

    const geometry =
      (oldLayer && oldLayer.props.mesh) ||
      new Geometry({
        topology: 'triangle-list',
        attributes: getMeshGeometry(attributes),
        indices
      });

    const SubLayerClass = this.getSubLayerClass('mesh', MeshLayer);

    return new SubLayerClass(
      this.getSubLayerProps({
        id: 'mesh'
      }),
      {
        id: `${this.id}-mesh-${tileHeader.id}`,
        tile: tileHeader,
        mesh: geometry,
        data: SINGLE_DATA,
        getColor: normalize ? toByteColor(color) : color,
        pbrMaterial: material,
        modelMatrix,
        coordinateOrigin: cartographicOrigin,
        coordinateSystem: normalizeCoordinateSystem(coordinateSystem),
        featureIds,
        _offset: 0
      }
    );
  }

  /** Returns the selected glTF tiles whose first sublayer must wait for a later frame. */
  private _getDeferredTiles(tiles: Tile3D[]): Set<Tile3D> | null {
    const {_maxNewTilesPerFrame} = this.props;
    if (_maxNewTilesPerFrame === Number.MAX_SAFE_INTEGER) {
      return null;
    }
    const {layerMap} = this.state;
    // Only glTF tiles report their first draw, which keeps their parent visible while they wait.
    const newTiles = tiles.filter(
      tile =>
        tile.selected &&
        tile.content &&
        tile.type === TILE_TYPE.SCENEGRAPH &&
        !layerMap[tile.id]?.layer
    );
    // Prioritize siblings so loaders.gl can release their parent sooner.
    const siblingsOrder = new Map<Tile3D | null, number>();
    newTiles.forEach((tile, index) => {
      if (!siblingsOrder.has(tile.parent)) {
        siblingsOrder.set(tile.parent, index);
      }
    });
    const budget = (this.state.tileFrameBudget ??= new TileFrameBudget());
    return budget.getDeferredTiles(
      _maxNewTilesPerFrame,
      0,
      newTiles,
      tile => siblingsOrder.get(tile.parent)!,
      () => this.getCurrentLayer()?.setNeedsUpdate()
    );
  }

  renderLayers(): Layer | null | LayersList {
    const {tileset3d, layerMap} = this.state;
    if (!tileset3d) {
      return null;
    }

    // Budget the same headers we render. loaders.gl keeps one per id across views.
    const tiles = tileset3d.tiles as Tile3D[];
    const deferredTiles = this._getDeferredTiles(tiles);
    this.state.hasDeferredTiles = Boolean(deferredTiles);
    return tiles
      .map(tile => {
        const layerCache = (layerMap[tile.id] = layerMap[tile.id] || {tile});
        let {layer} = layerCache;
        if (tile.selected && !deferredTiles?.has(tile) && (!layer || layerCache.needsUpdate)) {
          // A new sublayer already uses the latest props, including changes while it waited.
          layer = this._getSubLayer(tile, layer);
          layerCache.needsUpdate = false;
        }
        layerCache.layer = layer;
        return layer;
      })
      .filter(Boolean);
  }
}

function getMeshGeometry(contentAttributes: MeshAttributes): MeshAttributes {
  const attributes: MeshAttributes = {};
  attributes.positions = {
    ...contentAttributes.positions,
    value: new Float32Array(contentAttributes.positions.value)
  };
  if (contentAttributes.normals) {
    attributes.normals = contentAttributes.normals;
  }
  if (contentAttributes.texCoords) {
    attributes.texCoords = contentAttributes.texCoords;
  }
  if (contentAttributes.colors) {
    attributes.colors = contentAttributes.colors;
  }
  if (contentAttributes.uvRegions) {
    attributes.uvRegions = contentAttributes.uvRegions;
  }
  return attributes;
}
