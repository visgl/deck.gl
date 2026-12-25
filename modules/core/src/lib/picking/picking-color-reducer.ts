// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Buffer, type Device, type Texture} from '@luma.gl/core';
import {Computation} from '@luma.gl/engine';
import type {Rect} from '../../passes/layers-pass';

/** Minimum area where dispatch paid off in large marker and polygon picks. */
const MIN_PIXELS = 1024 * 1024;
/** Edge length of a square workgroup. */
const WORKGROUP_SIZE = 16;
/** Bound the readback even when a single color has many fragments. */
const MAX_CANDIDATES = 4096;
/** Width, height, row stride, candidate count and dispatch marker. */
const HEADER_WORDS = 5;
/** Header followed by (pixel offset, RGBA) pairs. */
const RESULT_BYTES = (HEADER_WORDS + 2 * MAX_CANDIDATES) * 4;

/** Keep at least the first occurrence of each visible color. */
const source = /* wgsl */ `
struct Result {
  width: u32,
  height: u32,
  stride: u32,
  count: atomic<u32>,
  dispatched: u32,
  records: array<u32>
}
@group(0) @binding(0) var<storage, read> pixels: array<u32>;
@group(0) @binding(1) var<storage, read_write> result: Result;

@compute @workgroup_size(${WORKGROUP_SIZE}, ${WORKGROUP_SIZE})
fn main(@builtin(global_invocation_id) pixel: vec3u) {
  if (pixel.x >= result.width || pixel.y >= result.height) { return; }
  if (pixel.x == 0u && pixel.y == 0u) { result.dispatched = 1u; }

  // The texture copy starts at the top. Picking scans from the bottom left.
  let offset = (result.height - 1u - pixel.y) * result.stride + pixel.x;
  let color = pixels[offset];
  if ((color >> 24u) == 0u) { return; }

  // Neither preceding neighbor can match the first occurrence of a color.
  if (pixel.x > 0u && pixels[offset - 1u] == color) { return; }
  if (pixel.y > 0u && pixels[offset + result.stride] == color) { return; }
  if (atomicLoad(&result.count) > ${MAX_CANDIDATES}u) { return; }
  let slot = atomicAdd(&result.count, 1u);
  if (slot < ${MAX_CANDIDATES}u) {
    result.records[2u * slot] = pixel.y * result.width + pixel.x;
    result.records[2u * slot + 1u] = color;
  }
}
`;

/** Restore scan order before the normal color decoder removes duplicates. */
function readCandidates(mapped: ArrayBuffer): Uint8Array | null {
  const words = new Uint32Array(mapped);
  // A missing dispatch marker distinguishes a failed dispatch from an empty pick.
  const count = words[3];
  if (!words[4] || count > MAX_CANDIDATES) {
    return null;
  }
  const offsets = Array.from({length: count}, (_, index) => HEADER_WORDS + index * 2);
  offsets.sort((left, right) => words[left] - words[right]);
  return new Uint8Array(Uint32Array.from(offsets, offset => words[offset + 1]).buffer);
}

/** Scan a mapped WebGPU copy in place, skipping row padding and repeated colors. */
function scanColors(
  mapped: ArrayBuffer,
  width: number,
  height: number,
  stride: number
): Uint8Array {
  const words = new Uint32Array(mapped);
  const colors = new Set<number>();
  for (let row = height - 1; row >= 0; row--) {
    let previous = 0;
    for (let column = 0; column < width; column++) {
      const color = words[row * stride + column];
      if (color >>> 24 && color !== previous) {
        colors.add(color);
      }
      previous = color;
    }
  }
  return new Uint8Array(Uint32Array.from(colors).buffer);
}

/** Reduces large WebGPU region snapshots to ordered RGBA candidates. */
export default class PickingColorReducer {
  /** Check the padded copy size and dispatch against the device limits. */
  static isSupported(device: Device, width: number, height: number, byteLength: number): boolean {
    const {limits} = device;
    return (
      width * height >= MIN_PIXELS &&
      !device.isLost &&
      byteLength <= Math.min(limits.maxBufferSize, limits.maxStorageBufferBindingSize) &&
      limits.maxStorageBuffersPerShaderStage >= 2 &&
      limits.maxComputeWorkgroupSizeX >= WORKGROUP_SIZE &&
      limits.maxComputeWorkgroupSizeY >= WORKGROUP_SIZE &&
      limits.maxComputeInvocationsPerWorkgroup >= WORKGROUP_SIZE ** 2 &&
      Math.ceil(Math.max(width, height) / WORKGROUP_SIZE) <= limits.maxComputeWorkgroupsPerDimension
    );
  }

  /** Shared only between picks on this device. */
  private computation?: Promise<Computation | null>;

  /** Create a reader without compiling a pipeline until the first large pick. */
  constructor(private readonly device: Device) {}

  /** Release the pipeline after pending compilation and queued dispatches. */
  destroy(): void {
    void this.computation?.then(computation => computation?.destroy());
  }

  /** Read an RGBA8 rectangle in bottom-left scan order, omitting redundant pixels. */
  async readColors(texture: Texture, rectangle: Rect): Promise<Uint8Array> {
    const {width, height, y} = rectangle;
    const {byteLength, bytesPerRow} = texture.computeMemoryLayout(rectangle);
    // Both paths need a complete snapshot before another pick can draw.
    if (byteLength > this.device.limits.maxBufferSize) {
      throw new RangeError('Picking region exceeds maxBufferSize');
    }
    const useCompute = PickingColorReducer.isSupported(this.device, width, height, byteLength);
    const pixels = this.device.createBuffer({
      byteLength,
      usage: Buffer.COPY_DST | (useCompute ? Buffer.STORAGE | Buffer.COPY_SRC : Buffer.MAP_READ)
    });
    try {
      // Take a private snapshot before the first await. A concurrent pick can
      // immediately reuse the framebuffer, even if this reduction overflows.
      texture.readBuffer({...rectangle, y: texture.height - y - height}, pixels);
      const stride = bytesPerRow / 4;
      if (useCompute) {
        const colors = await this.reduce(pixels, width, height, stride);
        if (colors) {
          return colors;
        }
      }

      // luma stages the storage buffer on overflow.
      return await pixels.mapAndReadAsync(mapped => scanColors(mapped, width, height, stride));
    } finally {
      pixels.destroy();
    }
  }

  /** Return null to scan the same snapshot on overflow or compute failure. */
  private async reduce(
    pixels: Buffer,
    width: number,
    height: number,
    stride: number
  ): Promise<Uint8Array | null> {
    this.computation ??= Computation.createAsync(this.device, {id: 'picking-colors', source}).catch(
      () => null
    );
    const computation = await this.computation;
    if (!computation) {
      return null;
    }

    let result: Buffer | undefined;
    try {
      result = this.device.createBuffer({
        data: new Uint32Array([width, height, stride, 0, 0]),
        byteLength: RESULT_BYTES,
        usage: Buffer.STORAGE | Buffer.COPY_SRC
      });
      // Each request owns both buffers. Bind and submit without yielding.
      computation.setBindings({pixels, result});
      const encoder = this.device.createCommandEncoder();
      try {
        const pass = encoder.beginComputePass();
        try {
          computation.dispatch(
            pass,
            Math.ceil(width / WORKGROUP_SIZE),
            Math.ceil(height / WORKGROUP_SIZE)
          );
        } finally {
          pass.end();
        }
        this.device.submit(encoder.finish());
      } finally {
        encoder.destroy();
      }
      return await result.mapAndReadAsync(readCandidates);
    } catch (error) {
      if (this.device.isLost) {
        throw error;
      }
      return null;
    } finally {
      result?.destroy();
    }
  }
}
