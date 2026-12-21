// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Geometry} from '@luma.gl/engine';

import {
  Accessor,
  Color,
  CompositeLayer,
  CompositeLayerProps,
  CoordinateSystem,
  FilterContext,
  GetPickingInfoParams,
  Layer,
  LayersList,
  PickingInfo,
  UpdateParameters,
  Viewport,
  DefaultProps,
  LayerContext,
  WebMercatorViewport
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
  _getMeshColor: {type: 'function', value: getDefaultMeshColor}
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
};

/** Screen margin, in pixels, added around a tile's projected bounds before comparing to a pick area. */
const PICKING_CULL_MARGIN = 2;

/** Corner order for the 8 corners of a cartographic [min, max] box. */
const BOX_CORNERS = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * Whether the tile's bounding box, projected to the screen and widened by `margin` pixels,
 * overlaps the rectangle. Returns true when this cannot be decided, so that the tile is still drawn.
 */
function isTileNearRect(
  tile: Tile3D,
  viewport: Viewport,
  rect: NonNullable<FilterContext['cullRect']>,
  margin: number
): boolean {
  // Web Mercator maps a longitude/latitude box to a box, so its corners bound it on screen.
  // Other projections, such as a globe, curve the box outside its corners.
  if (!(viewport instanceof WebMercatorViewport)) {
    return true;
  }
  let bounds: [number[], number[]];
  try {
    bounds = tile.boundingBox;
  } catch {
    return true;
  }
  if (!bounds) {
    return true;
  }
  const [min, max] = bounds;
  // Keep very large boxes, such as a global root tile, which can cross the antimeridian
  if (max[0] - min[0] > 10 || max[1] - min[1] > 10) {
    return true;
  }

  const {viewProjectionMatrix, width, height} = viewport;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const corner of BOX_CORNERS) {
    const common = viewport.projectPosition([
      corner & 1 ? max[0] : min[0],
      corner & 2 ? max[1] : min[1],
      corner & 4 ? max[2] : min[2]
    ]);
    const [x, y, z] = common;
    const w =
      viewProjectionMatrix[3] * x +
      viewProjectionMatrix[7] * y +
      viewProjectionMatrix[11] * z +
      viewProjectionMatrix[15];
    if (!(w > 0)) {
      // A corner at or behind the camera has no usable screen position
      return true;
    }
    const clipX =
      viewProjectionMatrix[0] * x +
      viewProjectionMatrix[4] * y +
      viewProjectionMatrix[8] * z +
      viewProjectionMatrix[12];
    const clipY =
      viewProjectionMatrix[1] * x +
      viewProjectionMatrix[5] * y +
      viewProjectionMatrix[9] * z +
      viewProjectionMatrix[13];
    const screenX = ((clipX / w + 1) / 2) * width;
    const screenY = ((1 - clipY / w) / 2) * height;
    minX = Math.min(minX, screenX);
    maxX = Math.max(maxX, screenX);
    minY = Math.min(minY, screenY);
    maxY = Math.max(maxY, screenY);
  }

  // The pick area is in canvas pixels, the projection is relative to the viewport
  const left = rect.x - viewport.x;
  const top = rect.y - viewport.y;
  return (
    maxX + margin >= left &&
    minX - margin <= left + rect.width &&
    maxY + margin >= top &&
    minY - margin <= top + rect.height
  );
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
    return Boolean(this.state?.tileset3d?.isLoaded() && super.isLoaded);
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

    // When picking, skip tiles whose bounding volume does not reach the pick area on screen.
    // Avoids unnecessary draw calls.
    if (isPicking && cullRect) {
      // Points are drawn, and picked, up to `pointSize` pixels outside the tile's bounds
      const {pointSize, sizeUnits} = layer.props as {pointSize?: number; sizeUnits?: string};
      if (pointSize !== undefined && sizeUnits !== 'pixels') {
        return true;
      }
      const margin = PICKING_CULL_MARGIN + (pointSize ?? 0);
      if (!isTileNearRect(tile, viewport, cullRect, margin)) {
        return false;
      }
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

  renderLayers(): Layer | null | LayersList {
    const {tileset3d, layerMap} = this.state;
    if (!tileset3d) {
      return null;
    }

    // loaders.gl doesn't provide a type for tileset3d.tiles
    return (tileset3d.tiles as Tile3D[])
      .map(tile => {
        const layerCache = (layerMap[tile.id] = layerMap[tile.id] || {tile});
        let {layer} = layerCache;
        if (tile.selected) {
          // render selected tiles
          if (!layer) {
            // create layer
            layer = this._getSubLayer(tile);
          } else if (layerCache.needsUpdate) {
            // props have changed, rerender layer
            layer = this._getSubLayer(tile, layer);
            layerCache.needsUpdate = false;
          }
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
