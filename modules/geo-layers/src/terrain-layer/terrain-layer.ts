// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  Color,
  CompositeLayer,
  CompositeLayerProps,
  DefaultProps,
  _CustomProjectionViewport as CustomProjectionViewport,
  GlobeViewport,
  Layer,
  LayersList,
  Material,
  TextureSource,
  UpdateParameters
} from '@deck.gl/core';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {lngLatToWorld, worldToLngLat} from '@math.gl/geospatial/web-mercator';
import type {MeshAttributes} from '@loaders.gl/core/schema';
import {TerrainWorkerLoader} from '@loaders.gl/raster/terrain';
import TileLayer, {TileLayerProps} from '../tile-layer/tile-layer';
import type {
  Bounds,
  GeoBoundingBox,
  TileBoundingBox,
  TileLoadProps,
  ZRange
} from '../tileset-2d/index';
import {getURLFromTemplate, Tile2DHeader, URLTemplate, urlType} from '../tileset-2d/index';

import {toByteColor} from '../utils/normalized-color';

const DUMMY_DATA = [1];
const TILE_OVERLAP_PIXELS = 1;
const MIN_TERRAIN_MESH_MAX_ERROR = 1;
const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

/** Web Mercator world width in common units. */
const WEB_MERCATOR_WORLD_SIZE = 512;

/** Byte RGB used for terrain with no texture or application color. */
const DEFAULT_TERRAIN_COLOR: Color = [255, 255, 255];

const defaultProps: DefaultProps<TerrainLayerProps> = {
  ...TileLayer.defaultProps,
  // Image url that encodes height data
  elevationData: urlType,
  // Image url to use as texture
  texture: {...urlType, optional: true},
  // Martini error tolerance in meters, smaller number -> more detailed mesh
  meshMaxError: {type: 'number', value: 4.0},
  // Bounding box of the terrain image, [minX, minY, maxX, maxY] in world coordinates
  bounds: {type: 'array', value: null, optional: true, compare: true},
  // Color to use if texture is unavailable
  color: {type: 'color', value: DEFAULT_TERRAIN_COLOR},
  // Object to decode height data, from (r, g, b) to height in meters
  elevationDecoder: {
    type: 'object',
    value: {
      rScaler: 1,
      gScaler: 0,
      bScaler: 0,
      offset: 0
    }
  },
  // Same as SimpleMeshLayer wireframe
  wireframe: false,
  material: true,

  loaders: [TerrainWorkerLoader]
};

// Preserve the difference between a single image and an array of tile URLs in shallow comparisons.
function urlTemplateToUpdateTrigger(template: URLTemplate): string {
  return JSON.stringify(template);
}

function getOverlappedBounds(bounds: Bounds, tileSize: number, clampLngLat: boolean): Bounds {
  const xPad = ((bounds[2] - bounds[0]) / tileSize) * TILE_OVERLAP_PIXELS;
  const yPad = ((bounds[3] - bounds[1]) / tileSize) * TILE_OVERLAP_PIXELS;
  const overlappedBounds: Bounds = [
    bounds[0] - xPad,
    bounds[1] - yPad,
    bounds[2] + xPad,
    bounds[3] + yPad
  ];

  if (!clampLngLat) {
    return overlappedBounds;
  }

  return [
    Math.max(overlappedBounds[0], -MAX_LONGITUDE),
    Math.max(overlappedBounds[1], -MAX_LATITUDE),
    Math.min(overlappedBounds[2], MAX_LONGITUDE),
    Math.min(overlappedBounds[3], MAX_LATITUDE)
  ];
}

/**
 * Returns the origin of a mesh in the CRS of a custom projection: the center of its WGS84 bounds,
 * in whole CRS units. The mesh positions are offsets from this origin. Its height is 0, so the
 * heights of the mesh stay absolute.
 */
function getMeshOrigin(
  viewport: CustomProjectionViewport,
  bounds: Bounds | null
): [number, number, number] {
  if (!bounds) {
    return [0, 0, 0];
  }
  const converter = viewport.crs.converter.WGS84;
  const [west, south, east, north] = bounds;
  const [x, y] = converter.from(converter.normalize([(west + east) / 2, (south + north) / 2, 0]));
  return [Math.round(x), Math.round(y), 0];
}

/**
 * Converts the positions of a mesh to the CRS of a custom projection. `toLngLat` converts the
 * horizontal mesh coordinates to WGS84. The sublayer draws the result with
 * `coordinateSystem: 'cartesian'`, because the view does not convert the vertices of a mesh.
 * The positions are offsets from `origin`: the GPU receives positions in float32, which cannot
 * keep the precision of large CRS coordinates.
 */
function convertMeshToCRS(
  mesh: MeshAttributes,
  viewport: CustomProjectionViewport,
  toLngLat: (xy: number[]) => number[],
  origin: number[]
): MeshAttributes {
  // The loader returns a mesh with a header and attributes, not the attributes alone
  const {header, attributes} = mesh as unknown as TerrainMesh;
  const converter = viewport.crs.converter.WGS84;
  const name = attributes.POSITION ? 'POSITION' : 'positions';
  const source = attributes[name].value;
  const positions = new Float32Array(source.length);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < source.length; i += 3) {
    const [lng, lat] = toLngLat([source[i], source[i + 1]]);
    const position = converter.from(converter.normalize([lng, lat, source[i + 2]]));
    for (let axis = 0; axis < 3; axis++) {
      const value = (position[axis] ?? 0) - origin[axis];
      positions[i + axis] = value;
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }
  const convertedAttributes: MeshAttributes = {
    ...attributes,
    [name]: {...attributes[name], value: positions}
  };
  // Let SimpleMeshLayer derive normals from the projected positions.
  delete convertedAttributes.NORMAL;
  delete convertedAttributes.normals;
  const result: TerrainMesh = {
    ...mesh,
    header: {...header, boundingBox: [min, max]},
    attributes: convertedAttributes
  };
  return result as unknown as MeshAttributes;
}

/** Returns the WGS84 bounds of a tile of a geospatial view */
function getTileBounds({bbox}: {bbox: TileBoundingBox}): Bounds {
  const {west, south, east, north} = bbox as GeoBoundingBox;
  return [west, south, east, north];
}

function getEffectiveMeshMaxError(meshMaxError: number): number {
  if (!Number.isFinite(meshMaxError) || meshMaxError <= 0) {
    return MIN_TERRAIN_MESH_MAX_ERROR;
  }
  return Math.max(meshMaxError, MIN_TERRAIN_MESH_MAX_ERROR);
}

type ElevationDecoder = {rScaler: number; gScaler: number; bScaler: number; offset: number};
type TerrainLoadProps = {
  bounds: Bounds;
  elevationData: string | null;
  elevationDecoder: ElevationDecoder;
  meshMaxError: number;
  signal?: AbortSignal;
};

type MeshAndTexture = [MeshAttributes | null, TextureSource | null];
type MeshBoundingBox = [min: number[], max: number[]];
type MeshWithBoundingBox = MeshAttributes & {
  header?: {
    boundingBox?: MeshBoundingBox;
  };
};
/** Mesh that the terrain loader returns: a header with a bounding box, and the attributes. */
type TerrainMesh = {
  header?: {
    boundingBox?: MeshBoundingBox;
  };
  attributes: MeshAttributes;
};

/** A single mesh and the CRS origin from which its vertices are offset. */
type ProjectedTerrain = {
  /** Mesh with positions relative to the origin. */
  mesh: MeshAttributes;
  /** Origin in the CRS of the mesh. */
  origin: [number, number, number];
};

/** All properties supported by TerrainLayer */
export type TerrainLayerProps = _TerrainLayerProps &
  TileLayerProps<MeshAndTexture> &
  CompositeLayerProps;

/** Props added by the TerrainLayer */
type _TerrainLayerProps = {
  /** Image url that encodes height data. **/
  elevationData: URLTemplate;

  /** Image url to use as texture. **/
  texture?: URLTemplate;

  /** Martini error tolerance in meters, smaller number -> more detailed mesh. **/
  meshMaxError?: number;

  /** Bounding box of the terrain image, [minX, minY, maxX, maxY] in world coordinates. **/
  bounds?: Bounds | null;

  /** Color to use if texture is unavailable. Plain arrays use 0–1 with Deck normalizedColors. */
  color?: Color;

  /** Object to decode height data, from (r, g, b) to height in meters. **/
  elevationDecoder?: ElevationDecoder;

  /** Whether to render the mesh in wireframe mode. **/
  wireframe?: boolean;

  /** Material props for lighting effect. **/
  material?: Material;
};

/** Render mesh surfaces from height map images. */
export default class TerrainLayer<ExtraPropsT extends {} = {}> extends CompositeLayer<
  ExtraPropsT & Required<_TerrainLayerProps & Required<TileLayerProps<MeshAndTexture>>>
> {
  static defaultProps = defaultProps;
  static layerName = 'TerrainLayer';

  /** Terrain data and load state. */
  state!: {
    isTiled?: boolean;
    /** Single mesh or its load promise for a view without a custom projection. */
    terrain?: MeshAttributes | Promise<MeshAttributes> | null;
    /** Pending single-mesh request for a custom projection. Null once the request settles. */
    projectedTerrainRequest?: Promise<ProjectedTerrain | null> | null;
    /** Most recent single mesh loaded for the current custom projection. */
    projectedTerrain?: ProjectedTerrain | null;
    /** The CRS of the custom projection that the mesh is in */
    crs?: string | null;
    zRange?: ZRange | null;
  };

  /** Returns true when the terrain and its sublayers are loaded. */
  override get isLoaded(): boolean {
    return !this.state?.projectedTerrainRequest && super.isLoaded;
  }

  /** Reloads a single mesh when its inputs or CRS change. */
  updateState({props, oldProps}: UpdateParameters<this>): void {
    const elevationDataChanged = !urlType.equal(props.elevationData, oldProps.elevationData);
    if (elevationDataChanged) {
      const {elevationData} = props;
      const isTiled =
        elevationData && (Array.isArray(elevationData) || isTileSetURL(elevationData));
      this.setState({
        isTiled,
        zRange: null,
        ...(isTiled && {projectedTerrain: null, projectedTerrainRequest: null})
      });
    }

    // Reloading for single terrain mesh
    const shouldReload =
      elevationDataChanged ||
      props.meshMaxError !== oldProps.meshMaxError ||
      props.elevationDecoder !== oldProps.elevationDecoder ||
      props.bounds !== oldProps.bounds;

    // In a custom projection, the mesh is in the CRS of the view: see convertMeshToCRS.
    // Key on the CRS only: the view resolution does not change the mesh or its origin.
    const {viewport} = this.context;
    const crs = viewport instanceof CustomProjectionViewport ? viewport.crs.signature : null;
    if (!this.state.isTiled && (shouldReload || crs !== (this.state.crs ?? null))) {
      // When state.isTiled, elevationData cannot be an array
      const terrain = this.loadTerrain(props as TerrainLoadProps);
      if (viewport instanceof CustomProjectionViewport && terrain) {
        const origin = getMeshOrigin(viewport, props.bounds);
        const projectedTerrainRequest = terrain.then(mesh =>
          mesh ? {mesh: convertMeshToCRS(mesh, viewport, lngLat => lngLat, origin), origin} : null
        );
        this.setState({
          crs,
          terrain: null,
          projectedTerrain: crs === this.state.crs ? this.state.projectedTerrain : null,
          projectedTerrainRequest
        });
        void this.resolveProjectedTerrain(projectedTerrainRequest);
      } else {
        this.setState({terrain, crs, projectedTerrain: null, projectedTerrainRequest: null});
      }
    }
  }

  /** Clears the current request when it settles and publishes the mesh and origin on success. */
  private async resolveProjectedTerrain(request: Promise<ProjectedTerrain | null>): Promise<void> {
    try {
      const projectedTerrain = await request;
      const layer = this.getCurrentLayer() as this | null;
      if (layer?.state.projectedTerrainRequest === request) {
        layer.setState({projectedTerrain, projectedTerrainRequest: null});
      }
    } catch (error) {
      const layer = this.getCurrentLayer() as this | null;
      if (layer?.state.projectedTerrainRequest === request) {
        layer.setState({projectedTerrainRequest: null});
        const meshLayer = layer.getSubLayers()[0] ?? layer;
        meshLayer.raiseError(error as Error, `loading mesh of ${meshLayer}`);
      }
    }
  }

  loadTerrain({
    elevationData,
    bounds,
    elevationDecoder,
    meshMaxError,
    signal
  }: TerrainLoadProps): Promise<MeshAttributes> | null {
    if (!elevationData) {
      return null;
    }
    const effectiveMeshMaxError = getEffectiveMeshMaxError(meshMaxError);
    let loadOptions = this.getLoadOptions();
    loadOptions = {
      ...loadOptions,
      terrain: {
        skirtHeight: this.state.isTiled ? effectiveMeshMaxError * 2 : 0,
        ...loadOptions?.terrain,
        shape: 'mesh',
        bounds,
        meshMaxError: effectiveMeshMaxError,
        elevationDecoder
      }
    };
    const {fetch} = this.props;
    return fetch(elevationData, {propName: 'elevationData', layer: this, loadOptions, signal});
  }

  getTiledTerrainData(tile: TileLoadProps): Promise<MeshAndTexture> {
    const {elevationData, fetch, texture, elevationDecoder, meshMaxError} = this.props;
    // Tile requests run outside the layer update, when the shared context holds the last drawn
    // view. Use the view that this layer is drawn in.
    const viewport = this.internalState?.viewport || this.context.viewport;
    const dataUrl = getURLFromTemplate(elevationData, tile);
    const textureUrl = texture && getURLFromTemplate(texture, tile);

    const {signal} = tile;
    let bottomLeft = [0, 0] as [number, number];
    let topRight = [0, 0] as [number, number];
    const isCustomProjection = viewport instanceof CustomProjectionViewport;
    if (isCustomProjection) {
      // Build the mesh on the Web Mercator grid of the tile images, then convert its vertices
      const bbox = tile.bbox as GeoBoundingBox;
      bottomLeft = lngLatToWorld([bbox.west, bbox.south]) as [number, number];
      topRight = lngLatToWorld([bbox.east, bbox.north]) as [number, number];
    } else if (viewport.isGeospatial) {
      const bbox = tile.bbox as GeoBoundingBox;
      bottomLeft = viewport.projectFlat([bbox.west, bbox.south]);
      topRight = viewport.projectFlat([bbox.east, bbox.north]);
    } else {
      const bbox = tile.bbox as Exclude<TileBoundingBox, GeoBoundingBox>;
      bottomLeft = [bbox.left, bbox.bottom];
      topRight = [bbox.right, bbox.top];
    }
    const bounds: Bounds = [bottomLeft[0], bottomLeft[1], topRight[0], topRight[1]];
    const overlappedBounds = getOverlappedBounds(
      bounds,
      this.props.tileSize,
      viewport instanceof GlobeViewport
    );
    if (isCustomProjection) {
      // Keep overlap vertices from wrapping across the antimeridian during reprojection.
      overlappedBounds[0] = Math.max(overlappedBounds[0], 0);
      overlappedBounds[2] = Math.min(overlappedBounds[2], WEB_MERCATOR_WORLD_SIZE);
    }

    let terrain = this.loadTerrain({
      elevationData: dataUrl,
      bounds: overlappedBounds,
      elevationDecoder,
      meshMaxError,
      signal
    });
    if (isCustomProjection && terrain) {
      const origin = getMeshOrigin(viewport, getTileBounds(tile));
      terrain = terrain.then(
        mesh => mesh && convertMeshToCRS(mesh, viewport, worldToLngLat, origin)
      );
    }
    const surface = textureUrl
      ? // If surface image fails to load, the tile should still be displayed
        fetch(textureUrl, {propName: 'texture', layer: this, loaders: [], signal}).catch(_ => null)
      : Promise.resolve(null);

    return Promise.all([terrain, surface]);
  }

  renderSubLayers(
    props: TileLayerProps<MeshAndTexture> & {
      id: string;
      data: MeshAndTexture;
      tile: Tile2DHeader<MeshAndTexture>;
    }
  ) {
    const SubLayerClass = this.getSubLayerClass('mesh', SimpleMeshLayer);

    const {wireframe, material} = this.props;
    const {data} = props;

    if (!data) {
      return null;
    }

    const [mesh, texture] = data;

    const {viewport} = this.context;
    // Bounds are baked with projectFlat. In GlobeView projectFlat is identity,
    // so tiled terrain meshes are in lng/lat degrees instead of common-space
    // web-mercator units.
    // In a custom projection, the meshes are in the CRS of the view: see convertMeshToCRS
    const isGlobe = viewport instanceof GlobeViewport;
    const boundingBox = (mesh as MeshWithBoundingBox | null)?.header?.boundingBox;
    const hasLngLatBounds =
      boundingBox &&
      boundingBox.every(
        ([x, y]) =>
          x >= -MAX_LONGITUDE && x <= MAX_LONGITUDE && y >= -MAX_LATITUDE && y <= MAX_LATITUDE
      );
    const coordinateSystem = isGlobe && hasLngLatBounds ? 'lnglat' : 'cartesian';

    return new SubLayerClass(props, {
      data: DUMMY_DATA,
      mesh,
      texture,
      _instanced: false,
      coordinateSystem,
      ...(viewport instanceof CustomProjectionViewport && {
        coordinateOrigin: getMeshOrigin(viewport, getTileBounds(props.tile))
      }),
      getPosition: d => [0, 0, 0],
      getColor: this.getTerrainColor(),
      wireframe,
      material
    });
  }

  /** Updates the elevation range used for tile selection. */
  onViewportLoad(tiles?: Tile2DHeader<MeshAndTexture>[]): void {
    if (!tiles) {
      return;
    }

    const {zRange} = this.state;
    // TileLayer takes zRange in meters. The meshes of a custom projection are in its CRS, whose
    // height unit can differ: see convertMeshToCRS
    const viewport = this.internalState?.viewport || this.context.viewport;
    const metersPerUnit =
      viewport instanceof CustomProjectionViewport ? (viewport.crs.zUnit.metersPerUnit ?? 1) : 1;
    const ranges = tiles
      .map(tile => tile.content)
      .filter(Boolean)
      .map(arr => {
        // @ts-ignore
        const bounds = arr[0].header.boundingBox;
        return bounds.map(bound => bound[2] * metersPerUnit);
      });
    if (ranges.length === 0) {
      return;
    }
    const minZ = Math.min(...ranges.map(x => x[0]));
    const maxZ = Math.max(...ranges.map(x => x[1]));

    if (!zRange || minZ < zRange[0] || maxZ > zRange[1]) {
      this.setState({
        zRange: zRange ? [Math.min(minZ, zRange[0]), Math.max(maxZ, zRange[1])] : [minZ, maxZ]
      });
    }
  }

  /** Prepare the fallback terrain color for the byte-encoded mesh accessor. */
  private getTerrainColor(): Color {
    const {color} = this.props;
    return this.usesNormalizedColors() && color !== DEFAULT_TERRAIN_COLOR
      ? toByteColor(color)
      : color;
  }

  /** Renders the terrain as a single mesh or as tiled meshes. */
  renderLayers(): Layer | null | LayersList {
    const {
      material,
      elevationData,
      texture,
      wireframe,
      meshMaxError,
      elevationDecoder,
      tileSize,
      maxZoom,
      minZoom,
      extent,
      maxRequests,
      onTileLoad,
      onTileUnload,
      onTileError,
      maxCacheSize,
      maxCacheByteSize,
      refinementStrategy,
      lodStrategy,
      zoomOffset
    } = this.props;

    const {viewport} = this.context;
    if (this.state.isTiled) {
      const tileProps = this.getSubLayerProps({id: 'tiles'});
      return new TileLayer<MeshAndTexture>(
        {
          ...tileProps,
          // Drop meshes in the old CRS while the new tiles load.
          id:
            viewport instanceof CustomProjectionViewport
              ? `${tileProps.id}-${viewport.crs.signature}`
              : tileProps.id
        },
        {
          getTileData: this.getTiledTerrainData.bind(this),
          renderSubLayers: this.renderSubLayers.bind(this),
          updateTriggers: {
            renderSubLayers: [this.props.color, this.usesNormalizedColors()],
            getTileData: {
              elevationData: urlTemplateToUpdateTrigger(elevationData),
              texture: urlTemplateToUpdateTrigger(texture),
              meshMaxError,
              elevationDecoder,
              projectionMode: viewport.projectionMode,
              zoomOffset
            }
          },
          zRange: this.state.zRange || null,
          tileSize,
          maxZoom,
          minZoom,
          extent,
          maxRequests,
          onTileLoad: tile => {
            // Update the parent when a tile finishes, before TileLayer selects tiles again.
            // Waiting for onViewportLoad would change the range during the sublayer update.
            if (tile.content?.[0]) this.onViewportLoad([tile]);
            onTileLoad(tile);
          },
          onTileUnload,
          onTileError,
          maxCacheSize,
          maxCacheByteSize,
          refinementStrategy,
          lodStrategy,
          zoomOffset
        }
      );
    }

    if (!elevationData) {
      return null;
    }

    const {crs, terrain, projectedTerrain, projectedTerrainRequest} = this.state;
    // A settled load without a mesh has no sublayer to draw.
    if (crs && projectedTerrainRequest === null && !projectedTerrain) {
      return null;
    }

    const SubLayerClass = this.getSubLayerClass('mesh', SimpleMeshLayer);
    // `_subLayerProps.mesh` overrides are looked up by the id 'mesh'.
    const meshProps = this.getSubLayerProps({id: 'mesh'});
    return new SubLayerClass(meshProps, {
      // A new sublayer for each CRS drops the model of the previous CRS.
      id: crs ? `${meshProps.id}-${crs}` : meshProps.id,
      data: DUMMY_DATA,
      mesh: crs ? (projectedTerrain?.mesh ?? null) : terrain,
      texture,
      _instanced: false,
      // The mesh of a custom projection is in its CRS
      ...(viewport instanceof CustomProjectionViewport &&
        crs && {
          coordinateSystem: 'cartesian',
          coordinateOrigin: projectedTerrain?.origin ?? [0, 0, 0]
        }),
      getPosition: d => [0, 0, 0],
      getColor: this.getTerrainColor(),
      material,
      wireframe
    });
  }
}

const isTileSetURL = (url: string): boolean =>
  url.includes('{x}') && (url.includes('{y}') || url.includes('{-y}'));
