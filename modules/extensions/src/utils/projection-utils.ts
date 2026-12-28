// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  WebMercatorViewport,
  OrthographicViewport,
  GlobeViewport,
  _CustomProjectionViewport as CustomProjectionViewport
} from '@deck.gl/core';
import type {Layer, ProjectUniforms, Viewport} from '@deck.gl/core';
import {vec3} from '@math.gl/core/matrix';
import {vec4} from '@math.gl/core/matrix';
import type {NumericArray} from '@math.gl/core/matrix';

/** TILE_SIZE in the project shader module: the width of one world copy in flat common space */
export const TILE_SIZE = 512;
/** GLOBE_RADIUS / EARTH_RADIUS in the project shader module */
const GLOBE_METERS_TO_COMMON = 256 / 6370972;

/** Samples per edge of lng/lat bounds in a custom projection */
const BOUNDS_EDGE_SEGMENTS = 64;
/** Rows and columns of samples inside lng/lat bounds in a custom projection */
const BOUNDS_GRID_SEGMENTS = 16;

/** Bounds in CARTESIAN coordinates */
export type Bounds = [minX: number, minY: number, maxX: number, maxY: number];

/** Fixed Mercator viewport for projection-independent coordinate conversion */
const MERCATOR_REFERENCE_VIEWPORT = new WebMercatorViewport({
  width: 1,
  height: 1,
  longitude: 0,
  latitude: 0,
  zoom: 0
});

/** Project lng/lat to absolute Mercator common space. */
export function lngLatToMercatorCommon(lngLat: number[]): [number, number] {
  const [x, y] = MERCATOR_REFERENCE_VIEWPORT.projectPosition(lngLat);
  return [x, y];
}

/**
 * Projects lng/lat bounds `[[west, south], [east, north]]` to flat common bounds. In a custom
 * projection the edges are curves in common space, and a point inside can be the farthest one:
 * the result covers points along each edge and inside. It ignores points that the CRS cannot show.
 */
export function lngLatBoundsToFlatCommon(viewport: Viewport, bounds: number[][]): Bounds {
  if (!isCustomProjectionViewport(viewport)) {
    const bottomLeft = lngLatToMercatorCommon(bounds[0]);
    const topRight = lngLatToMercatorCommon(bounds[1]);
    return [bottomLeft[0], bottomLeft[1], topRight[0], topRight[1]];
  }
  const [[west, south], [east, north]] = bounds;
  const points: number[][] = [];
  for (let i = 0; i <= BOUNDS_EDGE_SEGMENTS; i++) {
    const t = i / BOUNDS_EDGE_SEGMENTS;
    const longitude = west + (east - west) * t;
    const latitude = south + (north - south) * t;
    points.push([longitude, south], [longitude, north], [west, latitude], [east, latitude]);
  }
  for (let i = 1; i < BOUNDS_GRID_SEGMENTS; i++) {
    for (let j = 1; j < BOUNDS_GRID_SEGMENTS; j++) {
      points.push([
        west + ((east - west) * i) / BOUNDS_GRID_SEGMENTS,
        south + ((north - south) * j) / BOUNDS_GRID_SEGMENTS
      ]);
    }
  }
  const corners: number[][] = [];
  for (const point of points) {
    try {
      const corner = viewport.projectPosition(point);
      if (Number.isFinite(corner[0]) && Number.isFinite(corner[1])) corners.push(corner);
    } catch {
      // The CRS cannot show this point, for example a point on the other side of the Earth
    }
  }
  const xs = corners.map(corner => corner[0]);
  const ys = corners.map(corner => corner[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** True if the common space of the viewport is a target CRS, not Web Mercator. */
export function isCustomProjectionViewport(
  viewport: Viewport
): viewport is CustomProjectionViewport {
  return viewport instanceof CustomProjectionViewport;
}

/**
 * Returns the viewport whose common space is the flat texture space of offscreen effects:
 * the viewport itself in a custom projection, Web Mercator for other geospatial viewports
 * (this bypasses GlobeView), and the viewport itself otherwise.
 */
export function getFlatReferenceViewport(viewport: Viewport): Viewport {
  if (isCustomProjectionViewport(viewport)) return viewport;
  return viewport.isGeospatial ? MERCATOR_REFERENCE_VIEWPORT : viewport;
}

// Flat common space: Mercator (geospatial), the target CRS (CustomProjectionView) or cartesian
// (OrthographicView). CPU counterparts of project_common_position_to_flat(). Adding a non-flat
// projection: update the flatten branch in core project.glsl.ts / project.wgsl.ts,
// isFlatViewport(), and test/render/view-presets.ts.

/** False only for GlobeViewport, whose common space is a sphere. The single globe check in this module. */
export function isFlatViewport(viewport: Viewport): boolean {
  return !(viewport instanceof GlobeViewport);
}

/** Per-call overrides of the layer's coordinateSystem, coordinateOrigin and modelMatrix */
export type FlatProjectOptions = {
  sourceCrs?: import('@math.gl/geospatial/projection-core').CRSDescriptor;
  coordinateSystem?: 'cartesian' | 'meter-offsets';
  coordinateOrigin?: [number, number, number];
  modelMatrix?: NumericArray | null;
};

/**
 * CPU counterpart of `project_common_position_to_flat(project_position(position))`, relative to
 * `getFlatCommonOrigin()`. Always pair with the GPU function: a raw `layer.projectPosition()`
 * disagrees with it under globe or auto-offset.
 */
export function projectToFlatCommon(
  layer: Layer,
  position: number[],
  opts: FlatProjectOptions = {}
): [number, number, number] {
  // Same resolution as Layer.projectPosition so multi-view setups stay consistent
  const viewport = getLayerViewport(layer);
  if (isFlatViewport(viewport)) {
    return layer.projectPosition(position, opts);
  }
  if (getSourceCoordinateSystem(layer, opts) === 'meter-offsets') {
    return projectGlobeMeterOffsetsToFlatCommon(layer, viewport, position, opts);
  }
  return layer.projectPosition(position, {
    ...opts,
    viewport: getFlatReferenceViewport(viewport),
    autoOffset: false
  });
}

/**
 * Mirrors the shader's GLOBE + METER_OFFSETS path: a linear offset in the tangent plane at the
 * origin. Do not go through lng/lat; the error grows with the square of the offset (~200 m at 300 km).
 */
function projectGlobeMeterOffsetsToFlatCommon(
  layer: Layer,
  viewport: Viewport,
  position: number[],
  opts: FlatProjectOptions
): [number, number, number] {
  const origin = opts.coordinateOrigin ?? layer.props.coordinateOrigin;
  const modelMatrix = opts.modelMatrix === undefined ? layer.props.modelMatrix : opts.modelMatrix;
  let [x, y, z = 0] = position;
  if (modelMatrix) {
    [x, y, z] = vec4.transformMat4([] as number[], [x, y, z, 1], modelMatrix);
  }
  // project.commonOrigin: sphere position of the coordinate origin
  const originCommon = viewport.projectPosition(origin);
  // project_get_orientation_matrix(commonOrigin): east, north and up
  const uz = vec3.normalize([] as number[], originCommon);
  const horizontalLength = Math.hypot(uz[0], uz[1]);
  const ux =
    horizontalLength > 0 ? [-uz[1] / horizontalLength, uz[0] / horizontalLength, 0] : [1, 0, 0];
  const uy = vec3.cross([] as number[], uz, ux);
  // enuMatrix * vec3(x, y, z) * metersToCommon
  const displaced = [0, 1, 2].map(
    i => originCommon[i] + (ux[i] * x + uy[i] * y + uz[i] * z) * GLOBE_METERS_TO_COMMON
  );
  // project_globe_to_mercator_
  const lngLatZ = viewport.unprojectPosition(displaced);
  return MERCATOR_REFERENCE_VIEWPORT.projectPosition(lngLatZ);
}

/**
 * Projects `[minX, minY, maxX, maxY]` into flat common bounds. Lng/lat bounds with
 * `minX - maxX > 180` take the shorter arc across the antimeridian, so `maxX` may exceed TILE_SIZE;
 * test against them with `project_common_position_to_flat_wrapped()` about the bounds centre.
 * Otherwise edges are re-ordered, so `[right, top, left, bottom]` input still works.
 */
export function projectBoundsToFlatCommon(
  layer: Layer,
  bounds: Readonly<[number, number, number, number]>,
  opts?: FlatProjectOptions
): Bounds {
  const a = projectToFlatCommon(layer, [bounds[0], bounds[1], 0], opts);
  const b = projectToFlatCommon(layer, [bounds[2], bounds[3], 0], opts);
  if (getLayerViewport(layer).isGeospatial && crossesAntimeridian(layer, bounds, opts)) {
    b[0] += TILE_SIZE;
  }
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}

/**
 * Does a longitude interval contain a projection seam in its interior?
 * Continuous bounds such as [170, 190] already have the right corner order.
 * An endpoint exactly on the seam is valid for a single-sided polygon.
 */
export function spansAntimeridian(layer: Layer, bounds: Readonly<Bounds>): boolean {
  if (getSourceCoordinateSystem(layer) !== 'lnglat') return false;
  const left = Math.min(bounds[0], bounds[2]);
  const right = Math.max(bounds[0], bounds[2]);
  const nextSeam = 180 + 360 * (Math.floor((left - 180) / 360) + 1);
  return bounds[0] - bounds[2] > 180 || nextSeam < right;
}

/** Tests whether longitude/latitude bounds take the shorter arc across the antimeridian. */
export function crossesAntimeridian(
  layer: Layer,
  bounds: Readonly<Bounds>,
  opts?: FlatProjectOptions
): boolean {
  return bounds[0] - bounds[2] > 180 && getSourceCoordinateSystem(layer, opts) === 'lnglat';
}

/**
 * Returns the corners of `[minX, minY, maxX, maxY]`, from `[minX, minY]` to `[maxX, minY]`,
 * `[maxX, maxY]` and `[minX, maxY]`. Edges are re-ordered as in `projectBoundsToFlatCommon()`.
 * Lng/lat bounds with `minX - maxX > 180` cross the antimeridian.
 */
export function getBoundsCorners(
  layer: Layer,
  bounds: Readonly<[number, number, number, number]>,
  opts?: FlatProjectOptions
): number[][] {
  let [minX, minY, maxX, maxY] = bounds;
  if (crossesAntimeridian(layer, bounds, opts)) {
    maxX += 360;
  } else if (minX > maxX) {
    [minX, maxX] = [maxX, minX];
  }
  if (minY > maxY) {
    [minY, maxY] = [maxY, minY];
  }
  return [
    [minX, minY, 0],
    [maxX, minY, 0],
    [maxX, maxY, 0],
    [minX, maxY, 0]
  ];
}

function getLayerViewport(layer: Layer): Viewport {
  return layer.internalState?.viewport || layer.context.viewport;
}

/** Input coordinate frame used for flat projection and angular bounds. */
function getSourceCoordinateSystem(layer: Layer, opts: FlatProjectOptions = {}): string {
  const coordinateSystem =
    opts.coordinateSystem ?? opts.sourceCrs?.signature ?? layer.props.coordinateSystem;
  switch (coordinateSystem) {
    case 'cartesian':
    case 'meter-offsets':
    case 'lnglat-offsets':
      return coordinateSystem;
  }
  const sourceCrs = opts.sourceCrs ?? layer.internalState!.sourceCrs;
  // The antimeridian threshold is in degrees, with longitude on the first axis.
  if (
    sourceCrs?.coordinateFrame === 'geographic' &&
    sourceCrs.axis.startsWith('en') &&
    sourceCrs.xUnit.degreesPerUnit === 1 &&
    sourceCrs.yUnit.degreesPerUnit === 1
  ) {
    return 'lnglat';
  }
  return sourceCrs?.signature ?? 'cartesian';
}

/**
 * Origin of `project_common_position_to_flat()` results: `project.commonOrigin` on flat viewports,
 * `[0, 0]` under globe, where commonOrigin is a sphere position and must never be re-added.
 */
export function getFlatCommonOrigin(
  projectUniforms: ProjectUniforms,
  viewport: Viewport
): [number, number] {
  return isFlatViewport(viewport)
    ? [projectUniforms.commonOrigin[0], projectUniforms.commonOrigin[1]]
    : [0, 0];
}

/*
 * Compute the union of bounds from multiple layers
 * Returns bounds in CARTESIAN coordinates
 */
export function joinLayerBounds(
  /** The layers to combine */
  layers: Layer[],
  /** A Viewport instance that is used to determine the type of the view */
  viewport: Viewport
): Bounds | null {
  // Join the bounds of layer data
  const bounds: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const layer of layers) {
    const layerBounds = layer.getBounds();
    if (layerBounds) {
      // Attribute bounds already include CPU conversion and source-space transforms.
      const options = layer.state.preproject
        ? {
            viewport,
            autoOffset: false,
            sourceCrs: layer.state.packedCrs!,
            coordinateOrigin: [0, 0, 0] as [number, number, number],
            modelMatrix: null
          }
        : {viewport, autoOffset: false};
      const bottomLeftCommon = layer.projectPosition(layerBounds[0], options);
      const topRightCommon = layer.projectPosition(layerBounds[1], options);

      bounds[0] = Math.min(bounds[0], bottomLeftCommon[0]);
      bounds[1] = Math.min(bounds[1], bottomLeftCommon[1]);
      bounds[2] = Math.max(bounds[2], topRightCommon[0]);
      bounds[3] = Math.max(bounds[3], topRightCommon[1]);
    }
  }

  if (Number.isFinite(bounds[0])) {
    return bounds;
  }
  return null;
}

const MAX_VIEWPORT_SIZE = 2048;

/** Construct a viewport that just covers the target bounds. Used for rendering to common space indexed texture. */
export function makeViewport(opts: {
  /** The cartesian bounds of layers that will render into this texture */
  bounds: Bounds;
  /** Target width. If not specified, will be deduced from zoom */
  width?: number;
  /** Target height. If not specified, will be deduced from zoom */
  height?: number;
  /** Target zoom. If not specified, will be deduced from width and height */
  zoom?: number;
  /** Border around the viewport in pixels */
  border?: number;
  /** A viewport used to determine the output type */
  viewport: Viewport;
}): Viewport | null {
  const {bounds, viewport, border = 0} = opts;
  const {isGeospatial} = viewport;

  if (bounds[2] <= bounds[0] || bounds[3] <= bounds[1]) {
    return null;
  }

  // Unproject through the flat reference viewport (GlobeView would give sphere coords)
  const centerCommon = [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2, 0];
  const centerWorld = getFlatReferenceViewport(viewport).unprojectPosition(centerCommon);
  if (!centerWorld.every(Number.isFinite)) {
    // The bounds center is outside the domain of the target CRS
    return null;
  }

  let {width, height, zoom} = opts;
  if (zoom === undefined) {
    // Use width and height to determine zoom
    width = width! - border * 2;
    height = height! - border * 2;
    const scale = Math.min(width / (bounds[2] - bounds[0]), height / (bounds[3] - bounds[1]));
    zoom = Math.min(Math.log2(scale), 20);
  } else if (!width || !height) {
    // Use zoom to determine width and height
    const scale = 2 ** zoom;
    width = Math.round(Math.abs(bounds[2] - bounds[0]) * scale);
    height = Math.round(Math.abs(bounds[3] - bounds[1]) * scale);
    const maxSize = MAX_VIEWPORT_SIZE - border * 2;
    if (width > maxSize || height > maxSize) {
      const r = maxSize / Math.max(width, height);
      width = Math.round(width * r);
      height = Math.round(height * r);
      zoom += Math.log2(r);
    }
  }

  if (isCustomProjectionViewport(viewport)) {
    // Draw in the target CRS, which is the space in which layers sample the texture
    return new CustomProjectionViewport({
      id: viewport.id,
      x: border,
      y: border,
      width,
      height,
      crs: viewport.crs,
      resolution: viewport.resolution,
      center: [centerWorld[0], centerWorld[1], 0],
      zoom,
      // Layers sample the texture at their XY position, at each height
      orthographic: true
    });
  }

  // TODO - find a more generic way to construct this viewport
  // Geospatial viewports may not be web-mercator
  return isGeospatial
    ? new WebMercatorViewport({
        id: viewport.id,
        x: border,
        y: border,
        width,
        height,
        longitude: centerWorld[0],
        latitude: centerWorld[1],
        zoom,
        orthographic: true
      })
    : new OrthographicViewport({
        id: viewport.id,
        x: border,
        y: border,
        width,
        height,
        target: centerWorld,
        zoom,
        flipY: false
      });
}

/**
 * Returns the flat common bounds that a viewport from `makeViewport()` covers.
 * Use these for a custom projection: the WGS84 bounds of a target CRS rectangle are not a
 * rectangle in common space.
 */
export function getFlatCommonBounds(viewport: Viewport): Bounds {
  const [centerX, centerY] = viewport.center;
  const halfWidth = viewport.width / 2 / viewport.scale;
  const halfHeight = viewport.height / 2 / viewport.scale;
  return [centerX - halfWidth, centerY - halfHeight, centerX + halfWidth, centerY + halfHeight];
}

/** Returns viewport bounds in CARTESIAN coordinates */
export function getViewportBounds(viewport: Viewport, zRange?: [number, number]): Bounds {
  if (isCustomProjectionViewport(viewport)) {
    return getCustomProjectionViewportBounds(viewport, zRange);
  }
  // Viewport bounds in world coordinates
  let viewportBoundsWorld: Bounds;
  if (zRange && zRange.length === 2) {
    const [minZ, maxZ] = zRange;
    const bounds0 = viewport.getBounds({z: minZ});
    const bounds1 = viewport.getBounds({z: maxZ});
    viewportBoundsWorld = [
      Math.min(bounds0[0], bounds1[0]),
      Math.min(bounds0[1], bounds1[1]),
      Math.max(bounds0[2], bounds1[2]),
      Math.max(bounds0[3], bounds1[3])
    ];
  } else {
    viewportBoundsWorld = viewport.getBounds();
  }

  // Viewport bounds in cartesian coordinates
  const viewportBottomLeftCommon = viewport.projectPosition(viewportBoundsWorld.slice(0, 2));
  const viewportTopRightCommon = viewport.projectPosition(viewportBoundsWorld.slice(2, 4));
  return [
    viewportBottomLeftCommon[0],
    viewportBottomLeftCommon[1],
    viewportTopRightCommon[0],
    viewportTopRightCommon[1]
  ];
}

/**
 * Common XY of a screen pixel at a height. Do not go through lng/lat: outside the first world
 * copy the longitude is normalized, and the point moves to the other side of the map.
 */
function unprojectPixelToCommon(
  viewport: Viewport,
  [x, y]: number[],
  targetZ: number
): [number, number] {
  const matrix = viewport.pixelUnprojectionMatrix;
  const near = vec4.transformMat4([], [x, y, 0, 1], matrix);
  const far = vec4.transformMat4([], [x, y, 1, 1], matrix);
  const z0 = near[2] / near[3];
  const z1 = far[2] / far[3];
  // The height is in meters, and a CRS can have another vertical unit
  const targetHeight = targetZ / (viewport.crs?.zUnit.metersPerUnit || 1);
  const z = targetHeight * viewport.distanceScales.unitsPerWorldUnit[2];
  const t = z0 === z1 ? 0 : (z - z0) / (z1 - z0);
  // All rays of an orthographic camera are parallel, and none of them meets the camera
  const isPerspective = Math.abs(near[3] - far[3]) > 1e-9 * Math.abs(near[3]);
  if (isPerspective && t < 0) {
    // The pixel is above the horizon: its ray meets the plane behind the camera
    return [Infinity, Infinity];
  }
  const lerp = (axis: number) => (near[axis] / near[3]) * (1 - t) + (far[axis] / far[3]) * t;
  return [lerp(0), lerp(1)];
}

/**
 * Common bounds of the screen corners of a custom projection viewport. A WGS84 bounding box
 * of the screen is not a rectangle in the target CRS, so project each corner separately.
 * Corners above the horizon give infinite bounds: then the layer bounds are used.
 */
function getCustomProjectionViewportBounds(viewport: Viewport, zRange?: [number, number]): Bounds {
  const bounds: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const heights = zRange && zRange.length === 2 ? zRange : [0];
  for (const targetZ of heights) {
    for (const pixel of [
      [0, 0],
      [viewport.width, 0],
      [0, viewport.height],
      [viewport.width, viewport.height]
    ]) {
      const [x, y] = unprojectPixelToCommon(viewport, pixel, targetZ);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        return [-Infinity, -Infinity, Infinity, Infinity];
      }
      bounds[0] = Math.min(bounds[0], x);
      bounds[1] = Math.min(bounds[1], y);
      bounds[2] = Math.max(bounds[2], x);
      bounds[3] = Math.max(bounds[3], y);
    }
  }
  return bounds;
}

/*
 * Determine the common space bounds that best cover the given data for the given viewport
 * Returns bounds in CARTESIAN coordinates
 */
export function getRenderBounds(
  layerBounds: Bounds,
  viewport: Viewport,
  zRange?: [number, number]
): Bounds {
  if (!layerBounds) {
    return [0, 0, 1, 1];
  }

  // layerBounds are flat (Mercator) but getViewportBounds() would return sphere coordinates for a
  // non-flat viewport; the two cannot be intersected. Render the full layer extent instead.
  if (!isFlatViewport(viewport)) {
    return layerBounds;
  }

  const viewportBounds = getViewportBounds(viewport, zRange);
  if (!viewportBounds.every(Number.isFinite)) {
    // Part of the screen is outside the CRS domain
    return layerBounds;
  }
  // Expand viewport bounds by 2X. Heurestically chosen to avoid masking
  // errors when mask is partially out of view
  const paddedBounds = doubleBounds(viewportBounds);

  // When bounds of the layers are smaller than the viewport bounds simply use
  // mask bounds, so as to maximize resolution & avoid rerenders
  if (
    layerBounds[2] - layerBounds[0] <= paddedBounds[2] - paddedBounds[0] &&
    layerBounds[3] - layerBounds[1] <= paddedBounds[3] - paddedBounds[1]
  ) {
    return layerBounds;
  }

  // As viewport shrinks, to avoid pixelation along mask edges
  // we need to reduce the bounds and only render the visible portion
  // of the mask.
  // We pad the viewport bounds to capture the section
  // of the mask just outside the viewport to correctly maskByInstance.
  // Intersect mask & padded viewport bounds
  return [
    Math.max(layerBounds[0], paddedBounds[0]),
    Math.max(layerBounds[1], paddedBounds[1]),
    Math.min(layerBounds[2], paddedBounds[2]),
    Math.min(layerBounds[3], paddedBounds[3])
  ];
}

function doubleBounds(bounds: Bounds): Bounds {
  const dx = bounds[2] - bounds[0];
  const dy = bounds[3] - bounds[1];
  const centerX = (bounds[0] + bounds[2]) / 2;
  const centerY = (bounds[1] + bounds[3]) / 2;
  return [centerX - dx, centerY - dy, centerX + dx, centerY + dy];
}
