// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createIterable, getAccessorFromBuffer} from './iterable-utils';
import defaultTypedArrayManager from './typed-array-manager';
import assert from './assert';

import {Buffer} from '@luma.gl/core';

import type {BinaryAttribute} from '../lib/attribute/attribute';
import type {TypedArray} from '../types/types';
import type {AccessorFunction} from '../types/layer-props';
import type {TypedArrayManager} from './typed-array-manager';

type ExternalBuffer = TypedArray | Buffer | BinaryAttribute;

type TesselatorOptions<GeometryT, ExtraOptionsT> = ExtraOptionsT & {
  attributes?: Record<string, any>;
  getGeometry?: AccessorFunction<any, GeometryT>;
  /** Transforms each position after input-space subdivision, before tessellation. */
  transform?: ((position: number[]) => number[]) | null;
  data?: any;
  buffers?: Record<string, ExternalBuffer>;
  geometryBuffer?: ExternalBuffer;
  positionFormat?: 'XY' | 'XYZ';
  dataChanged?: {startRow: number; endRow?: number}[] | string | false;
  normalize?: boolean;
};

export type GeometryUpdateContext = {
  vertexStart: number;
  indexStart: number;
  geometrySize: number;
  geometryIndex: number;
};

export default abstract class Tesselator<GeometryT, NormalizedGeometryT, ExtraOptionsT> {
  opts: TesselatorOptions<GeometryT, ExtraOptionsT>;
  typedArrayManager: TypedArrayManager;
  indexStarts: number[] = [0];
  vertexStarts: number[] = [0];
  vertexCount: number = 0;
  instanceCount: number = 0;
  attributes: Record<string, TypedArray | null>;

  protected _attributeDefs: any;
  protected data: any;
  protected geometryAccessor?: AccessorFunction<any, GeometryT> | null;
  protected inputPositionSize!: number;
  protected geometryBuffer?: ExternalBuffer;
  protected buffers!: Record<string, ExternalBuffer>;
  protected positionSize!: number;
  protected normalize!: boolean;

  constructor(opts: TesselatorOptions<GeometryT, ExtraOptionsT>) {
    const {attributes = {}} = opts;

    this.typedArrayManager = defaultTypedArrayManager;
    this.attributes = {};
    this._attributeDefs = attributes;
    this.opts = opts;

    this.updateGeometry(opts);
  }

  /* Public methods */
  updateGeometry(opts: TesselatorOptions<GeometryT, ExtraOptionsT>): void {
    Object.assign(this.opts, opts);
    const {
      data,
      buffers = {},
      getGeometry,
      geometryBuffer,
      positionFormat,
      dataChanged,
      normalize = true
    } = this.opts;
    this.data = data;
    this.geometryAccessor = getGeometry;
    this.inputPositionSize =
      // @ts-ignore (2339) when geometryBuffer is a luma Buffer, size falls back to positionFormat
      (geometryBuffer && geometryBuffer.size) || (positionFormat === 'XY' ? 2 : 3);
    this.positionSize = this.opts.transform ? 3 : this.inputPositionSize;
    this.buffers = buffers;
    this.normalize = normalize;

    // Handle external logical value
    if (geometryBuffer) {
      assert(data.startIndices); // binary data missing startIndices
      this.geometryAccessor = this.getGeometryFromBuffer(geometryBuffer);

      if (!normalize && !this.opts.transform) {
        // Only untransformed geometry can use the input buffer directly.
        // TODO - avoid mutating user-provided object
        buffers.vertexPositions = geometryBuffer;
      }
    }
    const hadGeometryBuffer = Boolean(this.geometryBuffer);
    this.geometryBuffer = buffers.vertexPositions;
    // An external buffer is not copied to `attributes`, and `vertexStarts` can be the index array of
    // the user. The first update without the buffer must rebuild all rows, not only the changed ones.
    const needsFullUpdate = hadGeometryBuffer && !this.geometryBuffer;

    if (Array.isArray(dataChanged) && !needsFullUpdate) {
      // is partial update
      for (const dataRange of dataChanged as {startRow: number; endRow?: number}[]) {
        this._rebuildGeometry(dataRange);
      }
    } else {
      this._rebuildGeometry();
    }
  }

  updatePartialGeometry({startRow, endRow}: {startRow: number; endRow: number}): void {
    this._rebuildGeometry({startRow, endRow});
  }

  /** Retrieve and transform geometry without modifying accessor-owned coordinates. */
  protected getGeometry(...args: Parameters<AccessorFunction<any, GeometryT>>): GeometryT | null {
    const geometry = this.geometryAccessor?.(...args);
    if (!geometry || !this.opts.transform) return geometry ?? null;
    const prepared = this.prepareGeometry(geometry);
    return transformGeometry(prepared, this.inputPositionSize, this.opts.transform) as GeometryT;
  }

  /** Subdivide in input coordinates before applying a nonlinear position transform. */
  protected prepareGeometry(geometry: GeometryT): GeometryT {
    return geometry;
  }

  // Subclass interface

  /** Convert geometry to a uniform shape */
  protected abstract normalizeGeometry(geometry: GeometryT): NormalizedGeometryT;

  /** Update the positions buffer of a single geometry */
  protected abstract updateGeometryAttributes(
    geometry: NormalizedGeometryT | null,
    context: GeometryUpdateContext
  );

  /** Get the number of vertices in a geometry */
  protected abstract getGeometrySize(geometry: NormalizedGeometryT): number;

  protected getGeometryFromBuffer(
    geometryBuffer: ExternalBuffer
  ): AccessorFunction<any, GeometryT> | null {
    const value = (geometryBuffer as BinaryAttribute).value || geometryBuffer;
    if (!ArrayBuffer.isView(value)) {
      // Cannot read binary geometries
      return null;
    }

    // @ts-ignore (2322) NumericArray not assignable to GeometryT
    return getAccessorFromBuffer(value, {
      // The buffer still contains input coordinates; transforms produce XYZ afterwards.
      size: this.inputPositionSize,
      offset: (geometryBuffer as BinaryAttribute).offset,
      stride: (geometryBuffer as BinaryAttribute).stride,
      startIndices: this.data.startIndices
    });
  }

  /* Private utility methods */
  private _allocate(instanceCount: number, copy: boolean): void {
    // allocate attributes
    const {attributes, buffers, _attributeDefs, typedArrayManager} = this;
    for (const name in _attributeDefs) {
      if (name in buffers) {
        // Use external buffer
        typedArrayManager.release(attributes[name]);
        attributes[name] = null;
      } else {
        const def = _attributeDefs[name];
        // If dataRange is supplied, this is a partial update.
        // In case we need to reallocate the typed array, it will need the old values copied
        // before performing partial update.
        def.copy = copy;

        attributes[name] = typedArrayManager.allocate(attributes[name], instanceCount, def);
      }
    }
  }

  /**
   * Visit all objects
   * `data` is expected to be an iterable consistent with the base Layer expectation
   */
  private _forEachGeometry(
    visitor: (geometry: GeometryT | null, index: number) => void,
    startRow: number,
    endRow: number
  ): void {
    const {data} = this;
    const {iterable, objectInfo} = createIterable(data, startRow, endRow);
    for (const object of iterable) {
      objectInfo.index++;
      const geometry = this.getGeometry(object, objectInfo);
      visitor(geometry, objectInfo.index);
    }
  }

  /** Rebuild packed geometry for the full data set or a changed row range. */
  /* eslint-disable complexity,max-statements */
  protected _rebuildGeometry(dataRange?: {startRow: number; endRow?: number}): void {
    if (!this.data) {
      return;
    }

    let {indexStarts, vertexStarts, instanceCount} = this;
    const {data, geometryBuffer} = this;
    const {startRow = 0, endRow = Infinity} = dataRange || {};

    const normalizedData: Record<number, NormalizedGeometryT | null> = {};

    if (!dataRange) {
      // Full update - regenerate buffer layout from scratch
      indexStarts = [0];
      vertexStarts = [0];
    }
    if (this.normalize || !geometryBuffer) {
      this._forEachGeometry(
        (geometry: GeometryT | null, dataIndex: number) => {
          const normalizedGeometry = geometry && this.normalizeGeometry(geometry);
          normalizedData[dataIndex] = normalizedGeometry;
          vertexStarts[dataIndex + 1] =
            vertexStarts[dataIndex] +
            (normalizedGeometry ? this.getGeometrySize(normalizedGeometry) : 0);
        },
        startRow,
        endRow
      );
      // count instances
      instanceCount = vertexStarts[vertexStarts.length - 1];
    } else {
      // assume user provided data is already normalized
      vertexStarts = data.startIndices;
      instanceCount = vertexStarts[data.length] || 0;

      if (ArrayBuffer.isView(geometryBuffer)) {
        instanceCount = instanceCount || geometryBuffer.length / this.positionSize;
      } else if (geometryBuffer instanceof Buffer) {
        const byteStride = this.positionSize * 4;
        instanceCount = instanceCount || geometryBuffer.byteLength / byteStride;
      } else if (geometryBuffer.buffer) {
        const byteStride = geometryBuffer.stride || this.positionSize * 4;
        instanceCount = instanceCount || geometryBuffer.buffer.byteLength / byteStride;
      } else if (geometryBuffer.value) {
        const bufferValue = geometryBuffer.value;
        const elementStride =
          // @ts-ignore (2339) if stride is not specified, will fall through to positionSize
          geometryBuffer.stride / bufferValue.BYTES_PER_ELEMENT || this.positionSize;
        instanceCount = instanceCount || bufferValue.length / elementStride;
      }
    }

    // allocate attributes
    this._allocate(instanceCount, Boolean(dataRange));

    this.indexStarts = indexStarts;
    this.vertexStarts = vertexStarts;
    this.instanceCount = instanceCount;

    // @ts-ignore (2739) context will be populated in the loop
    const context: GeometryUpdateContext = {};

    const updateGeometry = (geometry: NormalizedGeometryT | null, dataIndex: number) => {
      context.vertexStart = vertexStarts[dataIndex];
      context.indexStart = indexStarts[dataIndex];
      const vertexEnd = vertexStarts[dataIndex + 1] ?? instanceCount;
      context.geometrySize = vertexEnd - vertexStarts[dataIndex];
      context.geometryIndex = dataIndex;
      this.updateGeometryAttributes(geometry, context);
    };
    if (this.normalize || !geometryBuffer) {
      for (
        let dataIndex = startRow;
        dataIndex < Math.min(endRow, vertexStarts.length - 1);
        dataIndex++
      ) {
        updateGeometry(normalizedData[dataIndex], dataIndex);
      }
    } else {
      this._forEachGeometry(
        (geometry, dataIndex) => {
          updateGeometry(geometry as unknown as NormalizedGeometryT, dataIndex);
        },
        startRow,
        endRow
      );
    }

    this.vertexCount = indexStarts[indexStarts.length - 1];
  }
}

// Geometry containers retain topology metadata; only position arrays are transformed.
function transformGeometry(geometry: any, size: number, transform: (p: number[]) => number[]): any {
  if ('positions' in geometry) {
    return {
      ...geometry,
      positions: transformGeometry(geometry.positions, size, transform),
      ...(geometry.holeIndices && {
        holeIndices: Array.from(
          geometry.holeIndices as ArrayLike<number>,
          index => (index / size) * 3
        )
      })
    };
  }
  if (!geometry.length) return [];
  if (typeof geometry[0] !== 'number') {
    return Array.from(geometry as ArrayLike<unknown>, part =>
      transformGeometry(part, size, transform)
    );
  }
  const result: number[] = [];
  for (let i = 0; i < geometry.length; i += size) {
    const position = transform([geometry[i], geometry[i + 1], size === 3 ? geometry[i + 2] : 0]);
    result.push(position[0], position[1], position[2] ?? 0);
  }
  return result;
}
