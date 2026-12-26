// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe, expect, test, vi} from 'vitest';
import {NullDevice} from '@luma.gl/core/test-utils';
import Attribute from '@deck.gl/core/lib/attribute/attribute';

/** Creates a mock WebGPU device that rejects writes whose byte length is not divisible by four. */
function createMockWebGPUDevice() {
  const device = new NullDevice({});
  Object.defineProperty(device, 'type', {value: 'webgpu', configurable: true});

  const originalCreateBuffer = device.createBuffer.bind(device);
  vi.spyOn(device, 'createBuffer').mockImplementation(props => {
    const buffer = originalCreateBuffer(props);
    const originalWrite = buffer.write.bind(buffer);
    vi.spyOn(buffer, 'write').mockImplementation((data, byteOffset = 0) => {
      if (data.byteLength % 4 !== 0) {
        throw new Error(
          `Failed to execute 'writeBuffer' on 'GPUQueue': ` +
            `Number of bytes to write must be a multiple of 4 (got ${data.byteLength})`
        );
      }
      return originalWrite(data, byteOffset);
    });
    return buffer;
  });

  return device;
}

describe('Attribute WebGPU Uint8Array size: 3 padding', () => {
  test('setBinaryValue pads 7-point Uint8Array size: 3 RGB colors to unorm8x4 on WebGPU', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      accessor: 'getColor',
      semanticType: 'color'
    });

    const colors = new Uint8Array([
      255, 60, 0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180
    ]);

    try {
      expect(attribute.setBinaryValue({value: colors, size: 3})).toBe(true);
      const layout = attribute.getBufferLayout({isInstanced: true});
      expect(layout.byteStride).toBe(4);
      expect(layout.attributes?.[0].format).toBe('unorm8x4');

      attribute.numInstances = 7;
      const vector = attribute.getGPUVector().instanceColors;
      expect(vector.format).toBe('unorm8x4');

      const writeSpy = vi.mocked(attribute.getBuffer()!.write);
      expect(writeSpy).toHaveBeenCalledTimes(1);
      const written = writeSpy.mock.calls[0][0] as Uint8Array;
      expect(written.byteLength).toBe(28);
      expect(Array.from(written.slice(0, 8))).toEqual([255, 60, 0, 255, 10, 20, 30, 255]);
      expect(Array.from(written.slice(24, 28))).toEqual([160, 170, 180, 255]);
      expect(attribute.value).toBe(colors);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('setBinaryValue pads 8-point Uint8Array size: 3 RGB colors to unorm8x4 on WebGPU', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      accessor: 'getColor',
      semanticType: 'color'
    });

    const colors = new Uint8Array(8 * 3);
    for (let i = 0; i < 8; i++) {
      colors.set([i, i + 10, i + 20], i * 3);
    }

    try {
      expect(attribute.setBinaryValue({value: colors, size: 3})).toBe(true);
      const layout = attribute.getBufferLayout({isInstanced: true});
      expect(layout.byteStride).toBe(4);
      expect(layout.attributes?.[0].format).toBe('unorm8x4');

      attribute.numInstances = 8;
      expect(attribute.getGPUVector().instanceColors.format).toBe('unorm8x4');
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('setExternalBuffer pads loaders.gl COLOR_0 size: 3 Uint8Array on WebGPU', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      accessor: 'getColor',
      semanticType: 'color'
    });

    const colors = new Uint8Array([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21
    ]);

    try {
      expect(attribute.setExternalBuffer({size: 3, type: 'unorm8', value: colors})).toBe(true);
      const layout = attribute.getBufferLayout({isInstanced: true});
      expect(layout.byteStride).toBe(4);
      expect(layout.attributes?.[0].format).toBe('unorm8x4');

      const writeSpy = vi.mocked(attribute.getBuffer()!.write);
      const written = writeSpy.mock.calls[0][0] as Uint8Array;
      expect(written.byteLength).toBe(28);
      expect(Array.from(written.slice(0, 4))).toEqual([1, 2, 3, 255]);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('setBinaryValue pads strided and offset Uint8Array size: 3 on WebGPU', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      accessor: 'getColor',
      semanticType: 'color'
    });

    const interleaved = new Uint8Array([99, 11, 22, 33, 88, 77, 99, 44, 55, 66, 88, 77]);

    try {
      expect(attribute.setBinaryValue({value: interleaved, size: 3, stride: 6, offset: 1})).toBe(
        true
      );
      const layout = attribute.getBufferLayout({isInstanced: true});
      expect(layout.byteStride).toBe(4);
      expect(layout.attributes?.[0].byteOffset).toBe(0);
      expect(layout.attributes?.[0].format).toBe('unorm8x4');

      const writeSpy = vi.mocked(attribute.getBuffer()!.write);
      const written = writeSpy.mock.calls[0][0] as Uint8Array;
      expect(Array.from(written)).toEqual([11, 22, 33, 255, 44, 55, 66, 255]);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('setBinaryValue pads with vertexOffset using padded stride on WebGPU', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      accessor: 'getColor',
      semanticType: 'color'
    });

    const colors = new Uint8Array([1, 2, 3, 4, 5, 6]);

    try {
      expect(attribute.setBinaryValue({value: colors, size: 3, vertexOffset: 2})).toBe(true);
      const writeSpy = vi.mocked(attribute.getBuffer()!.write);
      expect(writeSpy).toHaveBeenCalledTimes(1);
      const [written, byteOffset] = writeSpy.mock.calls[0];
      expect(byteOffset).toBe(8);
      expect(Array.from(written as Uint8Array)).toEqual([1, 2, 3, 255, 4, 5, 6, 255]);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('setBinaryValue pads 16-bit Uint16Array size: 3 unorm16 to unorm16x4 on WebGPU', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {
      id: 'instanceNormals',
      size: 4,
      type: 'unorm16',
      accessor: 'getNormal'
    });

    const normals = new Uint16Array([100, 200, 300, 400, 500, 600]);

    try {
      expect(attribute.setBinaryValue({value: normals, size: 3, type: 'unorm16'})).toBe(true);
      const layout = attribute.getBufferLayout({isInstanced: true});
      expect(layout.byteStride).toBe(8);
      expect(layout.attributes?.[0].format).toBe('unorm16x4');

      const writeSpy = vi.mocked(attribute.getBuffer()!.write);
      const written = writeSpy.mock.calls[0][0] as Uint16Array;
      expect(written.byteLength).toBe(16);
      expect(Array.from(written)).toEqual([100, 200, 300, 65535, 400, 500, 600, 65535]);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('setBinaryValue pads unorm16 rows held in a Uint8Array by the declared type', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {
      id: 'instanceNormals',
      size: 4,
      type: 'unorm16',
      accessor: 'getNormal'
    });
    const bytes = new Uint8Array(new Uint16Array([100, 200, 300, 400, 500, 600]).buffer);

    try {
      attribute.setBinaryValue({value: bytes, size: 3, type: 'unorm16', stride: 6});
      const layout = attribute.getBufferLayout({isInstanced: true});
      expect(layout.byteStride).toBe(8);
      expect(layout.attributes?.[0].format).toBe('unorm16x4');

      const written = vi.mocked(attribute.getBuffer()!.write).mock.calls[0][0] as Uint16Array;
      expect(written.byteLength).toBe(16);
      expect(Array.from(new Uint16Array(written.buffer))).toEqual([
        100, 200, 300, 65535, 400, 500, 600, 65535
      ]);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('partial updates keep noAlloc size: 3 rows aligned with the padded buffer', () => {
    const device = createMockWebGPUDevice();
    /** Creates `count` packed RGB rows with ascending values. */
    const makeColors = (count: number, start: number) =>
      new Uint8Array(count * 3).map((_, i) => start + i);
    let colors = makeColors(6, 0);
    const attribute = new Attribute(device, {
      id: 'colors',
      size: 3,
      type: 'unorm8',
      noAlloc: true,
      update: attr => {
        attr.value = colors;
      }
    });
    /** Runs a pending attribute update for `numInstances` rows. */
    const update = (numInstances: number) =>
      attribute.updateBuffer({numInstances, data: [], props: {}, context: null});

    try {
      attribute.setNeedsUpdate();
      update(6);
      const buffer = attribute.getBuffer()!;
      const writeSpy = vi.mocked(buffer.write);
      expect((writeSpy.mock.calls[0][0] as Uint8Array).byteLength).toBe(24);

      colors = makeColors(6, 100);
      attribute.setNeedsUpdate('colors', {startRow: 2, endRow: 4});
      update(6);
      expect(attribute.getBuffer()).toBe(buffer);
      expect(writeSpy).toHaveBeenCalledTimes(2);
      const [written, byteOffset] = writeSpy.mock.calls[1];
      expect(Array.from(written as Uint8Array)).toEqual([106, 107, 108, 255, 109, 110, 111, 255]);
      expect(byteOffset).toBe(8);

      // 10 packed rows (30 bytes) fit in the 32-byte buffer, but 10 padded rows (40 bytes) do not.
      colors = makeColors(10, 0);
      attribute.setNeedsUpdate();
      update(10);
      expect(attribute.getBuffer()!.byteLength).toBeGreaterThanOrEqual(40);
      expect(attribute.getBufferLayout().attributes?.[0].format).toBe('unorm8x4');
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('updateSubBuffer converts strided and offset source ranges to padded rows', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {id: 'colors', size: 3, type: 'unorm8', noAlloc: true});
    const interleaved = new Uint8Array([99, 1, 2, 3, 88, 99, 4, 5, 6, 88, 99, 7, 8, 9, 88]);

    try {
      attribute.setData({value: interleaved, stride: 5, offset: 1, vertexOffset: 1});
      interleaved.set([40, 50, 60], 6);
      attribute.updateSubBuffer({startOffset: 6, endOffset: 9});

      const writeSpy = vi.mocked(attribute.getBuffer()!.write);
      const [written, byteOffset] = writeSpy.mock.calls[1];
      expect(Array.from(written as Uint8Array)).toEqual([40, 50, 60, 255]);
      // Row 1, after the one-row vertexOffset
      expect(byteOffset).toBe(8);

      // Empty or inter-row gap ranges should not trigger a write.
      attribute.updateSubBuffer({startOffset: 7, endOffset: 7});
      attribute.updateSubBuffer({startOffset: 4, endOffset: 6});
      expect(writeSpy).toHaveBeenCalledTimes(2);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('updateBuffer reallocation preserves padded binary layout (size, stride, offset, vertexOffset)', () => {
    const device = createMockWebGPUDevice();
    let interleaved = new Uint8Array([99, 1, 2, 3, 88, 99, 4, 5, 6, 88, 99, 7, 8, 9, 88]);
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      noAlloc: true,
      update: attr => {
        attr.value = interleaved;
      }
    });

    try {
      attribute.setData({
        value: interleaved,
        size: 3,
        type: 'unorm8',
        stride: 5,
        offset: 1,
        vertexOffset: 2
      });
      const initialBuffer = attribute.getBuffer()!;

      // Grow past initial buffer capacity (3*4 + 2*4 + 2*4 = 28 bytes); 6 padded rows + 8 offset = 32 bytes.
      interleaved = new Uint8Array(6 * 5);
      for (let i = 0; i < 6; i++) {
        interleaved.set([99, i * 10 + 1, i * 10 + 2, i * 10 + 3, 88], i * 5);
      }
      attribute.setNeedsUpdate();
      attribute.updateBuffer({numInstances: 6, data: [], props: {}, context: null});

      const reallocatedBuffer = attribute.getBuffer()!;
      expect(reallocatedBuffer).not.toBe(initialBuffer);
      const layout = attribute.getBufferLayout({isInstanced: true});
      expect(layout.byteStride).toBe(4);
      expect(layout.attributes?.[0].byteOffset).toBe(0);
      expect(layout.attributes?.[0].format).toBe('unorm8x4');
      expect(attribute.byteOffset).toBe(8);

      const writeSpy = vi.mocked(reallocatedBuffer.write);
      expect(writeSpy).toHaveBeenCalledTimes(1);
      const [written, byteOffset] = writeSpy.mock.calls[0];
      expect(byteOffset).toBe(8);
      expect(Array.from(written as Uint8Array)).toEqual([
        1, 2, 3, 255, 11, 12, 13, 255, 21, 22, 23, 255, 31, 32, 33, 255, 41, 42, 43, 255, 51, 52,
        53, 255
      ]);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('updateBuffer partial range selects exact rows for binary size: 3 on a size: 4 attribute', () => {
    const device = createMockWebGPUDevice();
    const colors = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      noAlloc: true,
      update: attr => {
        attr.value = colors;
      }
    });

    try {
      attribute.setData({value: colors, size: 3, type: 'unorm8'});
      attribute.clearNeedsUpdate();
      colors.set([100, 110, 120], 3 * 3);
      attribute.setNeedsUpdate('instanceColors', {startRow: 3, endRow: 4});
      attribute.updateBuffer({numInstances: 6, data: [], props: {}, context: null});

      const writeSpy = vi.mocked(attribute.getBuffer()!.write);
      expect(writeSpy).toHaveBeenCalledTimes(2);
      const [written, byteOffset] = writeSpy.mock.calls[1];
      expect(Array.from(written as Uint8Array)).toEqual([100, 110, 120, 255]);
      expect(byteOffset).toBe(12);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('updateBuffer partial range selects exact rows for strided, offset, and wide-in-byte-array sources', () => {
    const device = createMockWebGPUDevice();
    const interleaved = new Uint8Array([99, 1, 2, 3, 88, 99, 4, 5, 6, 88, 99, 7, 8, 9, 88]);
    const stridedAttr = new Attribute(device, {
      id: 'colors',
      size: 4,
      type: 'unorm8',
      noAlloc: true,
      update: attr => {
        attr.value = interleaved;
      }
    });
    const unorm16Source = new Uint16Array([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]);
    const wideBytes = new Uint8Array(unorm16Source.buffer);
    const wideAttr = new Attribute(device, {
      id: 'normals',
      size: 4,
      type: 'unorm16',
      noAlloc: true,
      update: attr => {
        attr.value = wideBytes;
      }
    });

    try {
      stridedAttr.setData({
        value: interleaved,
        size: 3,
        type: 'unorm8',
        stride: 5,
        offset: 1,
        vertexOffset: 1
      });
      stridedAttr.clearNeedsUpdate();
      interleaved.set([40, 50, 60], 6);
      stridedAttr.setNeedsUpdate('colors', {startRow: 1, endRow: 2});
      stridedAttr.updateBuffer({numInstances: 3, data: [], props: {}, context: null});

      const [stridedWritten, stridedByteOffset] = vi.mocked(stridedAttr.getBuffer()!.write).mock
        .calls[1];
      expect(Array.from(stridedWritten as Uint8Array)).toEqual([40, 50, 60, 255]);
      // Row 1 (4 bytes) + vertexOffset 1 (4 bytes)
      expect(stridedByteOffset).toBe(8);

      // Omit explicit stride to also verify stride defaults from declared type width (6 bytes).
      wideAttr.setData({value: wideBytes, size: 3, type: 'unorm16'});
      wideAttr.clearNeedsUpdate();
      unorm16Source.set([400, 500, 600, 700, 800, 900], 3);
      wideAttr.setNeedsUpdate('normals', {startRow: 1, endRow: 3});
      wideAttr.updateBuffer({numInstances: 4, data: [], props: {}, context: null});

      const [wideWritten, wideByteOffset] = vi.mocked(wideAttr.getBuffer()!.write).mock.calls[1];
      expect(wideByteOffset).toBe(8);
      expect(Array.from(new Uint16Array((wideWritten as Uint16Array).buffer))).toEqual([
        400, 500, 600, 65535, 700, 800, 900, 65535
      ]);
    } finally {
      stridedAttr.delete();
      wideAttr.delete();
      device.destroy();
    }
  });

  test('removing a padded external buffer restores attribute settings for updater writes', () => {
    const device = createMockWebGPUDevice();
    let rgba = new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]);
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      noAlloc: true,
      update: attr => {
        attr.value = rgba;
      }
    });
    const interleavedRgb = new Uint8Array([99, 1, 2, 3, 88, 99, 4, 5, 6, 88, 99, 7, 8, 9, 88]);

    try {
      expect(
        attribute.setExternalBuffer({
          value: interleavedRgb,
          size: 3,
          type: 'unorm8',
          stride: 5,
          offset: 1,
          vertexOffset: 2
        })
      ).toBe(true);
      expect(attribute.byteOffset).toBe(8);

      // The buffer still holds the padded rows, so a draw before the next upload needs their layout.
      const paddedLayout = attribute.getBufferLayout();
      expect(attribute.setExternalBuffer(undefined)).toBe(false);
      expect(attribute.getBufferLayout()).toEqual(paddedLayout);
      expect(attribute.byteOffset).toBe(8);

      // In-place updater write (fits inside the 28-byte buffer) writes RGBA at byteOffset 0.
      attribute.setNeedsUpdate('instanceColors', {startRow: 1, endRow: 2});
      attribute.updateBuffer({numInstances: 3, data: [], props: {}, context: null});
      expect(attribute.byteOffset).toBe(0);
      const initialWriteSpy = vi.mocked(attribute.getBuffer()!.write);
      expect(initialWriteSpy).toHaveBeenCalledTimes(2);
      const [inPlaceWritten, inPlaceOffset] = initialWriteSpy.mock.calls[1];
      expect(inPlaceOffset).toBe(0);
      expect(Array.from(inPlaceWritten as Uint8Array)).toEqual(Array.from(rgba));

      // Growing past buffer capacity reallocates using size: 4 settings rather than stale RGB layout.
      rgba = new Uint8Array(10 * 4).map((_, i) => i + 1);
      attribute.setNeedsUpdate();
      attribute.updateBuffer({numInstances: 10, data: [], props: {}, context: null});
      const [reallocatedWritten, reallocatedOffset] = vi.mocked(attribute.getBuffer()!.write).mock
        .calls[0];
      expect(reallocatedOffset).toBe(0);
      expect(Array.from(reallocatedWritten as Uint8Array)).toEqual(Array.from(rgba));
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('removing a padded binary value keeps the padded layout until the next upload', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {
      id: 'colors',
      size: 3,
      type: 'unorm8',
      accessor: 'getColor'
    });

    try {
      expect(attribute.setBinaryValue({value: new Uint8Array([1, 2, 3, 4, 5, 6]), size: 3})).toBe(
        true
      );
      expect(attribute.setBinaryValue(undefined)).toBe(false);
      const layout = attribute.getBufferLayout();
      expect(layout.byteStride).toBe(4);
      expect(layout.attributes?.[0].format).toBe('unorm8x4');
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('leaves size: 4 Uint8Array and size: 3 Float32Array unpadded on WebGPU', () => {
    const device = createMockWebGPUDevice();
    const colorAttr = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      accessor: 'getColor',
      semanticType: 'color'
    });
    const posAttr = new Attribute(device, {
      id: 'instancePositions',
      size: 3,
      type: 'float32',
      accessor: 'getPosition'
    });

    const rgba = new Uint8Array([10, 20, 30, 128, 40, 50, 60, 0]);
    const xyz = new Float32Array([1, 2, 3, 4, 5, 6]);

    try {
      expect(colorAttr.setBinaryValue({value: rgba, size: 4})).toBe(true);
      expect(colorAttr.getBufferLayout().attributes?.[0].format).toBe('unorm8x4');
      const colorWritten = vi.mocked(colorAttr.getBuffer()!.write).mock.calls[0][0];
      expect(colorWritten).toBe(rgba);

      expect(posAttr.setBinaryValue({value: xyz, size: 3})).toBe(true);
      expect(posAttr.getBufferLayout().attributes?.[0].format).toBe('float32x3');
      const posWritten = vi.mocked(posAttr.getBuffer()!.write).mock.calls[0][0];
      expect(posWritten).toBe(xyz);
    } finally {
      colorAttr.delete();
      posAttr.delete();
      device.destroy();
    }
  });

  test('leaves size: 3 Uint8Array unpadded on WebGL', () => {
    const device = new NullDevice({});
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      accessor: 'getColor',
      semanticType: 'color'
    });
    const colors = new Uint8Array([1, 2, 3, 4, 5, 6]);

    try {
      expect(attribute.setBinaryValue({value: colors, size: 3})).toBe(true);
      const layout = attribute.getBufferLayout({isInstanced: true});
      expect(layout.byteStride).toBe(3);
      expect(layout.attributes?.[0].format).toBe('unorm8x3-webgl');
    } finally {
      attribute.delete();
      device.destroy();
    }
  });

  test('a partial update after binary data is removed rewrites every row', () => {
    const device = createMockWebGPUDevice();
    const attribute = new Attribute(device, {
      id: 'instanceColors',
      size: 4,
      type: 'unorm8',
      accessor: 'getColor'
    });
    const data = [1, 2, 3, 4];

    try {
      attribute.setBinaryValue({value: new Uint8Array(30).fill(9), size: 3, vertexOffset: 1});
      const buffer = attribute.getBuffer()!;
      attribute.setBinaryValue(undefined);

      attribute.setNeedsUpdate('instanceColors', {startRow: 1, endRow: 2});
      attribute.allocate(4);
      attribute.updateBuffer({
        numInstances: 4,
        data,
        props: {data, getColor: (d: number) => [d, d, d, d]},
        context: null
      });

      expect(attribute.getBuffer()).toBe(buffer);
      const writeSpy = vi.mocked(buffer.write);
      expect(writeSpy).toHaveBeenCalledTimes(2);
      const [written, byteOffset] = writeSpy.mock.calls[1];
      expect(Array.from((written as Uint8Array).slice(0, 16))).toEqual([
        1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4
      ]);
      expect(byteOffset).toBe(0);
    } finally {
      attribute.delete();
      device.destroy();
    }
  });
});
