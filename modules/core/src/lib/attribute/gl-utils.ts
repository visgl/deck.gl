// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {dataTypeDecoder, getTypedArrayConstructor} from '@luma.gl/core';
import type {BufferAttributeLayout, VertexFormat} from '@luma.gl/core';
import type {VertexUploadLayout} from '@luma.gl/core/webgpu/vertex-upload';
import type {TypedArrayConstructor} from '../../types/types';
import type {BufferAccessor, DataColumnSettings, DataType, LogicalDataType} from './data-column';

export function typedArrayFromDataType(type: LogicalDataType): TypedArrayConstructor {
  // Sorted in some order of likelihood to reduce amount of comparisons
  switch (type) {
    case 'float64':
      return Float64Array;
    case 'uint8':
    case 'unorm8':
      return Uint8ClampedArray;
    default:
      return getTypedArrayConstructor(type);
  }
}

export const dataTypeFromTypedArray = dataTypeDecoder.getDataType.bind(dataTypeDecoder);

/** Returns the byte length of one element of `type` in a vertex buffer */
export function getDataTypeByteLength(type: DataType): number {
  return dataTypeDecoder.getDataTypeInfo(type).byteLength;
}

/** 8- and 16-bit vertex data types */
const SMALL_DATA_TYPES: readonly string[] = [
  'uint8',
  'sint8',
  'unorm8',
  'snorm8',
  'uint16',
  'sint16',
  'unorm16',
  'snorm16'
];

export function getBufferAttributeLayout(
  name: string,
  accessor: BufferAccessor,
  deviceType: 'webgpu' | 'webgl' | string
): BufferAttributeLayout | null {
  if ((accessor.size as number) > 4) {
    // Definitely not valid. TODO - stricter validation?
    return null;
  }
  const isWebGPU = deviceType === 'webgpu';
  const isSmallType = Boolean(accessor.type && SMALL_DATA_TYPES.includes(accessor.type));
  // TODO(ibgreen): WebGPU change. Currently we always use normalized 8 bit integers
  const type =
    isWebGPU && accessor.type === 'uint8' && (accessor.size as number) > 1
      ? 'unorm8'
      : accessor.type;
  const byteOffset = accessor.offset || 0;
  // Single-component 8/16-bit formats are not available in every WebGPU implementation. Scalars
  // are read as x2 of the same type: the row stride is padded to 4 bytes, so the second
  // component stays within the row, and the shader ignores it. An element inside a wider row can
  // start at an offset that is only valid for the single-component format, which is kept there.
  const readScalarAsPair =
    isWebGPU &&
    isSmallType &&
    accessor.size === 1 &&
    byteOffset % (2 * getDataTypeByteLength(accessor.type as DataType)) === 0;
  const size = readScalarAsPair ? 2 : (accessor.size as number);
  const webglOnly = !isWebGPU && size === 3 && isSmallType;
  return {
    attribute: name,
    // @ts-expect-error Not all combinations are valid vertex formats; it's up to DataColumn to ensure
    format:
      size > 1 ? (`${type}x${size}${webglOnly ? '-webgl' : ''}` as VertexFormat) : accessor.type,
    byteOffset
    // Note stride is set on the top level
  };
}

/** Describes the logical source bytes for luma.gl's portable WebGPU upload planner. */
export function getVertexUploadSource(accessor: DataColumnSettings<unknown>): VertexUploadLayout {
  const type = accessor.type === 'uint8' && accessor.size > 1 ? 'unorm8' : accessor.type;
  // The logical source can use WebGL-only formats even though its upload cannot.
  const source = getBufferAttributeLayout('', {...accessor, type}, 'webgl')!;
  return {
    format: source.format,
    byteStride: accessor.stride || accessor.size * getDataTypeByteLength(type),
    byteOffset: source.byteOffset
  };
}

export function getStride(accessor: DataColumnSettings<unknown>): number {
  return accessor.stride || accessor.size * accessor.bytesPerElement;
}

export function bufferLayoutEqual(
  accessor1: DataColumnSettings<unknown>,
  accessor2: DataColumnSettings<unknown>
) {
  return (
    accessor1.type === accessor2.type &&
    accessor1.size === accessor2.size &&
    getStride(accessor1) === getStride(accessor2) &&
    (accessor1.offset || 0) === (accessor2.offset || 0)
  );
}
