// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Tesselator} from '@deck.gl/core';
import {normalizePath} from './path';
import {subdividePolyline} from '@math.gl/geometry/polygon';
import {clipPath, isClosedRing} from '../utils/geographic-clip';

import type {TypedArray} from '@math.gl/core/matrix';
import type {PathGeometry, FlatPathGeometry, NormalizedPathGeometry} from './path';
import type {GeographicClip} from '../utils/geographic-clip';

const START_CAP = 1;
const END_CAP = 2;
const INVALID = 4;

/** Space for WebGL's final neighbor reads, including high and low XYZ components. */
export const PATH_POSITION_PADDING = 18;

// This class is set up to allow querying one attribute at a time
// the way the AttributeManager expects it
export default class PathTesselator extends Tesselator<
  PathGeometry,
  NormalizedPathGeometry,
  {
    fp64?: boolean;
    resolution?: number;
    projectionTolerance?: number;
    projectionToleranceScale?: [number, number, number];
    /** Geographic clipping applied before subdivision and projection. */
    geographicClip?: GeographicClip | null;
    wrapLongitude?: boolean;
    loop?: boolean;
    isWebGPU?: boolean;
  }
> {
  constructor(opts) {
    super({
      ...opts,
      attributes: {
        positions: {
          size: 3,
          padding: PATH_POSITION_PADDING,
          type: opts.fp64 ? Float64Array : Float32Array
        },
        // WebGPU vertex inputs use a 4-byte scalar; keep WebGL's compact uint8 buffer unchanged.
        segmentTypes: {size: 1, type: opts.isWebGPU ? Float32Array : Uint8ClampedArray}
      }
    });
  }

  /** Clear WebGL neighbor padding at the current logical end, which can move on reuse. */
  protected override _rebuildGeometry(dataRange?: {startRow: number; endRow?: number}): void {
    super._rebuildGeometry(dataRange);
    /** First element after the packed XYZ positions. */
    const positionEnd = this.instanceCount * 3;
    this.attributes.positions?.fill(0, positionEnd, positionEnd + PATH_POSITION_PADDING);
  }

  /** Get packed attribute by name */
  get(attributeName: string): TypedArray | null {
    return this.attributes[attributeName];
  }

  /** Get rendered segment indexes in source traversal order. */
  getPathSegmentIndices(dataIndex: number): number[] {
    const segmentTypes = this.attributes.segmentTypes as TypedArray;
    const rowStart = this.vertexStarts[dataIndex];
    const rowEnd = Math.min(
      this.vertexStarts[dataIndex + 1] ?? this.instanceCount,
      this.instanceCount
    );
    const result: number[] = [];

    for (let segmentIndex = rowStart; segmentIndex < rowEnd - 1; segmentIndex++) {
      if ((segmentTypes[segmentIndex] & INVALID) === 0) {
        result.push(segmentIndex);
      }
    }

    // Closed paths are padded as [INVALID, B→C, C→A, A→B, INVALID, INVALID].
    // Visit A→B first so consumers can anchor values at the first source position.
    if (result.length && (segmentTypes[rowStart] & INVALID) !== 0) {
      result.unshift(result.pop()!);
    }
    return result;
  }

  /* Implement base Tesselator interface */
  protected getGeometryFromBuffer(buffer) {
    // Prepared positions still need reading when their source CRS requires conversion.
    if (this.normalize || this.opts.transform || this.opts.isWebGPU) {
      return super.getGeometryFromBuffer(buffer);
    }
    return null;
  }

  protected prepareGeometry(path: PathGeometry): PathGeometry {
    const {
      geographicClip,
      loop,
      resolution,
      wrapLongitude,
      projectionTolerance,
      projectionToleranceScale,
      transform
    } = this.opts;
    const size = this.inputPositionSize;
    let prepared: NormalizedPathGeometry;
    if (geographicClip) {
      const flat = this.normalize ? normalizePath(path, size) : (path as NormalizedPathGeometry);
      const parts = (isCut(flat) ? flat : [flat]).flatMap(part =>
        clipPath(part, size, geographicClip, Boolean(loop))
      );
      prepared = resolution
        ? parts.map(part => normalizePath(part, size, resolution) as FlatPathGeometry)
        : parts;
    } else {
      prepared = this.normalize
        ? normalizePath(path, size, resolution, wrapLongitude)
        : (path as NormalizedPathGeometry);
    }
    if (!projectionTolerance) return prepared as PathGeometry;
    if ((!this.normalize && !geographicClip) || !transform) {
      throw new Error('Projection refinement requires normalized, preprojected paths');
    }
    const scale = projectionToleranceScale || [1, 1, 1];
    const refine = (part: FlatPathGeometry) =>
      subdividePolyline(part, {
        size: this.inputPositionSize as 2 | 3,
        targetSize: 3,
        transform: position => {
          const projected = transform(Array.from(position));
          return projected.map((value, index) => value * scale[index]);
        },
        tolerance: projectionTolerance
      }).sourcePositions;
    return (isCut(prepared) ? prepared.map(refine) : refine(prepared)) as PathGeometry;
  }

  /* Implement base Tesselator interface */
  protected normalizeGeometry(path: PathGeometry): NormalizedPathGeometry {
    if (this.opts.geographicClip && !this.opts.transform) {
      return this.prepareGeometry(path) as NormalizedPathGeometry;
    }
    if (this.normalize && !this.opts.transform) {
      return normalizePath(path, this.positionSize, this.opts.resolution, this.opts.wrapLongitude);
    }
    return path as NormalizedPathGeometry;
  }

  /* Implement base Tesselator interface */
  protected getGeometrySize(path: NormalizedPathGeometry): number {
    if (isCut(path)) {
      let size = 0;
      for (const subPath of path) {
        size += this.getGeometrySize(subPath);
      }
      return size;
    }
    const numPoints = this.getPathLength(path);
    if (numPoints < 2) {
      // invalid path
      return 0;
    }
    if (this.isClosed(path)) {
      // minimum 3 vertices
      return numPoints < 3 ? 0 : numPoints + 2;
    }
    return numPoints;
  }

  /* Implement base Tesselator interface */
  protected updateGeometryAttributes(
    path: NormalizedPathGeometry | null,
    context: {
      vertexStart: number;
      geometrySize: number;
    }
  ): void {
    if (context.geometrySize === 0) {
      return;
    }
    if (path && isCut(path)) {
      for (const subPath of path) {
        const geometrySize = this.getGeometrySize(subPath);
        context.geometrySize = geometrySize;
        this.updateGeometryAttributes(subPath, context);
        context.vertexStart += geometrySize;
      }
    } else {
      this._updateSegmentTypes(path, context);
      this._updatePositions(path, context);
    }
  }

  private _updateSegmentTypes(
    path: FlatPathGeometry | null,
    context: {
      vertexStart: number;
      geometrySize: number;
    }
  ) {
    const segmentTypes = this.attributes.segmentTypes as TypedArray;
    const isPathClosed = path ? this.isClosed(path) : false;
    const {vertexStart, geometrySize} = context;

    // positions   --  A0 A1 B0 B1 B2 B3 B0 B1 B2 --
    // segmentTypes     3  4  4  0  0  0  0  4  4
    segmentTypes.fill(0, vertexStart, vertexStart + geometrySize);
    if (isPathClosed) {
      segmentTypes[vertexStart] = INVALID;
      segmentTypes[vertexStart + geometrySize - 2] = INVALID;
    } else {
      segmentTypes[vertexStart] += START_CAP;
      segmentTypes[vertexStart + geometrySize - 2] += END_CAP;
    }
    segmentTypes[vertexStart + geometrySize - 1] = INVALID;
  }

  private _updatePositions(
    path: FlatPathGeometry | null,
    context: {
      vertexStart: number;
      geometrySize: number;
    }
  ) {
    const {positions} = this.attributes;
    if (!positions || !path) {
      return;
    }
    const {vertexStart, geometrySize} = context;
    const p = new Array(3);

    // positions   --  A0 A1 B0 B1 B2 B3 B0 B1 B2 --
    // segmentTypes     3  4  4  0  0  0  0  4  4
    for (let i = vertexStart, ptIndex = 0; ptIndex < geometrySize; i++, ptIndex++) {
      this.getPointOnPath(path, ptIndex, p);
      positions[i * 3] = p[0];
      positions[i * 3 + 1] = p[1];
      positions[i * 3 + 2] = p[2];
    }
  }

  // Utilities
  /** Returns the number of points in the path */
  private getPathLength(path: FlatPathGeometry): number {
    return path.length / this.positionSize;
  }

  /** Returns a point on the path at the specified index */
  private getPointOnPath(path: FlatPathGeometry, index: number, target: number[] = []): number[] {
    const {positionSize} = this;
    if (index * positionSize >= path.length) {
      // loop
      index += 1 - path.length / positionSize;
    }
    const i = index * positionSize;
    target[0] = path[i];
    target[1] = path[i + 1];
    target[2] = (positionSize === 3 && path[i + 2]) || 0;
    return target;
  }

  // Returns true if the first and last points are identical
  private isClosed(path: FlatPathGeometry): boolean {
    if (!this.normalize) {
      return Boolean(
        this.opts.loop && (!this.opts.geographicClip || isClosedRing(path, this.positionSize))
      );
    }
    return isClosedRing(path, this.positionSize);
  }
}

/** Distinguish a cut path from one packed part. */
function isCut(path: NormalizedPathGeometry): path is FlatPathGeometry[] {
  return Array.isArray(path[0]) || ArrayBuffer.isView(path[0]);
}
