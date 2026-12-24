// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {clipPolygon as clipRing} from '@math.gl/geometry/polygon';
import type {Projection} from './projections';

/** Longitude and latitude in degrees. */
export type LngLat = [number, number];

/** A polygon as its outline, followed by its holes. */
export type Rings = LngLat[][];

/**
 * Cuts a polygon at the edges of a projection. `_CustomProjectionView` projects vertices one by one,
 * so without the cut a shape that crosses the edge of the map would be drawn across the whole map.
 * A polygon that crosses the 180th meridian must continue past it, for example from 179 to 181.
 * @returns Zero or more polygons with longitudes within 180 degrees of the central meridian.
 */
export function clipPolygon(polygon: Rings, projection: Projection): Rings[] {
  const bounds = getBounds(projection);
  // The map can start at any longitude, so also try the polygon one turn to the west and to the east
  return [-360, 0, 360]
    .map(turn =>
      polygon
        .map(ring => ring.flatMap(([longitude, latitude]) => [longitude + turn, latitude]))
        .map(positions => toPairs(clipRing(positions, bounds)))
        .filter(ring => ring.length > 2)
    )
    .filter(rings => rings.length > 0);
}

/** Outline of the part of the world that a projection draws. */
export function getMapOutline(projection: Projection): LngLat[] {
  const [west, south, east, north] = getBounds(projection);
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south]
  ];
}

/** Meridians every 30 degrees and parallels every 15 degrees, up to the edges of a projection. */
export function getGraticule(projection: Projection): LngLat[][] {
  const [west, south, east, north] = getBounds(projection);
  const lines: LngLat[][] = [];
  for (let longitude = Math.ceil(west / 30) * 30; longitude < east; longitude += 30) {
    lines.push([
      [longitude, south],
      [longitude, north]
    ]);
  }
  for (let latitude = -75; latitude <= 75; latitude += 15) {
    if (latitude > south && latitude < north) {
      lines.push([
        [west, latitude],
        [east, latitude]
      ]);
    }
  }
  return lines;
}

/**
 * Degrees to stay inside the map's left and right edge, about 10 centimeters. Both edges are the same
 * meridian, so a vertex exactly on one of them can be drawn at the other.
 */
const EDGE_INSET = 1e-6;

/** West, south, east and north edge of the part of the world that a projection draws. */
function getBounds({
  centralMeridian,
  latitudes: [south, north]
}: Projection): [number, number, number, number] {
  return [centralMeridian - 180 + EDGE_INSET, south, centralMeridian + 180 - EDGE_INSET, north];
}

/** Converts packed coordinates to pairs. */
function toPairs(positions: number[]): LngLat[] {
  return Array.from({length: positions.length / 2}, (_, i) => [
    positions[2 * i],
    positions[2 * i + 1]
  ]);
}
