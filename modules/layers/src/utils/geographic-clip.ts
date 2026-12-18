// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {_CustomProjectionViewport as CustomProjectionViewport, type Viewport} from '@deck.gl/core';
import {
  clipGeographicPolygon,
  clipGeographicPolyline,
  GeographicSeamError
} from '@math.gl/geospatial/geographic-cuts';
import type {NumericArray} from '@math.gl/core/matrix';
import type {
  GeographicClipOptions,
  GeographicPolygonRing
} from '@math.gl/geospatial/geographic-cuts';
import type {FlatComplexPolygonGeometry} from '../solid-polygon-layer/polygon';

/** Source-space clipping for CPU-preprojected WGS84 geometry. */
export type GeographicClip = {
  /** Right edge of the longitude chart in degrees. Defaults to the CRS seam or 180. */
  seamLongitude?: number;
  /** Inclusive latitude band in degrees. Defaults to the CRS latitude band or [-90, 90]. */
  latitudeRange?: [number, number];
  /** Pole enclosed by a once-winding ring with monotone longitude and no pole vertices. */
  enclosedPole?: 'north' | 'south';
};

/** Resolve source-space clipping options from the target CRS and any layer overrides. */
export function resolveGeographicClip(
  clip: true | GeographicClip | null | undefined,
  viewport: Viewport
): GeographicClip | undefined {
  if (!clip) return undefined;

  const crs = viewport instanceof CustomProjectionViewport ? viewport.crs : undefined;
  const longitudeOrigin = Number(crs?.parameters.lon_0 ?? 0);
  const seamLongitude =
    crs && !('over' in crs.parameters) && Number.isFinite(longitudeOrigin)
      ? longitudeOrigin + 180
      : undefined;
  if (clip === true && seamLongitude === undefined) return undefined;

  const areaOfUse = crs?.areaOfUse;
  const overrides = clip === true ? {} : clip;
  return {
    seamLongitude: overrides.seamLongitude ?? seamLongitude,
    latitudeRange: overrides.latitudeRange ?? (areaOfUse && [areaOfUse[1], areaOfUse[3]]),
    enclosedPole: overrides.enclosedPole
  };
}

/**
 * Throws for inputs that geographic clipping cannot handle yet.
 * - Clipping adds vertices, so binary attributes other than the positions would not match them.
 * - Clipping runs on source positions, before `modelMatrix` and `coordinateOrigin` place them.
 */
export function assertGeographicClipInput(options: {
  buffers: Record<string, unknown>;
  positionsKey: string;
  modelMatrix?: unknown;
  coordinateOrigin?: readonly number[];
}): void {
  const {buffers, positionsKey, modelMatrix, coordinateOrigin} = options;
  if (Object.keys(buffers).some(key => key !== positionsKey)) {
    throw new Error(
      `_geographicClip supports binary ${positionsKey} only, without other attributes`
    );
  }
  if (modelMatrix || coordinateOrigin?.some(value => value !== 0)) {
    throw new Error('_geographicClip does not support modelMatrix or a coordinateOrigin offset');
  }
}

/** A packed polygon with a visibility flag for each outgoing edge. */
export type CutPolygon = FlatComplexPolygonGeometry & {edgeTypes: number[]};

/** Shared options for linearly interpolated source positions. */
function getClipOptions(
  clip: GeographicClip,
  size: number,
  linearLongitude: GeographicClipOptions['linearLongitude'] = 'shortest'
): GeographicClipOptions {
  return {
    size,
    edgeModel: 'linear',
    linearLongitude,
    seamLongitude: clip.seamLongitude,
    latitudeRange: clip.latitudeRange ?? [-90, 90]
  };
}

/** Check whether the last position repeats the first. */
export function isClosedRing(positions: NumericArray, size: number): boolean {
  const last = positions.length - size;
  for (let i = 0; i < size; i++) {
    if (positions[i] !== positions[last + i]) return false;
  }
  return true;
}

/** The largest supplied longitude step of an edge along a pole, or 0 when the ring has none. */
function getPoleEdgeSpan(positions: NumericArray, size: number): number {
  let span = 0;
  let previous = positions.length - size;
  for (let i = 0; i < positions.length; i += size) {
    const latitude = positions[i + 1];
    if (Math.abs(latitude) === 90 && latitude === positions[previous + 1]) {
      span = Math.max(span, Math.abs(positions[i] - positions[previous]));
    }
    previous = i;
  }
  return span;
}

/** Check whether the shortest longitude steps of a ring make one full turn. */
function windsOnce(positions: NumericArray, size: number): boolean {
  let longitudeSum = 0;
  let previousLongitude = positions[positions.length - size];
  for (let i = 0; i < positions.length; i += size) {
    const longitude = positions[i];
    const delta = (longitude - previousLongitude) % 360;
    longitudeSum += delta > 180 ? delta - 360 : delta < -180 ? delta + 360 : delta;
    previousLongitude = longitude;
  }
  return Math.abs(Math.round(longitudeSum / 360)) === 1;
}

/**
 * Check whether a ring is flat in its supplied longitudes. This is true for a ring with an edge
 * along a pole that winds once in shortest steps (as in Natural Earth), or whose pole edge is a
 * full turn (a rectangle with ±180° corners, whose shortest step is 0). A short pole edge of a
 * ring that does not wind, such as a sector that reaches the pole, keeps the shortest interval.
 */
function hasPoleClosure(positions: NumericArray, size: number): boolean {
  const poleEdgeSpan = getPoleEdgeSpan(positions, size);
  return poleEdgeSpan > 0 && (poleEdgeSpan >= 360 || windsOnce(positions, size));
}

/** Check whether a ring has a longitude step of exactly ±360°, a full turn. */
function hasFullTurnStep(positions: NumericArray, size: number): boolean {
  for (let i = size; i < positions.length; i += size) {
    if (Math.abs(positions[i] - positions[i - size]) === 360) return true;
  }
  return false;
}

/**
 * Replace each longitude step with its shortest step, so supplied and shortest edges agree.
 * A step of exactly ±360° stays a full turn, as for the ±180° corners of a pole-closed ring.
 * With `closeRing`, a closed ring ends on its first longitude again. A path can keep its unrolled
 * last longitude, which is the same place but keeps the closing step short.
 */
function unrollShortestLongitudes(
  positions: NumericArray,
  size: number,
  closeRing = true
): NumericArray {
  const unrolled = Array.from(positions);
  for (let i = size; i < unrolled.length; i += size) {
    const supplied = positions[i] - positions[i - size];
    const delta = supplied % 360;
    const step =
      Math.abs(supplied) === 360
        ? supplied
        : delta > 180
          ? delta - 360
          : delta < -180
            ? delta + 360
            : delta;
    unrolled[i] = unrolled[i - size] + step;
  }
  if (closeRing && isClosedRing(positions, size)) unrolled[unrolled.length - size] = unrolled[0];
  return unrolled;
}

/** Split supplied edges into steps below 180° so shortest mode keeps their direction and span. */
function splitLongLongitudeEdges(positions: ArrayLike<number>, size: number): number[] {
  const split: number[] = [];
  for (let i = 0; i < positions.length; i += size) {
    const next = (i + size) % positions.length;
    const span = Math.abs(positions[next] - positions[i]);
    const segmentCount = Math.floor(span / 180) + 1;
    // A valid supplied ring spans at most one turn and needs at most three segments per edge.
    if (segmentCount > 3) {
      throw new GeographicSeamError('topology', 'Ring exceeds a single longitude chart');
    }
    for (let axis = 0; axis < size; axis++) split.push(positions[i + axis]);
    for (let segment = 1; segment < segmentCount; segment++) {
      const fraction = segment / segmentCount;
      for (let axis = 0; axis < size; axis++) {
        const a = positions[i + axis];
        const b = positions[next + axis];
        split.push(a + (b - a) * fraction);
      }
    }
  }
  return split;
}

/** Supply explicit pole metadata only for a ring with one full longitude turn. */
function getClipRing(
  positions: NumericArray,
  size: number,
  clip: GeographicClip
): GeographicPolygonRing {
  if (!windsOnce(positions, size)) return {positions};
  if (!clip.enclosedPole) {
    throw new Error('_geographicClip requires enclosedPole for a ring that encloses a pole');
  }

  // Use each scalar's ring mean at the synthetic pole, independent of the starting vertex.
  const end = positions.length - (isClosedRing(positions, size) ? size : 0);
  const poleAttributes = new Array<number>(size - 2).fill(0);
  for (let i = 0; i < end; i += size) {
    for (let j = 2; j < size; j++) {
      poleAttributes[j - 2] += (positions[i + j] - poleAttributes[j - 2]) / (i / size + 1);
    }
  }
  return {positions, pole: clip.enclosedPole, poleAttributes};
}

/** Clip packed rings, subdivide their edges, and retain visibility only for source edges. */
export function clipPolygon(
  positions: NumericArray,
  holeIndices: NumericArray | null,
  size: number,
  {clip, resolution}: {clip: GeographicClip; resolution?: number}
): CutPolygon[] {
  if (!positions.length) return [];
  const ringPositions: NumericArray[] = [];
  let start = 0;
  for (const end of [...(holeIndices || []), positions.length]) {
    ringPositions.push(positions.slice(start, end));
    start = end;
  }
  const poleClosed = ringPositions.map(ring => hasPoleClosure(ring, size));
  const hasClosure = poleClosed.some(Boolean);
  const rings = ringPositions.map<GeographicPolygonRing>((ring, i) => {
    if (poleClosed[i]) return {positions: ring};
    const clipRing = getClipRing(ring, size, clip);
    if (hasClosure && !clipRing.pole) clipRing.positions = unrollShortestLongitudes(ring, size);
    return clipRing;
  });

  // Once-winding rings need shortest mode. Split the supplied edges of other rings so the
  // clipper can keep those spans in the same mode, including any full-turn pole edge.
  const useSuppliedLongitudes = hasClosure && !rings.some(ring => ring.pole);
  if (hasClosure && !useSuppliedLongitudes) {
    for (const ring of rings) {
      if (!ring.pole) ring.positions = splitLongLongitudeEdges(ring.positions, size);
    }
  }
  const options = getClipOptions(clip, size, useSuppliedLongitudes ? 'supplied' : 'shortest');

  return clipGeographicPolygon(rings, options).map(component => {
    const packedPositions: number[] = [];
    const packedHoles: number[] = [];
    const edgeTypes: number[] = [];
    for (const ring of component.rings) {
      if (packedPositions.length) packedHoles.push(packedPositions.length);
      const {positions: source, edges} = ring;
      for (const [edgeIndex, edge] of edges.entries()) {
        const offset = edgeIndex * size;
        const nextOffset = offset + size;
        const edgeType = edge.kind === 'source' ? 1 : 0;
        packedPositions.push(...source.subarray(offset, nextOffset));
        edgeTypes.push(edgeType);

        const latitude = source[offset + 1];
        const nextLatitude = source[nextOffset + 1];
        if (resolution && !(Math.abs(latitude) === 90 && Math.abs(nextLatitude) === 90)) {
          const span = Math.max(
            Math.abs(source[nextOffset] - source[offset]),
            Math.abs(nextLatitude - latitude)
          );
          const segmentCount = Math.ceil(span / resolution);
          for (let segment = 1; segment < segmentCount; segment++) {
            const fraction = segment / segmentCount;
            for (let axis = 0; axis < size; axis++) {
              const a = source[offset + axis];
              const b = source[nextOffset + axis];
              packedPositions.push(a + (b - a) * fraction);
            }
            edgeTypes.push(edgeType);
          }
        }
      }
      packedPositions.push(...source.subarray(edges.length * size));
      edgeTypes.push(0); // Repeated closing vertex has no outgoing edge.
    }
    return {positions: packedPositions, holeIndices: packedHoles, edgeTypes};
  });
}

/** Clip a packed path, keeping the closing source edge of a loop. */
export function clipPath(
  path: NumericArray,
  size: number,
  clip: GeographicClip,
  loop: boolean
): number[][] {
  const closed = isClosedRing(path, size);
  const positions = loop && !closed ? [...path, ...path.slice(0, size)] : path;
  // Follow the fill: a pole-closed loop keeps its supplied longitudes. A loop with a full-turn
  // step, such as a latitude-band hole of a pole-closed polygon, keeps its full turns the same way.
  // In shortest mode they would collapse to zero-length steps.
  const isLoop = closed || loop;
  const poleClosed = isLoop && hasPoleClosure(positions, size);
  const fullTurn = isLoop && !poleClosed && hasFullTurnStep(positions, size);
  // Keep the unrolled closing vertex: moving it to the first longitude would turn the closing edge
  // by 360° when another edge was shortened.
  const input = fullTurn ? unrollShortestLongitudes(positions, size, false) : positions;
  const linearLongitude = poleClosed || fullTurn ? 'supplied' : 'shortest';
  const parts = clipGeographicPolyline(input, getClipOptions(clip, size, linearLongitude)).map(
    part => Array.from(part.positions)
  );

  // If the loop was cut, rejoin the pieces incident to its original start vertex.
  if ((closed || loop) && parts.length > 1) {
    const first = parts[0];
    const last = parts[parts.length - 1];
    if (first.slice(0, size).every((value, i) => value === last[last.length - size + i])) {
      parts[0] = last.concat(first.slice(size));
      parts.pop();
    }
  }
  return parts;
}
