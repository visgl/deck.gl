// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Viewport, WebMercatorViewport} from '@deck.gl/core';
import {Matrix4} from '@math.gl/core/matrix';
import {getOSMTileIndices} from './tile-2d-traversal';
import {Bounds, GeoBoundingBox, TileBoundingBox, TileIndex, ZRange} from './types';

const TILE_SIZE = 512;
const DEFAULT_EXTENT: Bounds = [-Infinity, -Infinity, Infinity, Infinity];

export type URLTemplate = string | string[] | null;

export const urlType = {
  type: 'object' as const,
  value: null as URLTemplate,
  validate: (value, propType) =>
    (propType.optional && value === null) ||
    typeof value === 'string' ||
    (Array.isArray(value) && value.every(url => typeof url === 'string')),
  equal: (value1, value2) => {
    if (value1 === value2) {
      return true;
    }
    if (!Array.isArray(value1) || !Array.isArray(value2)) {
      return false;
    }
    const len = value1.length;
    if (len !== value2.length) {
      return false;
    }
    for (let i = 0; i < len; i++) {
      if (value1[i] !== value2[i]) {
        return false;
      }
    }
    return true;
  }
};

export function transformBox(bbox: Bounds, modelMatrix: Matrix4): Bounds {
  const transformedCoords = [
    // top-left
    modelMatrix.transformAsPoint([bbox[0], bbox[1]]),
    // top-right
    modelMatrix.transformAsPoint([bbox[2], bbox[1]]),
    // bottom-left
    modelMatrix.transformAsPoint([bbox[0], bbox[3]]),
    // bottom-right
    modelMatrix.transformAsPoint([bbox[2], bbox[3]])
  ];
  const transformedBox: Bounds = [
    // Minimum x coord
    Math.min(...transformedCoords.map(i => i[0])),
    // Minimum y coord
    Math.min(...transformedCoords.map(i => i[1])),
    // Max x coord
    Math.max(...transformedCoords.map(i => i[0])),
    // Max y coord
    Math.max(...transformedCoords.map(i => i[1]))
  ];
  return transformedBox;
}

function stringHash(s: string): number {
  return Math.abs(s.split('').reduce((a, b) => ((a << 5) - a + b.charCodeAt(0)) | 0, 0));
}

export function getURLFromTemplate(
  template: URLTemplate,
  tile: {
    index: TileIndex;
    id: string;
  }
): string | null {
  if (!template || !template.length) {
    return null;
  }
  const {index, id} = tile;

  if (Array.isArray(template)) {
    const i = stringHash(id) % template.length;
    template = template[i];
  }

  let url = template;
  for (const key of Object.keys(index)) {
    const regex = new RegExp(`{${key}}`, 'g');
    url = url.replace(regex, String(index[key]));
  }

  // Back-compatible support for {-y}
  if (Number.isInteger(index.y) && Number.isInteger(index.z)) {
    url = url.replace(/\{-y\}/g, String(Math.pow(2, index.z) - index.y - 1));
  }
  return url;
}

/**
 * gets the bounding box of a viewport
 */
function getBoundingBox(viewport: Viewport, zRange: number[] | null, extent: Bounds): Bounds {
  let bounds;
  if (zRange && zRange.length === 2) {
    const [minZ, maxZ] = zRange;
    const bounds0 = viewport.getBounds({z: minZ});
    const bounds1 = viewport.getBounds({z: maxZ});
    bounds = [
      Math.min(bounds0[0], bounds1[0]),
      Math.min(bounds0[1], bounds1[1]),
      Math.max(bounds0[2], bounds1[2]),
      Math.max(bounds0[3], bounds1[3])
    ];
  } else {
    bounds = viewport.getBounds();
  }
  if (!viewport.isGeospatial) {
    return [
      // Top corner should not be more then bottom corner in either direction
      Math.max(Math.min(bounds[0], extent[2]), extent[0]),
      Math.max(Math.min(bounds[1], extent[3]), extent[1]),
      // Bottom corner should not be less then top corner in either direction
      Math.min(Math.max(bounds[2], extent[0]), extent[2]),
      Math.min(Math.max(bounds[3], extent[1]), extent[3])
    ];
  }
  return [
    Math.max(bounds[0], extent[0]),
    Math.max(bounds[1], extent[1]),
    Math.min(bounds[2], extent[2]),
    Math.min(bounds[3], extent[3])
  ];
}

/**
 * Tests whether `getCullBounds` returns bounds in the units of a tile bounding box.
 * For a geospatial viewport, the cull bounds are longitude and latitude. A `{left, top, right,
 * bottom}` box from a custom tileset is then in other units, for example projected meters, and
 * cannot be compared with them.
 * If the tile has a valid geographic culling box, the tile box does not cull in a geospatial
 * viewport: that viewport uses the culling box, or does not cull, see `getTileCullBoundingBox`.
 */
export function canCullTileBoundingBox(
  viewport: Viewport,
  bbox: TileBoundingBox,
  cullBoundingBox?: GeoBoundingBox | null
): boolean {
  if (!viewport.isGeospatial) {
    return true;
  }
  return 'west' in bbox && !normalizeTileCullBoundingBox(cullBoundingBox);
}

/** Shifts a longitude to the world copy within 180 degrees of the reference. */
function unwrapLongitude(longitude: number, reference: number): number {
  const delta = longitude - reference;
  if (Math.abs(delta) <= 180) {
    return longitude;
  }
  const wrappedDelta = delta % 360;
  return Math.abs(wrappedDelta) > 180
    ? reference + wrappedDelta - 360 * Math.sign(wrappedDelta)
    : reference + wrappedDelta;
}

/** Unwraps a geographic ring and returns its bounds if it fits within one world. */
export function unwrapTileOutline(
  outline?: number[][] | null
): {coordinates: number[][]; bounds: GeoBoundingBox} | null {
  if (!outline || outline.length < 3) {
    return null;
  }
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  // Start in the base world so the bounds can be compared with adjacent copies.
  let previousLongitude = 0;
  const coordinates: number[][] = [];
  for (const [longitude, latitude] of outline) {
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
      return null;
    }
    const unwrappedLongitude = unwrapLongitude(longitude, previousLongitude);
    coordinates.push([unwrappedLongitude, latitude]);
    previousLongitude = unwrappedLongitude;
    west = Math.min(west, unwrappedLongitude);
    east = Math.max(east, unwrappedLongitude);
    south = Math.min(south, latitude);
    north = Math.max(north, latitude);
  }
  const firstLongitude = coordinates[0][0];
  const closingLongitude = unwrapLongitude(firstLongitude, previousLongitude);
  // A ring that winds around a pole closes in a different world copy.
  if (Math.abs(closingLongitude - firstLongitude) > 180 || east - west >= 360) {
    return null;
  }
  return {coordinates, bounds: {west, east, south, north}};
}

/**
 * Validates a conservative geographic culling box and unwraps it across the antimeridian.
 * Returns null for an invalid box. A box 360 degrees or more wide matches all longitudes.
 */
export function normalizeTileCullBoundingBox(bbox?: GeoBoundingBox | null): GeoBoundingBox | null {
  if (!bbox) {
    return null;
  }
  const {west, south, north} = bbox;
  let {east} = bbox;
  if (![west, east, south, north].every(Number.isFinite) || south > north) {
    return null;
  }
  if (east < west) {
    east += 360;
  }
  if (east - west >= 360) {
    return {west: -Infinity, east: Infinity, south, north};
  }
  // Move the box to the base world. The overlap test then checks each world copy.
  const offset = 360 * Math.round((west + east) / 720);
  return {west: west - offset, east: east - offset, south, north};
}

/**
 * Returns the conservative geographic culling box of a tile, or null if the viewport cannot use it.
 * Only in a geospatial WebMercatorViewport do the corners of a pick rectangle bound its geographic
 * footprint. In other views, for example GlobeView or a custom projection near a pole, all corners
 * can unproject away from points inside the rectangle. Until that footprint has a conservative
 * bound, the box does not cull in those views.
 */
export function getTileCullBoundingBox(
  viewport: Viewport,
  bbox?: GeoBoundingBox | null
): GeoBoundingBox | null {
  if (!viewport.isGeospatial || !(viewport instanceof WebMercatorViewport)) {
    return null;
  }
  return normalizeTileCullBoundingBox(bbox);
}

/** Tests a geographic box and all of its world copies against culling bounds. */
export function geoBoundingBoxOverlapsBounds(
  {west, east, south, north}: GeoBoundingBox,
  [minX, minY, maxX, maxY]: Bounds
): boolean {
  if (south >= maxY || north <= minY) {
    return false;
  }
  if (!Number.isFinite(west) || !Number.isFinite(east)) {
    return true;
  }
  // The copy shifted by 360 * k overlaps when (minX - east) / 360 < k < (maxX - west) / 360.
  const firstCopy = Math.floor((minX - east) / 360) + 1;
  return west + firstCopy * 360 < maxX;
}

/** Get culling bounds in world space */
export function getCullBounds({
  viewport,
  z,
  cullRect
}: {
  /** Current viewport */
  viewport: Viewport;
  /** Current z range */
  z: ZRange | number | null;
  /** Culling rectangle in screen space */
  cullRect: {x: number; y: number; width: number; height: number};
}): [number, number, number, number][] {
  const subViewports = viewport.subViewports || [viewport];
  return subViewports.map(v => getCullBoundsInViewport(v, z || 0, cullRect));
}

function getCullBoundsInViewport(
  /** Current viewport */
  viewport: Viewport,
  /** At altitude */
  z: ZRange | number,
  /** Culling rectangle in screen space */
  cullRect: {x: number; y: number; width: number; height: number}
): [number, number, number, number] {
  if (!Array.isArray(z)) {
    const x = cullRect.x - viewport.x;
    const y = cullRect.y - viewport.y;
    const {width, height} = cullRect;

    const unprojectOption = {targetZ: z};

    const topLeft = viewport.unproject([x, y], unprojectOption);
    const topRight = viewport.unproject([x + width, y], unprojectOption);
    const bottomLeft = viewport.unproject([x, y + height], unprojectOption);
    const bottomRight = viewport.unproject([x + width, y + height], unprojectOption);

    return [
      Math.min(topLeft[0], topRight[0], bottomLeft[0], bottomRight[0]),
      Math.min(topLeft[1], topRight[1], bottomLeft[1], bottomRight[1]),
      Math.max(topLeft[0], topRight[0], bottomLeft[0], bottomRight[0]),
      Math.max(topLeft[1], topRight[1], bottomLeft[1], bottomRight[1])
    ];
  }

  const bounds0 = getCullBoundsInViewport(viewport, z[0], cullRect);
  const bounds1 = getCullBoundsInViewport(viewport, z[1], cullRect);

  return [
    Math.min(bounds0[0], bounds1[0]),
    Math.min(bounds0[1], bounds1[1]),
    Math.max(bounds0[2], bounds1[2]),
    Math.max(bounds0[3], bounds1[3])
  ];
}

function getIndexingCoords(bbox: Bounds, scale: number, modelMatrixInverse?: Matrix4): Bounds {
  if (modelMatrixInverse) {
    const transformedTileIndex = transformBox(bbox, modelMatrixInverse).map(
      i => (i * scale) / TILE_SIZE
    );
    return transformedTileIndex as Bounds;
  }
  return bbox.map(i => (i * scale) / TILE_SIZE) as Bounds;
}

function getScale(z: number, tileSize: number): number {
  return (Math.pow(2, z) * TILE_SIZE) / tileSize;
}

// https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames#Lon..2Flat._to_tile_numbers_2
export function osmTile2lngLat(x: number, y: number, z: number): [number, number] {
  const scale = getScale(z, TILE_SIZE);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return [lng, lat];
}

function tile2XY(x: number, y: number, z: number, tileSize: number): [number, number] {
  const scale = getScale(z, tileSize);
  return [(x / scale) * TILE_SIZE, (y / scale) * TILE_SIZE];
}
export function tileToBoundingBox(
  viewport: Viewport,
  x: number,
  y: number,
  z: number,
  tileSize: number = TILE_SIZE
): TileBoundingBox {
  if (viewport.isGeospatial) {
    const [west, north] = osmTile2lngLat(x, y, z);
    const [east, south] = osmTile2lngLat(x + 1, y + 1, z);
    return {west, north, east, south};
  }
  const [left, top] = tile2XY(x, y, z, tileSize);
  const [right, bottom] = tile2XY(x + 1, y + 1, z, tileSize);
  return {left, top, right, bottom};
}

function getIdentityTileIndices(
  viewport: Viewport,
  z: number,
  tileSize: number,
  extent: Bounds,
  modelMatrixInverse?: Matrix4
) {
  const bbox = getBoundingBox(viewport, null, extent);
  const scale = getScale(z, tileSize);
  const [minX, minY, maxX, maxY] = getIndexingCoords(bbox, scale, modelMatrixInverse);
  const indices: TileIndex[] = [];

  /*
      |  TILE  |  TILE  |  TILE  |
        |(minX)            |(maxX)
   */
  for (let x = Math.floor(minX); x < maxX; x++) {
    for (let y = Math.floor(minY); y < maxY; y++) {
      indices.push({x, y, z});
    }
  }
  return indices;
}

/**
 * Returns all tile indices in the current viewport. If the current zoom level is smaller
 * than minZoom, return an empty array. If the current zoom level is greater than maxZoom,
 * return tiles that are on maxZoom.
 */
// eslint-disable-next-line complexity
export function getTileIndices({
  viewport,
  maxZoom,
  minZoom,
  zRange,
  extent,
  tileSize = TILE_SIZE,
  modelMatrix,
  modelMatrixInverse,
  zoomOffset = 0,
  visibleMinZoom,
  visibleMaxZoom
}: {
  viewport: Viewport;
  maxZoom?: number;
  minZoom?: number;
  zRange: ZRange | null;
  extent?: Bounds;
  tileSize?: number;
  modelMatrix?: Matrix4;
  modelMatrixInverse?: Matrix4;
  zoomOffset?: number;
  visibleMinZoom?: number | null;
  visibleMaxZoom?: number | null;
}) {
  // This round/ceil operation ensures that tiles are rendered in the same way as Google Maps, Map Libre, etc.
  // eg. at viewport.zoom = 9.5, you should fetch tiles at z = 10, not z = 9.
  let z = viewport.isGeospatial
    ? Math.round(viewport.zoom + Math.log2(TILE_SIZE / tileSize) + zoomOffset)
    : Math.ceil(viewport.zoom + zoomOffset);

  if (typeof minZoom === 'number' && Number.isFinite(minZoom) && z < minZoom) {
    if (!extent) {
      return [];
    }
    z = minZoom;
  }
  if (typeof maxZoom === 'number' && Number.isFinite(maxZoom) && z > maxZoom) {
    z = maxZoom;
  }
  if (visibleMinZoom != null && viewport.zoom < visibleMinZoom) {
    return [];
  }
  if (visibleMaxZoom != null && viewport.zoom > visibleMaxZoom) {
    return [];
  }
  let transformedExtent = extent;
  if (modelMatrix && modelMatrixInverse && extent && !viewport.isGeospatial) {
    transformedExtent = transformBox(extent, modelMatrix);
  }
  return viewport.isGeospatial
    ? getOSMTileIndices(viewport, z, zRange, extent)
    : getIdentityTileIndices(
        viewport,
        z,
        tileSize,
        transformedExtent || DEFAULT_EXTENT,
        modelMatrixInverse
      );
}

/**
 * Returns true if s is a valid URL template
 */
export function isURLTemplate(s: string): boolean {
  return /(?=.*{z})(?=.*{x})(?=.*({y}|{-y}))/.test(s);
}

export function isGeoBoundingBox(v: any): v is GeoBoundingBox {
  return (
    Number.isFinite(v.west) &&
    Number.isFinite(v.north) &&
    Number.isFinite(v.east) &&
    Number.isFinite(v.south)
  );
}
