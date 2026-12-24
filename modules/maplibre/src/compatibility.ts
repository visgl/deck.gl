// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {clamp} from '@math.gl/core/matrix';

export type MapLibreRenderParameters = {
  farZ: number;
  nearZ: number;
};

type CompatibleMapLibreMap = {
  /** MapLibre GL JS version, such as `6.22.0` */
  version?: string;
  getCenterElevation?: () => number;
  getCameraTargetElevation?: () => number;
  getProjection?: () => {type?: unknown} | undefined;
};

export function getMapLibreElevation(map: CompatibleMapLibreMap): number | undefined {
  if (map.getCenterElevation) {
    return map.getCenterElevation();
  }
  return map.getCameraTargetElevation?.();
}

export function getMapLibreProjection(map: CompatibleMapLibreMap): 'mercator' | 'globe' {
  let type: unknown = 'mercator';
  try {
    type = map.getProjection?.()?.type || 'mercator';
  } catch {
    // getProjection throws before a style is assigned
  }
  if (type === 'globe') {
    return 'globe';
  }
  if (type !== 'mercator') {
    throw new Error(`Unsupported MapLibre projection: ${String(type)}`);
  }
  return 'mercator';
}

/** Zoom range in which MapLibre's `globe` projection transitions to Web Mercator */
const MAPLIBRE_GLOBE_TRANSITION_ZOOMS = [11, 12] as const;

/** First MapLibre version whose globe camera targets the terrain at every zoom (maplibre-gl-js#9207) */
const MAPLIBRE_GLOBE_TERRAIN_TARGET_VERSION = [6, 22] as const;

/** Returns whether the MapLibre globe camera targets the terrain elevation at every zoom. */
function hasGlobeTerrainTarget(map: CompatibleMapLibreMap): boolean {
  const [major, minor] = (map.version ?? '').split('.').map(part => parseInt(part, 10));
  const [targetMajor, targetMinor] = MAPLIBRE_GLOBE_TERRAIN_TARGET_VERSION;
  return major > targetMajor || (major === targetMajor && minor >= targetMinor);
}

/**
 * Returns the elevation of the map center that the MapLibre camera targets, if any.
 * MapLibre's Web Mercator camera, and its globe camera from 6.22, target the terrain. Before 6.22,
 * the globe camera targets sea level, and during the globe projection's transition MapLibre blends
 * the two, which a target in between approximates.
 */
export function getMapLibreCameraElevation(
  map: CompatibleMapLibreMap,
  zoom: number
): number | undefined {
  const elevation = getMapLibreElevation(map);
  if (typeof elevation !== 'number' || !Number.isFinite(elevation)) {
    return undefined;
  }
  if (getMapLibreProjection(map) === 'globe' && !hasGlobeTerrainTarget(map)) {
    const [startZoom, endZoom] = MAPLIBRE_GLOBE_TRANSITION_ZOOMS;
    const mercatorWeight = clamp((zoom - startZoom) / (endZoom - startZoom), 0, 1);
    return elevation * mercatorWeight;
  }
  return elevation;
}

export function getMapLibreRenderParameters(
  parametersOrMatrix: unknown,
  legacyParameters?: unknown
): MapLibreRenderParameters {
  if (isMapLibreRenderParameters(parametersOrMatrix)) {
    return parametersOrMatrix;
  }
  if (isMapLibreRenderParameters(legacyParameters)) {
    return legacyParameters;
  }
  throw new Error('MapLibreOverlay interleaved rendering requires MapLibre GL JS 4.5.1 or later');
}

function isMapLibreRenderParameters(value: unknown): value is MapLibreRenderParameters {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const parameters = value as Partial<MapLibreRenderParameters>;
  return Number.isFinite(parameters.nearZ) && Number.isFinite(parameters.farZ);
}
