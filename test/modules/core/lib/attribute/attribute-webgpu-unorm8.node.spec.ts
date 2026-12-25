// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe, expect, test, vi} from 'vitest';
import {NullDevice} from '@luma.gl/core/test-utils';
import Attribute from '@deck.gl/core/lib/attribute/attribute';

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

      const [written, byteOffset] = vi.mocked(attribute.getBuffer()!.write).mock.calls[1];
      expect(Array.from(written as Uint8Array)).toEqual([40, 50, 60, 255]);
      // Row 1, after the one-row vertexOffset
      expect(byteOffset).toBe(8);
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
});
