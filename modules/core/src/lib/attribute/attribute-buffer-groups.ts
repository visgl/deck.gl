// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import Attribute from './attribute';
import {getStride} from './gl-utils';

import {Buffer} from '@luma.gl/core';
import {
  backendRegistry,
  cleanEvaluateSync,
  GPUDataEvaluator,
  interleave as interleaveTables
} from '@luma.gl/graph/gpgpu';
import {interleave as webgpuInterleave} from '@luma.gl/graph/gpgpu/webgpu';
import type {BufferAttributeLayout, BufferLayout, Device} from '@luma.gl/core';
import type {TypedArray} from '../../types/types';

/**
 * Largest group that is packed on the CPU, in bytes. The interleave kernel contains the row count
 * and the constant values, so nearly every group compiles its own compute pipeline. That costs more
 * than copying this many bytes.
 */
const MAX_CPU_PACKED_BYTE_LENGTH = 1024 * 1024;

type ModelInfo = {
  isInstanced?: boolean;
};

type PackedGroup = {
  id: string;
  attributes: Attribute[];
  layout: BufferLayout;
  byteStride: number;
  byteOffsets: Record<string, number>;
  rowCount: number;
};

type PackedGroupState = {
  /** Owns the packed buffer: the buffer itself, or the evaluator that packed it on the GPU. */
  packed: Buffer | GPUDataEvaluator;
  layoutKey: string;
};

/** Internal bindings produced for explicitly grouped WebGPU attributes. */
export type AttributeBufferGroupBindings = {
  /** Layouts for the current model, including ungrouped fallback attributes. */
  bufferLayouts: BufferLayout[];
  /** Shared vertex buffers keyed by group id. */
  buffers: Record<string, Buffer>;
  /** Source attribute ids consumed by shared buffers. */
  groupedAttributeIds: Set<string>;
};

/**
 * Packs explicitly grouped CPU-backed attributes into additional WebGPU vertex buffers.
 *
 * This intentionally does not replace Attribute-owned buffers. Keeping the legacy upload path
 * intact makes unsupported states safe to fall back to and keeps this 9.4 compatibility path
 * isolated from existing WebGL behavior.
 */
export default class AttributeBufferGroups {
  private device: Device;
  private id: string;
  private isTransitionAttribute: (attributeName: string) => boolean;
  private packedBuffers: Record<string, PackedGroupState> = {};

  constructor(
    device: Device,
    {
      id,
      isTransitionAttribute
    }: {
      id: string;
      isTransitionAttribute: (attributeName: string) => boolean;
    }
  ) {
    this.device = device;
    this.id = id;
    this.isTransitionAttribute = isTransitionAttribute;

    if (this.device.type === 'webgpu') {
      backendRegistry.add('webgpu', {
        interleave: webgpuInterleave
      });
    }
  }

  /** Returns whether any attributes explicitly request WebGPU grouping. */
  hasGroups(attributes: Record<string, Attribute>): boolean {
    return (
      this.device.type === 'webgpu' &&
      Object.values(attributes).some(attribute => Boolean(attribute.settings.bufferGroup))
    );
  }

  /** Deletes shared buffers created by this helper. */
  finalize(): void {
    for (const state of Object.values(this.packedBuffers)) {
      state.packed.destroy();
    }
    this.packedBuffers = {};
  }

  /**
   * Returns constructor-time layouts. Values may not exist yet, so runtime-only fallbacks are
   * resolved by {@link getBindings} before the first draw.
   */
  getBufferLayouts(attributes: Record<string, Attribute>, modelInfo?: ModelInfo): BufferLayout[] {
    const groups = this._getPackedGroups(attributes, modelInfo, {
      requireValues: false,
      excludeAttributes: {}
    });
    return this._getBufferLayouts(attributes, groups, modelInfo);
  }

  /** Returns runtime layouts and shared buffers for a grouped WebGPU model update. */
  getBindings(
    attributes: Record<string, Attribute>,
    changedAttributes: Record<string, Attribute>,
    modelInfo: ModelInfo | undefined,
    excludeAttributes: Record<string, boolean>
  ): AttributeBufferGroupBindings {
    const groups = this._getPackedGroups(attributes, modelInfo, {
      requireValues: true,
      excludeAttributes
    });
    const buffers: Record<string, Buffer> = {};
    const groupedAttributeIds = new Set<string>();

    for (const group of groups.values()) {
      const needsUpload =
        !this.packedBuffers[group.id] ||
        group.attributes.some(attribute => Boolean(changedAttributes[attribute.id]));
      buffers[group.id] = this._getPackedBuffer(group, needsUpload);
      for (const attribute of group.attributes) {
        groupedAttributeIds.add(attribute.id);
      }
    }

    return {
      bufferLayouts: this._getBufferLayouts(attributes, groups, modelInfo).filter(
        layout => !excludeAttributes[layout.name] && !attributes[layout.name]?.settings.isIndexed
      ),
      buffers,
      groupedAttributeIds
    };
  }

  private _getPackedGroups(
    attributes: Record<string, Attribute>,
    modelInfo: ModelInfo | undefined,
    {
      requireValues,
      excludeAttributes
    }: {
      requireValues: boolean;
      excludeAttributes: Record<string, boolean>;
    }
  ): Map<string, PackedGroup> {
    const groupedAttributes = new Map<string, Attribute[]>();

    for (const attribute of Object.values(attributes)) {
      const groupId = attribute.settings.bufferGroup;
      if (!groupId) {
        continue;
      }
      const group = groupedAttributes.get(groupId) || [];
      group.push(attribute);
      groupedAttributes.set(groupId, group);
    }

    const packedGroups = new Map<string, PackedGroup>();
    for (const [groupId, groupAttributes] of groupedAttributes) {
      const group = this._getPackedGroup(
        groupId,
        groupAttributes,
        modelInfo,
        requireValues,
        excludeAttributes
      );
      if (group) {
        packedGroups.set(groupId, group);
      }
    }
    return packedGroups;
  }

  // eslint-disable-next-line complexity
  private _getPackedGroup(
    id: string,
    attributes: Attribute[],
    modelInfo: ModelInfo | undefined,
    requireValues: boolean,
    excludeAttributes: Record<string, boolean>
  ): PackedGroup | null {
    if (attributes.length < 2) {
      return null;
    }

    const layouts = attributes.map(attribute => attribute.getBufferLayout(modelInfo));
    const stepMode = layouts[0].stepMode;
    const rowCount = Math.max(1, attributes[0].numInstances);
    const allConstant = requireValues && attributes.every(attribute => attribute.isConstant);

    for (let index = 0; index < attributes.length; index++) {
      const attribute = attributes[index];
      const accessor = attribute.getAccessor();
      // Binary attributes may override the declared size and type. Eligibility must follow the
      // resolved accessor because that is the row shape published in the buffer layout.
      const naturalStride = accessor.size * accessor.bytesPerElement;

      if (
        excludeAttributes[attribute.id] ||
        attribute.settings.isIndexed ||
        attribute.settings.noAlloc ||
        attribute.doublePrecision ||
        this.isTransitionAttribute(attribute.id) ||
        layouts[index].stepMode !== stepMode ||
        attribute.numInstances !== attributes[0].numInstances ||
        (accessor.offset || 0) !== 0 ||
        (accessor.vertexOffset || 0) !== 0 ||
        getStride(accessor) !== naturalStride ||
        (requireValues &&
          (attribute.isConstant
            ? !attribute.getConstantValue() ||
              attribute.getConstantValue()!.byteLength < naturalStride
            : // An external buffer can have other data than `value`, and no storage usage.
              attribute.getBuffer() !== attribute.buffer ||
              !ArrayBuffer.isView(attribute.value) ||
              attribute.value.byteLength < rowCount * naturalStride))
      ) {
        return null;
      }
    }

    const byteOffsets: Record<string, number> = {};
    const layoutAttributes: BufferAttributeLayout[] = [];
    let byteStride = 0;

    for (let index = 0; index < attributes.length; index++) {
      const attribute = attributes[index];
      byteStride = alignTo4(byteStride);
      byteOffsets[attribute.id] = byteStride;
      for (const layoutAttribute of layouts[index].attributes || []) {
        layoutAttributes.push({
          ...layoutAttribute,
          byteOffset: byteStride + (layoutAttribute.byteOffset || 0)
        });
      }
      byteStride += getStride(attribute.getAccessor());
    }

    byteStride = alignTo4(byteStride);
    return {
      id,
      attributes,
      byteStride,
      byteOffsets,
      rowCount,
      layout: {
        name: id,
        // Interleave emits one row when every input is constant. A zero stride broadcasts that
        // row without allocating one copy per vertex or instance.
        byteStride: allConstant ? 0 : byteStride,
        stepMode,
        attributes: layoutAttributes
      }
    };
  }

  private _getBufferLayouts(
    attributes: Record<string, Attribute>,
    groups: Map<string, PackedGroup>,
    modelInfo?: ModelInfo
  ): BufferLayout[] {
    const layouts: BufferLayout[] = [];
    const emittedGroups = new Set<string>();
    const groupedAttributeIds = new Set<string>();

    for (const group of groups.values()) {
      for (const attribute of group.attributes) {
        groupedAttributeIds.add(attribute.id);
      }
    }

    for (const attribute of Object.values(attributes)) {
      const groupId = attribute.settings.bufferGroup;
      const group = groupId && groups.get(groupId);
      if (group && groupedAttributeIds.has(attribute.id)) {
        if (!emittedGroups.has(group.id)) {
          layouts.push(group.layout);
          emittedGroups.add(group.id);
        }
      } else {
        layouts.push(attribute.getBufferLayout(modelInfo));
      }
    }

    return layouts;
  }

  private _getPackedBuffer(group: PackedGroup, upload: boolean): Buffer {
    // Step mode is pipeline metadata; it does not change the packed buffer contents. A layer may
    // share one group across instanced and non-instanced models, as SolidPolygonLayer does for
    // its side and top models.
    const layoutKey = JSON.stringify({
      byteStride: group.layout.byteStride,
      attributes: group.layout.attributes
    });
    const state: PackedGroupState | undefined = this.packedBuffers[group.id];

    if (!state || state.layoutKey !== layoutKey) {
      upload = true;
    }

    if (upload) {
      const data = this._packGroupOnCPU(group);
      if (
        data &&
        state?.packed instanceof Buffer &&
        state.layoutKey === layoutKey &&
        state.packed.byteLength >= data.byteLength
      ) {
        // Other models of the layer may already bind this buffer.
        state.packed.write(data);
        return state.packed;
      }

      if (state) {
        state.packed.destroy();
        delete this.packedBuffers[group.id];
      }
      const packed = data
        ? this.device.createBuffer({
            id: `${this.id}-${group.id}`,
            usage: Buffer.VERTEX | Buffer.COPY_DST | Buffer.COPY_SRC,
            data
          })
        : this._packGroupOnGPU(group);
      this.packedBuffers[group.id] = {packed, layoutKey};
      return getPackedBuffer(packed);
    }

    if (!state) {
      throw new Error(`Attribute buffer group ${group.id} has no packed buffer`);
    }
    return getPackedBuffer(state.packed);
  }

  /** Copies the rows of a small group into one array. Returns null for a large group. */
  private _packGroupOnCPU(group: PackedGroup): Uint32Array | null {
    // An all-constant group is a single row, see _getPackedGroup.
    const rowCount = group.layout.byteStride === 0 ? 1 : group.rowCount;
    if (rowCount * group.byteStride > MAX_CPU_PACKED_BYTE_LENGTH) {
      return null;
    }

    const targetStride = group.byteStride / 4;
    const target = new Uint32Array(rowCount * targetStride);
    for (const attribute of group.attributes) {
      const rowByteLength = getStride(attribute.getAccessor());
      assertU32Aligned(`${group.id}.${attribute.id} rowByteLength`, rowByteLength);

      // _getPackedGroup only accepts groups whose rows are all in CPU memory.
      const {isConstant} = attribute;
      const value = (isConstant ? attribute.getConstantValue() : attribute.value) as TypedArray;
      const size = rowByteLength / 4;
      const source = getUint32View(value, isConstant ? size : rowCount * size);
      const sourceStride = isConstant ? 0 : size;
      const targetOffset = group.byteOffsets[attribute.id] / 4;

      for (let element = 0; element < size; element++) {
        let sourceIndex = element;
        let targetIndex = targetOffset + element;
        for (let row = 0; row < rowCount; row++) {
          target[targetIndex] = source[sourceIndex];
          sourceIndex += sourceStride;
          targetIndex += targetStride;
        }
      }
    }
    return target;
  }

  private _packGroupOnGPU(group: PackedGroup): GPUDataEvaluator {
    const evaluators = group.attributes.map(attribute =>
      this._getInterleaveInput(group, attribute)
    );
    const packed = interleaveTables(...evaluators);
    cleanEvaluateSync(this.device, packed);
    return packed;
  }

  private _getInterleaveInput(group: PackedGroup, attribute: Attribute): GPUDataEvaluator {
    const rowByteLength = getStride(attribute.getAccessor());
    const groupByteOffset = group.byteOffsets[attribute.id];

    assertU32Aligned(`${group.id}.${attribute.id} rowByteLength`, rowByteLength);
    assertU32Aligned(`${group.id}.${attribute.id} groupByteOffset`, groupByteOffset);

    // Pack complete physical rows; shader views may only expose parts of a row.
    if (attribute.isConstant) {
      const constantValue = attribute.getConstantValue();
      if (!constantValue) {
        throw new Error(`Attribute group ${group.id} is missing constant value ${attribute.id}`);
      }
      assertU32Aligned(`${group.id}.${attribute.id} constant byteOffset`, constantValue.byteOffset);

      // The packed output is a byte-for-byte vertex buffer. Reinterpret the source row as u32
      // so normalized integers retain their original bits when embedded as WGSL literals.
      return new GPUDataEvaluator({
        id: attribute.id,
        type: 'uint32',
        size: rowByteLength / 4,
        isConstant: true,
        value: new Uint32Array(
          constantValue.buffer,
          constantValue.byteOffset,
          rowByteLength / Uint32Array.BYTES_PER_ELEMENT
        )
      });
    }

    const buffer = attribute.getBuffer();
    const byteOffset = attribute.byteOffset;
    const stride = attribute.getAccessor().stride || rowByteLength;

    assertU32Aligned(`${group.id}.${attribute.id} byteOffset`, byteOffset);
    assertU32Aligned(`${group.id}.${attribute.id} stride`, stride);

    if (!buffer) {
      throw new Error(
        `Attribute group ${group.id} cannot interleave missing buffer ${attribute.id}`
      );
    }

    return new GPUDataEvaluator({
      id: attribute.id,
      type: 'uint32',
      size: rowByteLength / 4,
      offset: byteOffset,
      stride,
      length: group.rowCount,
      buffer
    });
  }
}

/** Returns the buffer of a group that was packed on the CPU or by the GPU evaluator. */
function getPackedBuffer(packed: Buffer | GPUDataEvaluator): Buffer {
  return packed instanceof Buffer ? packed : packed.buffer;
}

/** Reinterprets the first `length` words of a typed array, and copies them only if unaligned. */
function getUint32View(value: TypedArray, length: number): Uint32Array {
  return value.byteOffset % 4 === 0
    ? new Uint32Array(value.buffer, value.byteOffset, length)
    : new Uint32Array(value.buffer.slice(value.byteOffset, value.byteOffset + length * 4));
}

function alignTo4(value: number): number {
  return Math.ceil(value / 4) * 4;
}

function assertU32Aligned(label: string, value: number): void {
  if (value % 4 !== 0) {
    throw new Error(`Attribute buffer groups require 32-bit alignment: ${label}=${value}`);
  }
}
