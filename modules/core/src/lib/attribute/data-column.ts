// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* eslint-disable complexity */
import type {Device, NormalizedDataType} from '@luma.gl/core';
import {Buffer, BufferLayout, BufferAttributeLayout} from '@luma.gl/core';

import {
  typedArrayFromDataType,
  getBufferAttributeLayout,
  getStride,
  dataTypeFromTypedArray,
  isWebGLOnlyX3Type
} from './gl-utils';
import typedArrayManager from '../../utils/typed-array-manager';
import {toDoublePrecisionArray} from '../../utils/math-utils';
import log from '../../utils/log';

import type {TypedArray, NumericArray, TypedArrayConstructor} from '../../types/types';

export type DataType = Exclude<NormalizedDataType, 'float16'>;
export type LogicalDataType = DataType | 'float64';

export type BufferAccessor = {
  /** Vertex data type. */
  type?: DataType;
  /** The number of elements per vertex attribute. */
  size?: number;
  /** Offset of the first vertex attribute into the buffer, in bytes. */
  offset?: number;
  /** The offset between the beginning of consecutive vertex attributes, in bytes. */
  stride?: number;
};

export type ShaderAttributeOptions = Partial<BufferAccessor> & {
  offset: number;
  stride: number;
  vertexOffset?: number;
  elementOffset?: number;
};

function resolveShaderAttribute(
  baseAccessor: DataColumnSettings<any>,
  shaderAttributeOptions: Partial<ShaderAttributeOptions>
): ShaderAttributeOptions {
  // All shader attributes share the parent's stride
  const stride = getStride(baseAccessor);
  // `vertexOffset` is used to access the neighboring vertex's value
  // e.g. `nextPositions` in polygon
  const vertexOffset =
    shaderAttributeOptions.vertexOffset !== undefined
      ? shaderAttributeOptions.vertexOffset
      : baseAccessor.vertexOffset || 0;
  // `elementOffset` is defined when shader attribute's size is smaller than the parent's
  // e.g. `translations` in transform matrix
  const elementOffset = shaderAttributeOptions.elementOffset || 0;
  const offset =
    // offsets defined by the attribute
    vertexOffset * stride +
    elementOffset * baseAccessor.bytesPerElement +
    // offsets defined by external buffers if any
    (baseAccessor.offset || 0);

  return {
    ...shaderAttributeOptions,
    offset,
    stride
  };
}

function resolveDoublePrecisionShaderAttributes(
  baseAccessor: DataColumnSettings<any>,
  shaderAttributeOptions: Partial<ShaderAttributeOptions>
): {
  high: ShaderAttributeOptions;
  low: ShaderAttributeOptions;
} {
  const resolvedOptions = resolveShaderAttribute(baseAccessor, shaderAttributeOptions);

  return {
    high: resolvedOptions,
    low: {
      ...resolvedOptions,
      offset: resolvedOptions.offset + baseAccessor.size * 4
    }
  };
}

/** Default 4th-component values for 3-component types padded to 4 components on WebGPU. */
const WEBGL_ONLY_X3_PAD_VALUES: Record<string, number> = {
  // WebGPU maps uint8 to unorm8 in getBufferAttributeLayout, so 255 represents 1.0.
  uint8: 255,
  unorm8: 255,
  snorm8: 127,
  sint8: 1,
  unorm16: 65535,
  snorm16: 32767,
  uint16: 1,
  sint16: 1
};

/** Byte layout of the packed 3-component source rows behind a padded WebGPU buffer. */
type PaddedSource = {
  /** Declared component vertex type of the 3-component source rows. */
  type: DataType;
  /** Byte offset to the first source row within `value`. */
  offset: number;
  /** Byte stride between consecutive source rows within `value`. */
  stride: number;
  /** Vertex offset into the destination GPU buffer, in rows. */
  vertexOffset: number;
  /** Whether the source was removed. The GPU buffer keeps the padded rows until the next upload. */
  removed?: boolean;
};

/** Number of complete 3-component rows in `source`. */
function getPaddedRowCount(source: TypedArray, {type, offset, stride}: PaddedSource): number {
  const rowByteLength = 3 * typedArrayFromDataType(type).BYTES_PER_ELEMENT;
  return Math.max(0, Math.floor((source.byteLength - offset - rowByteLength) / stride) + 1);
}

/**
 * Pads 3-component rows to 4 components for WebGPU vertex formats and 4-byte writes.
 * Rows are copied as bytes of the declared vertex type, which may differ from the type of the
 * array that holds them, e.g. unorm16 values in a Uint8Array.
 */
function padTo4Components(
  source: TypedArray,
  paddedSource: PaddedSource,
  startRow: number = 0,
  endRow: number = getPaddedRowCount(source, paddedSource)
): TypedArray {
  const {type, offset, stride} = paddedSource;
  const ArrayType = typedArrayFromDataType(type);
  const rowByteLength = 3 * ArrayType.BYTES_PER_ELEMENT;
  const padded = new ArrayType((endRow - startRow) * 4).fill(WEBGL_ONLY_X3_PAD_VALUES[type] ?? 0);
  const sourceBytes = new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  const paddedBytes = new Uint8Array(padded.buffer);
  for (let row = startRow; row < endRow; row++) {
    const src = row * stride + offset;
    const dst = (row - startRow) * 4 * ArrayType.BYTES_PER_ELEMENT;
    for (let i = 0; i < rowByteLength; i++) {
      paddedBytes[dst + i] = sourceBytes[src + i];
    }
  }
  return padded;
}

export type DataColumnOptions<Options> = Options &
  Omit<BufferAccessor, 'type'> & {
    id?: string;
    vertexOffset?: number;
    fp64?: boolean;
    /** Vertex data type.
     * @default 'float32'
     */
    type?: LogicalDataType;
    /** Internal API, use `type` instead */
    logicalType?: LogicalDataType;
    isIndexed?: boolean;
    defaultValue?: number | Readonly<number[]>;
  };

export type DataColumnSettings<Options> = DataColumnOptions<Options> & {
  type: DataType;
  size: number;
  logicalType?: LogicalDataType;
  normalized: boolean;
  bytesPerElement: number;
  defaultValue: number[];
  defaultType: TypedArrayConstructor;
};

type DataColumnInternalState<Options, State> = State & {
  externalBuffer: Buffer | null;
  bufferAccessor: DataColumnSettings<Options>;
  allocatedValue: TypedArray | null;
  numInstances: number;
  bounds: [number[], number[]] | null;
  constant: boolean;
};

export default class DataColumn<Options, State> {
  device: Device;
  id: string;
  size: number;
  settings: DataColumnSettings<Options>;
  value: NumericArray | null;
  doublePrecision: boolean;

  protected _buffer: Buffer | null = null;
  /** Set while the GPU buffer holds a 4-component padded copy of a 3-component `value`. */
  private _paddedSource: PaddedSource | null = null;
  protected state: DataColumnInternalState<Options, State>;

  /* eslint-disable max-statements */
  constructor(device: Device, opts: DataColumnOptions<Options>, state: State) {
    this.device = device;
    this.id = opts.id || '';
    this.size = opts.size || 1;

    const logicalType = opts.logicalType || opts.type;
    const doublePrecision = logicalType === 'float64';

    let {defaultValue} = opts;
    defaultValue = Number.isFinite(defaultValue)
      ? [defaultValue]
      : defaultValue || new Array(this.size).fill(0);

    let bufferType: DataType;
    if (doublePrecision) {
      bufferType = 'float32';
    } else if (!logicalType && opts.isIndexed) {
      bufferType = 'uint32';
    } else {
      bufferType = logicalType || 'float32';
    }

    // This is the attribute type defined by the layer
    // If an external buffer is provided, this.type may be overwritten
    // But we always want to use defaultType for allocation
    let defaultType = typedArrayFromDataType(logicalType || bufferType);
    this.doublePrecision = doublePrecision;

    // `fp64: false` tells a double-precision attribute to allocate Float32Arrays
    // by default when using auto-packing. This is more efficient in use cases where
    // high precision is unnecessary, but the `64Low` attribute is still required
    // by the shader.
    if (doublePrecision && opts.fp64 === false) {
      defaultType = Float32Array;
    }

    this.value = null;
    this.settings = {
      ...opts,
      defaultType,
      defaultValue: defaultValue as number[],
      logicalType,
      type: bufferType,
      normalized: bufferType.includes('norm'),
      size: this.size,
      bytesPerElement: defaultType.BYTES_PER_ELEMENT
    };
    this.state = {
      ...state,
      externalBuffer: null,
      bufferAccessor: this.settings,
      allocatedValue: null,
      numInstances: 0,
      bounds: null,
      constant: false
    };
  }
  /* eslint-enable max-statements */

  get isConstant(): boolean {
    return this.state.constant;
  }

  get buffer(): Buffer {
    return this._buffer!;
  }

  get byteOffset(): number {
    const accessor = this.getAccessor();
    if (accessor.vertexOffset) {
      return accessor.vertexOffset * getStride(accessor);
    }
    return 0;
  }

  get numInstances(): number {
    return this.state.numInstances;
  }

  set numInstances(n: number) {
    this.state.numInstances = n;
  }

  /** @internal Whether this column's GPU buffer contains interleaved high and low components. */
  get isDoublePrecisionBuffer(): boolean {
    return this._shouldSplitDoublePrecisionValue(this.value);
  }

  /**
   * @internal Whether this column split `value` into high and low components for its own GPU
   * buffer, so `value` stays packed while the accessor stride describes the split buffer.
   * External buffers keep the layout and stride of the supplied `value`.
   */
  get isSplitDoublePrecisionValue(): boolean {
    return !this.state.externalBuffer && this._shouldSplitDoublePrecisionValue(this.value);
  }

  delete(): void {
    if (this._buffer) {
      this._buffer.delete();
      this._buffer = null;
    }
    this._paddedSource = null;
    typedArrayManager.release(this.state.allocatedValue);
    this.state.allocatedValue = null;
  }

  getBuffer(): Buffer | null {
    if (this.state.constant && this.device.type !== 'webgpu') {
      return null;
    }
    return this.state.externalBuffer || this._buffer;
  }

  getValue(
    attributeName: string = this.id,
    options: Partial<ShaderAttributeOptions> | null = null
  ): Record<string, Buffer | TypedArray | null> {
    const result: Record<string, Buffer | TypedArray | null> = {};
    if (this.state.constant) {
      const value = this.value as TypedArray;
      if (this.device.type === 'webgpu' && this._buffer) {
        result[attributeName] = this._buffer;
      } else if (options) {
        const shaderAttributeDef = resolveShaderAttribute(this.getAccessor(), options);
        const offset = shaderAttributeDef.offset / value.BYTES_PER_ELEMENT;
        const size = shaderAttributeDef.size || this.size;
        result[attributeName] = value.subarray(offset, offset + size);
      } else {
        result[attributeName] = value;
      }
    } else {
      result[attributeName] = this.getBuffer();
    }
    if (this.doublePrecision) {
      if (this.isDoublePrecisionBuffer) {
        // WebGPU cannot override the low part with a constant. Float32 sources are therefore
        // uploaded as interleaved high/zero-low rows and share this buffer with the low attribute.
        result[`${attributeName}64Low`] = result[attributeName];
      } else {
        // Disable fp64 low part
        result[`${attributeName}64Low`] = new Float32Array(this.size);
      }
    }
    return result;
  }

  protected _getBufferLayout(
    attributeName: string = this.id,
    options: Partial<ShaderAttributeOptions> | null = null
  ): BufferLayout {
    const accessor = this.getAccessor();
    const attributes: (BufferAttributeLayout | null)[] = [];
    const result: BufferLayout = {
      name: this.id,
      // WebGPU has no constant vertex attributes. A one-row buffer with zero stride provides
      // equivalent broadcast semantics without scaling allocation with the instance count.
      byteStride: this.device.type === 'webgpu' && this.state.constant ? 0 : getStride(accessor)
    };

    if (this.doublePrecision) {
      const doubleShaderAttributeDefs = resolveDoublePrecisionShaderAttributes(
        accessor,
        options || {}
      );
      attributes.push(
        getBufferAttributeLayout(
          attributeName,
          {...accessor, ...doubleShaderAttributeDefs.high},
          this.device.type
        ),
        getBufferAttributeLayout(
          `${attributeName}64Low`,
          {
            ...accessor,
            ...doubleShaderAttributeDefs.low
          },
          this.device.type
        )
      );
    } else if (options) {
      const shaderAttributeDef = resolveShaderAttribute(accessor, options);
      attributes.push(
        getBufferAttributeLayout(
          attributeName,
          {...accessor, ...shaderAttributeDef},
          this.device.type
        )
      );
    } else {
      attributes.push(getBufferAttributeLayout(attributeName, accessor, this.device.type));
    }
    result.attributes = attributes.filter(Boolean) as BufferAttributeLayout[];
    return result;
  }

  setAccessor(accessor: DataColumnSettings<Options>) {
    this.state.bufferAccessor = accessor;
  }

  getAccessor(): DataColumnSettings<Options> {
    return this.state.bufferAccessor;
  }

  // Returns [min: Array(size), max: Array(size)]
  /* eslint-disable max-depth */
  getBounds(): [number[], number[]] | null {
    if (this.state.bounds) {
      return this.state.bounds;
    }
    let result: [number[], number[]] | null = null;
    if (this.state.constant && this.value) {
      const min = Array.from(this.value);
      result = [min, min];
    } else {
      const {value, numInstances, size} = this;
      const len = numInstances * size;
      if (value && len && value.length >= len) {
        const min = new Array(size).fill(Infinity);
        const max = new Array(size).fill(-Infinity);
        for (let i = 0; i < len; ) {
          for (let j = 0; j < size; j++) {
            const v = value[i++];
            if (v < min[j]) min[j] = v;
            if (v > max[j]) max[j] = v;
          }
        }
        result = [min, max];
      }
    }
    this.state.bounds = result;
    return result;
  }

  // returns true if success
  // eslint-disable-next-line max-statements
  setData(
    data:
      | TypedArray
      | Buffer
      | ({
          constant?: boolean;
          value?: NumericArray;
          buffer?: Buffer;
          /** Set to `true` if supplying float values to a unorm attribute */
          normalized?: boolean;
          /** Number of vertices to skip from the start of the GPU buffer. */
          vertexOffset?: number;
        } & Partial<BufferAccessor>)
  ): boolean {
    const {state} = this;

    let opts: {
      constant?: boolean;
      value?: NumericArray;
      buffer?: Buffer;
      vertexOffset?: number;
    } & Partial<BufferAccessor>;
    if (ArrayBuffer.isView(data)) {
      opts = {value: data};
    } else if (data instanceof Buffer) {
      opts = {buffer: data};
    } else {
      opts = data;
    }

    const accessor: DataColumnSettings<Options> = {...this.settings, ...opts};

    if (ArrayBuffer.isView(opts.value)) {
      if (!opts.type) {
        // Deduce data type
        const is64Bit = this.doublePrecision && opts.value instanceof Float64Array;
        if (is64Bit) {
          accessor.type = 'float32';
        } else {
          const type = dataTypeFromTypedArray(opts.value);
          // (lint wants to remove the cast)
          // eslint-disable-next-line
          accessor.type = (accessor.normalized ? type.replace('int', 'norm') : type) as DataType;
        }
      }
      accessor.bytesPerElement = opts.value.BYTES_PER_ELEMENT;
      accessor.stride = getStride(accessor);
    }

    state.bounds = null; // clear cached bounds
    this._paddedSource = null;

    if (opts.constant) {
      // set constant
      let value = opts.value;
      value = this._normalizeValue(value, [], 0);
      if (this.settings.normalized) {
        value = this.normalizeConstant(value);
      }
      const hasChanged = !state.constant || !this._areValuesEqual(value, this.value);

      if (!hasChanged) {
        return false;
      }
      state.externalBuffer = null;
      state.constant = true;
      this.value = ArrayBuffer.isView(value) ? value : new Float32Array(value);
    } else if (opts.buffer) {
      const buffer = opts.buffer;
      state.externalBuffer = buffer;
      state.constant = false;
      this.value = opts.value || null;
    } else if (opts.value) {
      this._checkExternalBuffer(opts);

      const sourceValue = opts.value as TypedArray;
      let value = sourceValue;
      state.externalBuffer = null;
      state.constant = false;
      this.value = sourceValue;

      if (this._shouldSplitDoublePrecisionValue(value)) {
        value = toDoublePrecisionArray(value, accessor);
        if (sourceValue instanceof Float32Array) {
          accessor.stride = accessor.size * 2 * Float32Array.BYTES_PER_ELEMENT;
        }
      } else if (this._needsWebGPUPadding(accessor)) {
        // WebGPU has no 3-component 8/16-bit vertex formats and needs 4-byte-aligned writeBuffer.
        // this.value keeps the 3-component array while accessor reflects the padded GPU layout.
        const sourceBytesPerElement = typedArrayFromDataType(accessor.type).BYTES_PER_ELEMENT;
        const explicitStride = opts.stride !== undefined ? opts.stride : this.settings.stride;
        this._paddedSource = {
          type: accessor.type,
          offset: accessor.offset || 0,
          stride: explicitStride || 3 * sourceBytesPerElement,
          vertexOffset: accessor.vertexOffset || 0
        };
        value = padTo4Components(value, this._paddedSource);
        accessor.size = 4;
        accessor.offset = 0;
        accessor.bytesPerElement = value.BYTES_PER_ELEMENT;
        accessor.stride = 4 * value.BYTES_PER_ELEMENT;
      }

      let {buffer} = this;
      const stride = getStride(accessor);
      const byteOffset = (accessor.vertexOffset || 0) * stride;
      if (this.settings.isIndexed) {
        const ArrayType = this.settings.defaultType;
        if (value.constructor !== ArrayType) {
          // Cast the index buffer to expected type
          value = new ArrayType(value);
        }
      }

      // A small over allocation is used as safety margin
      // Shader attributes may try to access this buffer with bigger offsets
      const requiredBufferSize = value.byteLength + byteOffset + stride * 2;
      if (!buffer || buffer.byteLength < requiredBufferSize) {
        buffer = this._createBuffer(requiredBufferSize);
      }

      buffer.write(value, byteOffset);
    }

    this.setAccessor(accessor);

    return true;
  }

  updateSubBuffer(opts: {startOffset?: number; endOffset?: number} = {}): void {
    this.state.bounds = null; // clear cached bounds

    const value = this.value as TypedArray;
    const {startOffset = 0, endOffset} = opts;
    if (this._paddedSource) {
      this._updatePaddedSubBuffer(value, startOffset, endOffset);
      return;
    }
    const splitDoublePrecisionValue = this._shouldSplitDoublePrecisionValue(value);
    this.buffer.write(
      splitDoublePrecisionValue
        ? toDoublePrecisionArray(value, {
            size: this.size,
            startIndex: startOffset,
            endIndex: endOffset
          })
        : value.subarray(startOffset, endOffset),
      startOffset * (splitDoublePrecisionValue ? 8 : value.BYTES_PER_ELEMENT) + this.byteOffset
    );
  }

  allocate(numInstances: number, copy: boolean = false): boolean {
    const {state} = this;
    const oldValue = state.allocatedValue;

    // Allocate at least one element to ensure a valid buffer
    const value = typedArrayManager.allocate(oldValue, numInstances + 1, {
      size: this.size,
      type: this.settings.defaultType,
      copy
    });

    this.value = value;
    this._paddedSource = null;

    const splitDoublePrecisionValue = this._shouldSplitDoublePrecisionValue(value);
    const accessor =
      splitDoublePrecisionValue && value instanceof Float32Array
        ? {...this.settings, stride: this.size * 2 * Float32Array.BYTES_PER_ELEMENT}
        : this.settings;
    this.setAccessor(accessor);

    const {byteOffset} = this;
    let {buffer} = this;
    const bufferByteLength =
      value.byteLength * (splitDoublePrecisionValue && value instanceof Float32Array ? 2 : 1);

    if (!buffer || buffer.byteLength < bufferByteLength + byteOffset) {
      buffer = this._createBuffer(bufferByteLength + byteOffset);
      if (copy && oldValue) {
        // Upload the full existing attribute value to the GPU, so that updateBuffer
        // can choose to only update a partial range.
        // TODO - copy old buffer to new buffer on the GPU
        buffer.write(
          this._shouldSplitDoublePrecisionValue(oldValue)
            ? toDoublePrecisionArray(oldValue, this)
            : oldValue,
          byteOffset
        );
      }
    }

    state.allocatedValue = value;
    state.constant = false;
    state.externalBuffer = null;
    return true;
  }

  /** Whether a 3-component source layout requires 4-component padding on WebGPU. */
  protected _needsWebGPUPadding(
    accessor: {size?: number; type?: DataType} = this.settings
  ): boolean {
    return this.device.type === 'webgpu' && accessor.size === 3 && isWebGLOnlyX3Type(accessor.type);
  }

  /**
   * Marks the padded source as removed. The accessor keeps describing the padded rows, because
   * they stay in the GPU buffer and can still be drawn until new data is uploaded.
   * Returns true if there was one.
   */
  protected _markPaddedSourceRemoved(): boolean {
    if (!this._paddedSource) {
      return false;
    }
    this._paddedSource.removed = true;
    return true;
  }

  /** Restores the base accessor settings if the padded source was removed. Call before an upload. */
  protected _clearRemovedPaddedSource(): boolean {
    if (!this._paddedSource?.removed) {
      return false;
    }
    this._paddedSource = null;
    this.setAccessor(this.settings);
    return true;
  }

  /** Bytes that uploading all of `value` takes in the GPU buffer, including any row padding. */
  protected _getUploadByteLength(value: TypedArray): number {
    const paddedSource = this._paddedSource;
    return paddedSource
      ? getPaddedRowCount(value, paddedSource) * getStride(this.getAccessor())
      : value.byteLength;
  }

  /** Returns the original 3-component source layout while the GPU buffer is WebGPU-padded. */
  protected _getPaddedSourceOptions(): (PaddedSource & {size: 3}) | null {
    if (!this._paddedSource) {
      return null;
    }
    const {type, offset, stride, vertexOffset} = this._paddedSource;
    return {size: 3, type, offset, stride, vertexOffset};
  }

  /** Re-uploads a `[startRow, endRow)` range of padded 3-component rows into the GPU buffer. */
  protected _updatePaddedSubBufferRows(startRow: number, endRow?: number): void {
    this.state.bounds = null; // clear cached bounds
    const value = this.value as TypedArray;
    const paddedSource = this._paddedSource!;
    const rowCount = getPaddedRowCount(value, paddedSource);
    const clampedStart = Math.max(0, startRow);
    const clampedEnd = Math.min(rowCount, endRow ?? rowCount);
    if (clampedEnd > clampedStart) {
      this.buffer.write(
        padTo4Components(value, paddedSource, clampedStart, clampedEnd),
        clampedStart * getStride(this.getAccessor()) + this.byteOffset
      );
    }
  }

  // PRIVATE HELPER METHODS
  /** Re-uploads the padded rows that overlap a range of elements in the unpadded `value`. */
  private _updatePaddedSubBuffer(
    value: TypedArray,
    startOffset: number,
    endOffset: number = value.length
  ): void {
    const paddedSource = this._paddedSource!;
    const {type, offset, stride} = paddedSource;
    const startByte = startOffset * value.BYTES_PER_ELEMENT;
    const endByte = endOffset * value.BYTES_PER_ELEMENT;
    if (endByte <= startByte) {
      return;
    }
    const rowByteLength = 3 * typedArrayFromDataType(type).BYTES_PER_ELEMENT;
    const startRow = Math.floor((startByte - offset - rowByteLength) / stride) + 1;
    const endRow = Math.ceil((endByte - offset) / stride);
    this._updatePaddedSubBufferRows(startRow, endRow);
  }

  private _shouldSplitDoublePrecisionValue(
    value: NumericArray | null
  ): value is Float32Array | Float64Array {
    return Boolean(
      this.doublePrecision &&
        (value instanceof Float64Array ||
          (this.device.type === 'webgpu' && value instanceof Float32Array))
    );
  }

  protected _checkExternalBuffer(opts: {value?: NumericArray; normalized?: boolean}): void {
    const {value} = opts;
    if (!ArrayBuffer.isView(value)) {
      throw new Error(`Attribute ${this.id} value is not TypedArray`);
    }
    const ArrayType = this.settings.defaultType;

    let illegalArrayType = false;
    if (this.doublePrecision) {
      // not 32bit or 64bit
      illegalArrayType = value.BYTES_PER_ELEMENT < 4;
    }
    if (illegalArrayType) {
      throw new Error(`Attribute ${this.id} does not support ${value.constructor.name}`);
    }
    if (!(value instanceof ArrayType) && this.settings.normalized && !('normalized' in opts)) {
      log.warn(`Attribute ${this.id} is normalized`)();
    }
  }

  // https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/vertexAttribPointer
  normalizeConstant(value: NumericArray): NumericArray {
    /* eslint-disable complexity */
    switch (this.settings.type) {
      case 'snorm8':
        // normalize [-128, 127] to [-1, 1]
        return new Float32Array(value).map(x => ((x + 128) / 255) * 2 - 1);

      case 'snorm16':
        // normalize [-32768, 32767] to [-1, 1]
        return new Float32Array(value).map(x => ((x + 32768) / 65535) * 2 - 1);

      case 'unorm8':
        // normalize [0, 255] to [0, 1]
        return new Float32Array(value).map(x => x / 255);

      case 'unorm16':
        // normalize [0, 65535] to [0, 1]
        return new Float32Array(value).map(x => x / 65535);

      default:
        // No normalization for gl.FLOAT and gl.HALF_FLOAT
        return value;
    }
  }

  /* check user supplied values and apply fallback */
  protected _normalizeValue(value: any, out: NumericArray, start: number): NumericArray {
    const {defaultValue, size} = this.settings;

    if (Number.isFinite(value)) {
      out[start] = value;
      return out;
    }
    if (!value) {
      let i = size;
      while (--i >= 0) {
        out[start + i] = defaultValue[i];
      }
      return out;
    }

    // Important - switch cases are 5x more performant than a for loop!
    /* eslint-disable no-fallthrough, default-case */
    switch (size) {
      case 4:
        out[start + 3] = Number.isFinite(value[3]) ? value[3] : defaultValue[3];
      case 3:
        out[start + 2] = Number.isFinite(value[2]) ? value[2] : defaultValue[2];
      case 2:
        out[start + 1] = Number.isFinite(value[1]) ? value[1] : defaultValue[1];
      case 1:
        out[start + 0] = Number.isFinite(value[0]) ? value[0] : defaultValue[0];
        break;

      default:
        // In the rare case where the attribute size > 4, do it the slow way
        // This is used for e.g. transform matrices
        let i = size;
        while (--i >= 0) {
          out[start + i] = Number.isFinite(value[i]) ? value[i] : defaultValue[i];
        }
    }

    return out;
  }

  protected _areValuesEqual(value1: any, value2: any): boolean {
    if (!value1 || !value2) {
      return false;
    }
    const {size} = this;
    for (let i = 0; i < size; i++) {
      if (value1[i] !== value2[i]) {
        return false;
      }
    }
    return true;
  }

  protected _createBuffer(byteLength: number): Buffer {
    if (this._buffer) {
      this._buffer.destroy();
    }

    const {isIndexed, type} = this.settings;
    const usage =
      this.device.type === 'webgpu' && !isIndexed
        ? Buffer.VERTEX | Buffer.STORAGE | Buffer.COPY_DST | Buffer.COPY_SRC
        : (isIndexed ? Buffer.INDEX : Buffer.VERTEX) | Buffer.COPY_DST;
    this._buffer = this.device.createBuffer({
      ...this._buffer?.props,
      id: this.id,
      // Grouped WebGPU attribute interleave binds vertex attributes as storage buffers.
      usage,
      indexType: isIndexed ? (type as 'uint16' | 'uint32') : undefined,
      byteLength
    });

    return this._buffer;
  }
}
