// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe, test, expect, beforeAll, vi} from 'vitest';
import {Buffer} from '@luma.gl/core';
import type {BufferLayout, Device} from '@luma.gl/core';
import Attribute from '@deck.gl/core/lib/attribute/attribute';
import AttributeManager from '@deck.gl/core/lib/attribute/attribute-manager';
import {getRequiredWebGPUDevice, getValidationError} from './webgpu-test-device';
import {isRenderTestDeviceEnabled} from '../render-test-suite';

const DEFAULT_COLOR = [0, 0, 0, 255];

describe.skipIf(!isRenderTestDeviceEnabled('webgpu'))('WebGPU attribute upload', () => {
  let device: Device;

  beforeAll(async () => {
    device = await getRequiredWebGPUDevice();
  });

  /** CPU reference: repack `size`-component vertices into `paddedSize` components */
  function padReference(
    values: number[],
    size: number,
    paddedSize: number,
    padValues: number[]
  ): number[] {
    const result: number[] = [];
    for (let i = 0; i < values.length; i += size) {
      for (let j = 0; j < paddedSize; j++) {
        result.push(j < size ? values[i + j] : padValues[j]);
      }
    }
    return result;
  }

  /** Reads uploaded components in their declared storage type. */
  async function readAttribute(
    attribute: Attribute,
    ArrayType: typeof Uint8Array | typeof Uint16Array,
    length: number
  ): Promise<number[]> {
    const bytes = await attribute.getBuffer()!.readAsync(0, length * ArrayType.BYTES_PER_ELEMENT);
    return Array.from(new ArrayType(bytes.buffer, bytes.byteOffset, length));
  }

  /** Creates a pipeline that reads one scalar attribute and returns its WebGPU error, if any. */
  function getPipelineError(
    layout: BufferLayout,
    name: string,
    type: 'f32' | 'u32'
  ): Promise<Error | GPUError | null> {
    const source = /* wgsl */ `\
  @vertex
  fn vertexMain(@location(0) ${name}: ${type}) -> @builtin(position) vec4<f32> {
    return vec4<f32>(f32(${name}), 0.0, 0.0, 1.0);
  }

  @fragment
  fn fragmentMain() -> @location(0) vec4<f32> {
    return vec4<f32>(1.0);
  }
  `;
    return getValidationError(device, () => {
      const shader = device.createShader({id: 'scalar-attribute', source});
      const pipeline = device.createRenderPipeline({
        id: 'scalar-attribute',
        vs: shader,
        fs: shader,
        vertexEntryPoint: 'vertexMain',
        fragmentEntryPoint: 'fragmentMain',
        topology: 'point-list',
        shaderLayout: {
          attributes: [{name, location: 0, type, stepMode: 'vertex'}],
          bindings: []
        },
        bufferLayout: [layout]
      });
      pipeline.destroy();
      shader.destroy();
    });
  }

  /** Creates a normalized byte-color attribute with the requested logical size. */
  function createColorAttribute(size: number): Attribute {
    return new Attribute(device, {
      id: 'colors',
      size,
      type: 'unorm8',
      accessor: 'getColor',
      defaultValue: DEFAULT_COLOR
    });
  }

  test('WebGPU RGB constant color is padded to unorm8x4 on upload', async () => {
    const attribute = createColorAttribute(3);
    attribute.numInstances = 3;

    const error = await getValidationError(device, () =>
      attribute.setConstantValue(null, [10, 20, 30])
    );
    expect(error, 'no WebGPU error during constant upload').toBeNull();

    // WebGPU constants are a single row read with byteStride 0
    const layout = attribute.getBufferLayout();
    expect(layout.byteStride).toBe(0);
    expect(layout.attributes![0].format).toBe('unorm8x4');
    const expected = padReference([10, 20, 30], 3, 4, DEFAULT_COLOR);
    expect(await readAttribute(attribute, Uint8Array, 4)).toEqual(expected);
    attribute.delete();
  });

  test('WebGPU size-3 Uint8Array is padded on upload (colorFormat RGB)', async () => {
    const attribute = createColorAttribute(3);
    const values = [1, 2, 3, 4, 5, 6, 7, 8, 9];

    const error = await getValidationError(device, () =>
      attribute.setExternalBuffer(new Uint8Array(values))
    );
    expect(error, 'no WebGPU error during typed array upload').toBeNull();

    expect(await readAttribute(attribute, Uint8Array, 12)).toEqual(
      padReference(values, 3, 4, DEFAULT_COLOR)
    );
    attribute.delete();
  });

  test('WebGPU size-3 Uint8Array is padded on upload (colorFormat RGBA)', async () => {
    const attribute = createColorAttribute(4);
    const values = [1, 2, 3, 4, 5, 6];

    const error = await getValidationError(device, () =>
      attribute.setExternalBuffer({value: new Uint8Array(values), size: 3})
    );
    expect(error, 'no WebGPU error during typed array upload').toBeNull();

    expect(await readAttribute(attribute, Uint8Array, 8)).toEqual(
      padReference(values, 3, 4, DEFAULT_COLOR)
    );
    attribute.delete();
  });

  test('WebGPU interleaved size-3 Uint8Array is repacked, not passed through', async () => {
    const attribute = createColorAttribute(3);
    // The 4th byte of each vertex (99) must not leak into alpha
    const value = new Uint8Array([99, 1, 2, 3, 99, 4, 5, 6]);

    const error = await getValidationError(device, () =>
      attribute.setExternalBuffer({value, size: 3, stride: 4, offset: 1})
    );
    expect(error, 'no WebGPU error during interleaved upload').toBeNull();

    const layout = attribute.getBufferLayout();
    expect(layout.attributes![0].format, 'repacked format').toBe('unorm8x4');
    expect(layout.byteStride, 'repacked stride').toBe(4);
    expect(layout.attributes![0].byteOffset, 'repacked offset').toBe(0);
    expect(await readAttribute(attribute, Uint8Array, 8)).toEqual([1, 2, 3, 255, 4, 5, 6, 255]);
    attribute.delete();
  });

  test('WebGPU GPUConstant preserves padded 16-bit components', () => {
    const attribute = new Attribute(device, {
      id: 'colors',
      size: 3,
      type: 'unorm16',
      accessor: 'getColor'
    });
    try {
      attribute.setConstantValue(null, [258, 513, 32768]);
      const {colors} = attribute.getGPUVector();
      expect(colors).toMatchObject({
        format: 'unorm16x4',
        value: new Uint16Array([258, 513, 32768, 65535])
      });
    } finally {
      attribute.delete();
    }
  });

  test('WebGPU packs unorm16 RGB components from a strided byte view', async () => {
    const attribute = createColorAttribute(3);
    const source = new Uint16Array([99, 1, 258, 65534, 99, 513, 1024, 32768]);
    const value = new Uint8Array(source.buffer);
    try {
      const error = await getValidationError(device, () =>
        attribute.setExternalBuffer({value, type: 'unorm16', size: 3, stride: 8, offset: 2})
      );
      expect(error).toBeNull();
      expect(attribute.getBufferLayout()).toMatchObject({
        byteStride: 8,
        attributes: [{format: 'unorm16x4', byteOffset: 0}]
      });
      expect(await readAttribute(attribute, Uint16Array, 8)).toEqual([
        1, 258, 65534, 65535, 513, 1024, 32768, 65535
      ]);
    } finally {
      attribute.delete();
    }
  });

  test('WebGPU RGB accessor colors are padded, including partial updates', async () => {
    const attributeManager = new AttributeManager(device);
    attributeManager.add({
      colors: {size: 3, type: 'unorm8', accessor: 'getColor', defaultValue: DEFAULT_COLOR}
    });
    const data = [{color: [1, 2, 3]}, {color: [4, 5, 6]}, {color: [7, 8, 9]}];
    const props = {getColor: (d: {color: number[]}) => d.color};

    let error = await getValidationError(device, () =>
      attributeManager.update({data, numInstances: 3, props} as any)
    );
    expect(error, 'no WebGPU error during full update').toBeNull();

    const attribute = attributeManager.getAttributes().colors;
    expect(await readAttribute(attribute, Uint8Array, 12)).toEqual(
      padReference([1, 2, 3, 4, 5, 6, 7, 8, 9], 3, 4, DEFAULT_COLOR)
    );

    data[1] = {color: [40, 50, 60]};
    attributeManager.invalidate('getColor', {startRow: 1, endRow: 2});
    error = await getValidationError(device, () =>
      attributeManager.update({data, numInstances: 3, props} as any)
    );
    expect(error, 'no WebGPU error during partial update').toBeNull();

    expect(await readAttribute(attribute, Uint8Array, 12)).toEqual(
      padReference([1, 2, 3, 40, 50, 60, 7, 8, 9], 3, 4, DEFAULT_COLOR)
    );
    attributeManager.finalize();
  });

  test('WebGPU partial update packs and writes only the edited rows', async () => {
    const rowCount = 10000;
    const attributeManager = new AttributeManager(device);
    attributeManager.add({
      colors: {size: 3, type: 'unorm8', accessor: 'getColor', defaultValue: DEFAULT_COLOR}
    });
    const data = Array.from({length: rowCount}, (_, i) => ({color: [i % 256, 0, 0]}));
    const props = {getColor: (d: {color: number[]}) => d.color};
    attributeManager.update({data, numInstances: rowCount, props} as any);

    const attribute = attributeManager.getAttributes().colors;
    const buffer = attribute.getBuffer()!;
    const writeSpy = vi.spyOn(buffer, 'write');
    data[5000] = {color: [1, 2, 3]};
    data[5001] = {color: [4, 5, 6]};
    attributeManager.invalidate('getColor', {startRow: 5000, endRow: 5002});
    const error = await getValidationError(device, () =>
      attributeManager.update({data, numInstances: rowCount, props} as any)
    );
    expect(error, 'no WebGPU error during partial update').toBeNull();

    // One write of the two edited rows, padded to 4 bytes each, at their padded position
    expect(attribute.getBuffer(), 'buffer is updated in place').toBe(buffer);
    expect(writeSpy).toHaveBeenCalledTimes(1);
    const [written, byteOffset] = writeSpy.mock.calls[0];
    expect((written as ArrayBufferView).byteLength).toBe(2 * 4);
    expect(byteOffset).toBe(5000 * 4);
    writeSpy.mockRestore();

    const bytes = await buffer.readAsync(4999 * 4, 4 * 4);
    expect(Array.from(bytes), 'neighboring rows are unchanged').toEqual(
      padReference([4999 % 256, 0, 0, 1, 2, 3, 4, 5, 6, 5002 % 256, 0, 0], 3, 4, DEFAULT_COLOR)
    );
    attributeManager.finalize();
  });

  test('WebGPU uint16 size 1 and size 3 are padded on upload', async () => {
    const cases = [
      // Size 1 is read as x2 of the same type; the second component is 0, as on WebGL
      {size: 1, paddedSize: 2, format: 'uint16x2', values: [1, 2, 3], padValues: [0, 0]},
      {
        size: 3,
        paddedSize: 4,
        format: 'uint16x4',
        values: [1, 2, 3, 4, 5, 6],
        padValues: [0, 0, 0, 1]
      }
    ];
    for (const {size, paddedSize, format, values, padValues} of cases) {
      const attribute = new Attribute(device, {id: `uint16x${size}`, size, accessor: 'getValue'});
      const error = await getValidationError(device, () =>
        attribute.setExternalBuffer(new Uint16Array(values))
      );
      expect(error, `no WebGPU error for uint16x${size}`).toBeNull();

      const layout = attribute.getBufferLayout();
      expect(layout.attributes![0].format).toBe(format);
      expect(layout.byteStride).toBe(paddedSize * 2);
      const expected = padReference(values, size, paddedSize, padValues);
      expect(await readAttribute(attribute, Uint16Array, expected.length)).toEqual(expected);
      attribute.delete();
    }
  });

  test('WebGPU alpha is padded like WebGL, ignoring the default value', async () => {
    const attribute = new Attribute(device, {
      id: 'colors',
      size: 3,
      type: 'unorm8',
      accessor: 'getColor',
      defaultValue: [0, 0, 0, 0]
    });
    attribute.setExternalBuffer(new Uint8Array([1, 2, 3]));

    // WebGL reads a missing fourth component as 1.0
    expect(await readAttribute(attribute, Uint8Array, 4)).toEqual([1, 2, 3, 255]);
    attribute.delete();
  });

  test('WebGPU float32 external Buffer on an unorm8 attribute is not padded', () => {
    const attribute = createColorAttribute(3);
    const buffer = device.createBuffer({byteLength: 36, usage: Buffer.VERTEX | Buffer.COPY_DST});

    // e.g. normalized float colors interleaved with positions, see the performance guide
    attribute.setExternalBuffer({buffer, type: 'float32', size: 3, stride: 12});
    expect(attribute.needsWebGPUPadding()).toBe(false);
    const layout = attribute.getBufferLayout();
    expect(layout.byteStride).toBe(12);
    expect(layout.attributes![0].format).toBe('float32x3');
    buffer.destroy();
    attribute.delete();
  });

  test('WebGPU padded attributes respect vertexOffset', async () => {
    const attributeManager = new AttributeManager(device);
    // Same shape as DataFilterExtension's filterVertexIndices
    attributeManager.add({
      indices: {
        size: 2,
        type: 'unorm8',
        vertexOffset: 1,
        accessor: 'getIndex',
        shaderAttributes: {previousIndices: {vertexOffset: 0}}
      }
    });
    const data = [{index: [1, 2]}, {index: [3, 4]}];
    const error = await getValidationError(device, () =>
      attributeManager.update({
        data,
        numInstances: 2,
        props: {getIndex: (d: {index: number[]}) => d.index}
      } as any)
    );
    expect(error, 'no WebGPU error during update').toBeNull();

    const attribute = attributeManager.getAttributes().indices;
    expect(attribute.byteOffset, 'one padded row').toBe(4);
    expect(attribute.getBufferLayout().byteStride).toBe(4);
    expect(await readAttribute(attribute, Uint8Array, 12)).toEqual([
      0, 0, 0, 0, 1, 2, 0, 0, 3, 4, 0, 0
    ]);
    attributeManager.finalize();
  });

  test('WebGPU padded attributes keep old rows when the buffer grows', async () => {
    const attributeManager = new AttributeManager(device);
    attributeManager.add({
      colors: {size: 3, type: 'unorm8', accessor: 'getColor', defaultValue: DEFAULT_COLOR}
    });
    const props = {getColor: (d: {color: number[]}) => d.color};
    const data = [{color: [1, 2, 3]}, {color: [4, 5, 6]}];
    attributeManager.update({data, numInstances: 2, props} as any);

    // A partial update allocates with copy: true, re-uploading the existing rows padded
    data.push({color: [7, 8, 9]}, {color: [10, 11, 12]}, {color: [13, 14, 15]});
    attributeManager.invalidate('getColor', {startRow: 2, endRow: 5});
    const error = await getValidationError(device, () =>
      attributeManager.update({data, numInstances: 5, props} as any)
    );
    expect(error, 'no WebGPU error during growth').toBeNull();

    const attribute = attributeManager.getAttributes().colors;
    expect(await readAttribute(attribute, Uint8Array, 20)).toEqual(
      padReference(
        data.flatMap(d => d.color),
        3,
        4,
        DEFAULT_COLOR
      )
    );
    attributeManager.finalize();
  });

  test('WebGPU updater arrays of another type replace the padded layout', async () => {
    const values = new Float32Array([0.25, 0.5, 0.75, 1, 0.5, 0]);
    const attributeManager = new AttributeManager(device);
    attributeManager.add({
      colors: {
        size: 3,
        type: 'unorm8',
        update: attribute => {
          attribute.value = values;
        }
      }
    });
    for (let i = 0; i < 2; i++) {
      attributeManager.invalidate('colors');
      const error = await getValidationError(device, () =>
        attributeManager.update({data: [{}, {}], numInstances: 2, props: {}} as any)
      );
      expect(error, `no WebGPU error during update ${i}`).toBeNull();
    }

    const attribute = attributeManager.getAttributes().colors;
    expect(attribute.getBufferLayout().attributes![0].format).toBe('float32x3');
    const bytes = await attribute.getBuffer()!.readAsync(0, values.byteLength);
    expect(new Float32Array(bytes.buffer, bytes.byteOffset, values.length)).toEqual(values);
    attributeManager.finalize();
  });

  test('WebGPU buffer groups interleave padded RGB colors', async () => {
    const attributeManager = new AttributeManager(device);
    attributeManager.addInstanced({
      widths: {size: 1, accessor: 'getWidth', bufferGroup: 'instance-data'},
      colors: {
        size: 3,
        type: 'unorm8',
        accessor: 'getColor',
        defaultValue: DEFAULT_COLOR,
        bufferGroup: 'instance-data'
      }
    });
    const data = [
      {width: 1, color: [1, 2, 3]},
      {width: 2, color: [4, 5, 6]}
    ];
    attributeManager.update({
      data,
      numInstances: 2,
      props: {
        getWidth: (d: {width: number}) => d.width,
        getColor: (d: {color: number[]}) => d.color
      }
    } as any);

    const attributes = attributeManager.getAttributes();
    const bindings = attributeManager.getBufferGroupBindings(attributes, {isInstanced: true});
    expect(bindings.bufferLayouts.map(layout => layout.name)).toEqual(['instance-data']);
    const [layout] = bindings.bufferLayouts;
    expect(layout.byteStride).toBe(8);
    expect(layout.attributes).toEqual([
      {attribute: 'widths', format: 'float32', byteOffset: 0},
      {attribute: 'colors', format: 'unorm8x4', byteOffset: 4}
    ]);

    const bytes = await bindings.buffers['instance-data'].readAsync(0, 16);
    const dataView = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(dataView.getFloat32(0, true)).toBe(1);
    expect(Array.from(bytes.slice(4, 8))).toEqual([1, 2, 3, 255]);
    expect(dataView.getFloat32(8, true)).toBe(2);
    expect(Array.from(bytes.slice(12, 16))).toEqual([4, 5, 6, 255]);
    attributeManager.finalize();
  });

  test('WebGPU unaligned external Buffer throws a descriptive error', () => {
    const attribute = createColorAttribute(3);
    const buffer = device.createBuffer({byteLength: 12, usage: Buffer.VERTEX | Buffer.COPY_DST});

    expect(() => attribute.setExternalBuffer(buffer)).toThrow(
      /unorm8x3 with stride 3 and offset 0 is not a valid WebGPU vertex layout/
    );
    buffer.destroy();
    attribute.delete();
  });

  test('WebGPU aligned external Buffer with a valid small format is accepted', () => {
    const attribute = new Attribute(device, {
      id: 'pairs',
      size: 2,
      type: 'unorm8',
      accessor: 'getValue'
    });
    const buffer = device.createBuffer({byteLength: 12, usage: Buffer.VERTEX | Buffer.COPY_DST});

    attribute.setExternalBuffer({buffer, stride: 4, offset: 0});
    const layout = attribute.getBufferLayout();
    expect(layout.byteStride).toBe(4);
    expect(layout.attributes![0].format).toBe('unorm8x2');
    buffer.destroy();
    attribute.delete();
  });

  test('WebGPU uint8 scalars are read as uint8x2 by an integer shader input', async () => {
    const attribute = new Attribute(device, {id: 'flags', size: 1, accessor: 'getFlag'});
    attribute.setExternalBuffer(new Uint8Array([1, 2, 3]));
    expect(await readAttribute(attribute, Uint8Array, 12)).toEqual([
      1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0
    ]);
    const layout = attribute.getBufferLayout();
    expect(layout.attributes![0].format).toBe('uint8x2');

    const source = /* wgsl */ `\
  @vertex
  fn vertexMain(@location(0) flags: u32) -> @builtin(position) vec4<f32> {
    return vec4<f32>(f32(flags), 0.0, 0.0, 1.0);
  }

  @fragment
  fn fragmentMain() -> @location(0) vec4<f32> {
    return vec4<f32>(1.0);
  }
  `;
    const error = await getValidationError(device, () => {
      const shader = device.createShader({id: 'scalar-uint8', source});
      const pipeline = device.createRenderPipeline({
        id: 'scalar-uint8',
        vs: shader,
        fs: shader,
        vertexEntryPoint: 'vertexMain',
        fragmentEntryPoint: 'fragmentMain',
        topology: 'point-list',
        shaderLayout: {
          attributes: [{name: 'flags', location: 0, type: 'u32', stepMode: 'vertex'}],
          bindings: []
        },
        bufferLayout: [layout]
      });
      pipeline.destroy();
      shader.destroy();
    });
    expect(error, 'createRenderPipeline reports no WebGPU error').toBeNull();
    attribute.delete();
  });

  test('WebGPU narrow typed views keep the declared or inherited stride', async () => {
    const cases = [
      {
        name: 'stride declared by the attribute',
        stride: 4,
        value: new Uint8Array([1, 2, 3, 99, 4, 5, 6, 99]),
        type: 'unorm8',
        expected: [1, 2, 3, 255, 4, 5, 6, 255]
      },
      {
        name: 'supplied stride wins over the declared stride',
        stride: 8,
        value: new Uint8Array([1, 2, 3, 99, 4, 5, 6, 99]),
        type: 'unorm8',
        suppliedStride: 4,
        expected: [1, 2, 3, 255, 4, 5, 6, 255]
      },
      {
        name: 'view with elements wider than the type',
        value: new Uint8Array([1, 2, 3, 99, 99, 99, 4, 5, 6, 99, 99, 99]),
        asWords: true,
        type: 'unorm8',
        expected: [1, 2, 3, 255, 4, 5, 6, 255]
      },
      {
        name: 'byte view of packed 16-bit components',
        value: new Uint8Array(new Uint16Array([1, 258, 65534, 513, 1024, 32768]).buffer),
        type: 'unorm16',
        expected: Array.from(
          new Uint8Array(new Uint16Array([1, 258, 65534, 65535, 513, 1024, 32768, 65535]).buffer)
        )
      }
    ] as const;
    for (const testCase of cases) {
      const {name, value, type, expected} = testCase;
      const attribute = new Attribute(device, {
        id: 'colors',
        size: 3,
        type: 'unorm8',
        accessor: 'getColor',
        stride: 'stride' in testCase ? testCase.stride : undefined
      });
      const error = await getValidationError(device, () =>
        attribute.setExternalBuffer({
          value: 'asWords' in testCase ? new Uint16Array(value.buffer) : value,
          type,
          ...('suppliedStride' in testCase && {stride: testCase.suppliedStride})
        })
      );
      expect(error, name).toBeNull();
      expect(await readAttribute(attribute, Uint8Array, expected.length), name).toEqual(expected);
      attribute.delete();
    }
  });

  test('WebGPU repacks a scalar at an offset that is invalid for its x2 format', async () => {
    const attribute = new Attribute(device, {id: 'values', size: 1, accessor: 'getValue'});
    const value = new Uint16Array([99, 1, 99, 2]);
    const error = await getValidationError(device, () =>
      attribute.setExternalBuffer({value, stride: 4, offset: 2})
    );
    expect(error).toBeNull();
    expect(await readAttribute(attribute, Uint16Array, 4)).toEqual([1, 0, 2, 0]);

    const layout = attribute.getBufferLayout();
    expect(layout).toMatchObject({
      byteStride: 4,
      attributes: [{format: 'uint16x2', byteOffset: 0}]
    });
    expect(await getPipelineError(layout, 'values', 'u32')).toBeNull();
    attribute.delete();
  });

  test('WebGPU scalar elements of a wider row use a format valid at their offset', async () => {
    for (const {type, ArrayType, formats} of [
      {
        type: 'unorm8',
        ArrayType: Uint8Array,
        formats: ['unorm8x2', 'unorm8', 'unorm8x2', 'unorm8']
      },
      {
        type: 'unorm16',
        ArrayType: Uint16Array,
        formats: ['unorm16x2', 'unorm16', 'unorm16x2', 'unorm16']
      }
    ] as const) {
      for (const [elementOffset, format] of formats.entries()) {
        const attribute = new Attribute(device, {
          id: 'rows',
          size: 4,
          type,
          accessor: 'getValue',
          shaderAttributes: {element: {size: 1, elementOffset}}
        });
        attribute.setExternalBuffer({value: new ArrayType([1, 2, 3, 4]), normalized: true});

        const layout = attribute.getBufferLayout();
        const element = layout.attributes!.find(({attribute: name}) => name === 'element')!;
        expect(element, `${type} element ${elementOffset}`).toMatchObject({
          format,
          byteOffset: elementOffset * ArrayType.BYTES_PER_ELEMENT
        });
        expect(
          await getPipelineError({...layout, attributes: [element]}, 'element', 'f32'),
          `${type} element ${elementOffset} pipeline`
        ).toBeNull();
        attribute.delete();
      }
    }
  });

  test('WebGPU render pipeline accepts padded RGB color layout', async () => {
    const attribute = createColorAttribute(3);
    // 4 vertices = 12 bytes, so the upload itself is 4-byte aligned even on main
    attribute.setExternalBuffer(new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]));

    const source = /* wgsl */ `\
  struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) color: vec4<f32>,
  };

  @vertex
  fn vertexMain(@location(0) colors: vec4<f32>) -> VertexOutput {
    var output: VertexOutput;
    output.position = vec4<f32>(0.0, 0.0, 0.0, 1.0);
    output.color = colors;
    return output;
  }

  @fragment
  fn fragmentMain(input: VertexOutput) -> @location(0) vec4<f32> {
    return input.color;
  }
  `;

    const error = await getValidationError(device, () => {
      const shader = device.createShader({id: 'padded-color', source});
      const pipeline = device.createRenderPipeline({
        id: 'padded-color',
        vs: shader,
        fs: shader,
        vertexEntryPoint: 'vertexMain',
        fragmentEntryPoint: 'fragmentMain',
        topology: 'point-list',
        shaderLayout: {
          attributes: [{name: 'colors', location: 0, type: 'vec4<f32>', stepMode: 'vertex'}],
          bindings: []
        },
        bufferLayout: [attribute.getBufferLayout()]
      });
      pipeline.destroy();
      shader.destroy();
    });
    expect(error, 'createRenderPipeline reports no WebGPU error').toBeNull();
    attribute.delete();
  });
});
