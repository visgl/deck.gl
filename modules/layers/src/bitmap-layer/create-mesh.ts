// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {log} from '@deck.gl/core';
import {lerp} from '@math.gl/core/matrix';
import {subdivideTriangleMesh} from '@math.gl/geometry/polygon';

const DEFAULT_INDICES = new Uint32Array([0, 2, 1, 0, 3, 2]);
const DEFAULT_TEX_COORDS = new Float32Array([0, 1, 0, 0, 1, 0, 1, 1]);

/** Projection and metric for adaptive bitmap subdivision. */
type MeshProjection = {
  /** Convert a source position to the coordinates stored in the vertex attribute. */
  transform: (position: number[]) => number[];
  /** Convert packed positions to the space where the interpolation error is measured. */
  measure?: (packed: number[]) => number[];
  /** Maximum sampled interpolation error in meters. */
  tolerance: number;
  /** Meters per unit on each measurement axis when the scale is constant. */
  scale?: [number, number, number];
  /** Measure interpolation error with a scale that can vary by sample. */
  errorMetric?: Parameters<typeof subdivideTriangleMesh>[1]['errorMetric'];
  /** Reject antimeridian jumps in the packed Mercator input longitudes. */
  checkAntimeridian?: boolean;
};

/*
  1 ---- 2
  |      |
  |      |
  0 ---- 3
*/
/* eslint-disable max-statements */
/** Build a bitmap mesh with optional uniform and adaptive subdivision. */
export default function createMesh(bounds, resolution, projection?: MeshProjection) {
  if (projection) return createProjectedMesh(bounds, resolution, projection);
  if (!resolution) {
    return createQuad(bounds);
  }
  const maxXSpan = Math.max(
    Math.abs(bounds[0][0] - bounds[3][0]),
    Math.abs(bounds[1][0] - bounds[2][0])
  );
  const maxYSpan = Math.max(
    Math.abs(bounds[1][1] - bounds[0][1]),
    Math.abs(bounds[2][1] - bounds[3][1])
  );
  const uCount = Math.ceil(maxXSpan / resolution) + 1;
  const vCount = Math.ceil(maxYSpan / resolution) + 1;

  const vertexCount = (uCount - 1) * (vCount - 1) * 6;
  const indices = new Uint32Array(vertexCount);
  const texCoords = new Float32Array(uCount * vCount * 2);
  const positions = new Float64Array(uCount * vCount * 3);

  // Tesselate
  let vertex = 0;
  let index = 0;
  for (let u = 0; u < uCount; u++) {
    const ut = u / (uCount - 1);
    for (let v = 0; v < vCount; v++) {
      const vt = v / (vCount - 1);
      const p = interpolateQuad(bounds, ut, vt);

      positions[vertex * 3 + 0] = p[0];
      positions[vertex * 3 + 1] = p[1];
      positions[vertex * 3 + 2] = p[2] || 0;

      texCoords[vertex * 2 + 0] = ut;
      texCoords[vertex * 2 + 1] = 1 - vt;

      if (u > 0 && v > 0) {
        indices[index++] = vertex - vCount;
        indices[index++] = vertex - vCount - 1;
        indices[index++] = vertex - 1;
        indices[index++] = vertex - vCount;
        indices[index++] = vertex - 1;
        indices[index++] = vertex;
      }

      vertex++;
    }
  }
  return {
    vertexCount,
    positions,
    indices,
    texCoords
  };
}

function createQuad(bounds) {
  const positions = new Float64Array(12);
  // [[minX, minY], [minX, maxY], [maxX, maxY], [maxX, minY]]
  for (let i = 0; i < bounds.length; i++) {
    positions[i * 3 + 0] = bounds[i][0];
    positions[i * 3 + 1] = bounds[i][1];
    positions[i * 3 + 2] = bounds[i][2] || 0;
  }

  return {
    vertexCount: 6,
    positions,
    indices: DEFAULT_INDICES,
    texCoords: DEFAULT_TEX_COORDS
  };
}

/** Interpolate a source position from the four bitmap corners. */
function interpolateQuad(quad, ut: number, vt: number) {
  return lerp(lerp(quad[0], quad[1], vt), lerp(quad[3], quad[2], vt), ut);
}

/** Reject wrapped edges. Sample the midpoint to distinguish a jump from a wide continuous edge. */
function validateAntimeridian(
  uv: Float64Array,
  indices: Uint32Array,
  getLongitude: (vertex: number) => number,
  project: (u: number, v: number) => number[]
) {
  for (let i = 0; i < indices.length; i += 3) {
    for (let edge = 0; edge < 3; edge++) {
      const a = indices[i + edge];
      const b = indices[i + ((edge + 1) % 3)];
      const longitudeA = getLongitude(a);
      const longitudeB = getLongitude(b);
      if (Math.abs(longitudeA - longitudeB) <= 180) continue;

      const [midpoint] = project((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2);
      if (Math.abs(longitudeA - midpoint) > 180 || Math.abs(longitudeB - midpoint) > 180) {
        throw new Error('BitmapLayer: _projectionTolerance mesh crosses the Mercator antimeridian');
      }
    }
  }
}

/** Number of times to coarsen the tolerance (4x each) after a mesh exceeds its limits. */
const MAX_TOLERANCE_RETRIES = 16;

/** Refine in UV space so arbitrary quads retain their bilinear position mapping. */
function createProjectedMesh(
  bounds,
  resolution,
  {transform, measure, tolerance, scale, errorMetric, checkAntimeridian}: MeshProjection
) {
  const seed = createMesh(bounds, resolution);
  const uv = Float64Array.from(seed.texCoords);
  for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - uv[i];
  /** Project the source position at a mesh UV. */
  const project = (u: number, v: number) => {
    const point = interpolateQuad(bounds, u, v);
    return transform([point[0], point[1], point[2] ?? 0]);
  };
  /** Refine the seed mesh at the requested or coarsened tolerance. */
  const subdivide = (effectiveTolerance: number) =>
    subdivideTriangleMesh(
      {positions: uv, indices: seed.indices},
      {
        size: 2,
        targetSize: 3,
        tolerance: effectiveTolerance,
        errorMetric,
        transform: position => {
          const packed = project(position[0], position[1]);
          const measured = measure ? measure(packed) : packed;
          return scale ? measured.map((value, axis) => value * scale[axis]) : measured;
        }
      }
    );
  // A tolerance that needs more than the vertex or triangle limit falls back to a coarser
  // mesh, so the bitmap still draws.
  let effectiveTolerance = tolerance;
  let refined: ReturnType<typeof subdivideTriangleMesh> | null = null;
  for (let attempt = 0; !refined; attempt++) {
    try {
      refined = subdivide(effectiveTolerance);
    } catch (error) {
      if (
        !(error instanceof RangeError) ||
        (error.message !== 'Triangle mesh subdivision exceeded maxVertices' &&
          error.message !== 'Triangle mesh subdivision exceeded maxTriangles') ||
        attempt >= MAX_TOLERANCE_RETRIES
      ) {
        throw error;
      }
      // A wrapped seed edge can force the same split at every tolerance.
      if (checkAntimeridian && attempt === 0) {
        const longitudes = Float64Array.from(
          {length: uv.length / 2},
          (_, i) => project(uv[i * 2], uv[i * 2 + 1])[0]
        );
        validateAntimeridian(uv, seed.indices, vertex => longitudes[vertex], project);
      }
      effectiveTolerance *= 4;
    }
  }
  const vertexCount = refined.sourcePositions.length / 2;
  const positions = new Float64Array(vertexCount * 3);
  const texCoords = new Float32Array(vertexCount * 2);
  const projectedPositions = measure
    ? new Float64Array(vertexCount * 3)
    : scale
      ? refined.positions.map((value, index) => value / scale[index % 3])
      : refined.positions;
  for (let i = 0; i < vertexCount; i++) {
    const u = refined.sourcePositions[i * 2];
    const v = refined.sourcePositions[i * 2 + 1];
    const point = interpolateQuad(bounds, u, v);
    const source = [point[0], point[1], point[2] ?? 0];
    positions.set(source, i * 3);
    if (measure) projectedPositions.set(transform(source), i * 3);
    texCoords.set([u, 1 - v], i * 2);
  }
  if (checkAntimeridian) {
    validateAntimeridian(
      refined.sourcePositions,
      refined.indices,
      vertex => projectedPositions[vertex * 3],
      project
    );
  }
  if (effectiveTolerance !== tolerance) {
    log.warn(
      `BitmapLayer: _projectionTolerance ${tolerance} needs too many vertices; using ${effectiveTolerance}`
    )();
  }
  return {
    vertexCount: refined.indices.length,
    positions,
    projectedPositions,
    indices: refined.indices,
    texCoords
  };
}
