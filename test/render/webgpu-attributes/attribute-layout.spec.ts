// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe, test, expect, beforeAll} from 'vitest';
import type {Device} from '@luma.gl/core';
import {getWebGLTestDevice} from '@luma.gl/core/test-utils';
import Attribute from '@deck.gl/core/lib/attribute/attribute';
import {getRequiredWebGPUDevice} from './webgpu-test-device';
import {isRenderTestDeviceEnabled} from '../render-test-suite';

// https://www.w3.org/TR/webgpu/#enumdef-gpuvertexformat
// Excludes the single-component 8/16-bit formats, which not every implementation supports
const GPU_VERTEX_FORMATS = new Set([
  'uint8x2',
  'uint8x4',
  'sint8x2',
  'sint8x4',
  'unorm8x2',
  'unorm8x4',
  'snorm8x2',
  'snorm8x4',
  'uint16x2',
  'uint16x4',
  'sint16x2',
  'sint16x4',
  'unorm16x2',
  'unorm16x4',
  'snorm16x2',
  'snorm16x4',
  'float16x2',
  'float16x4',
  'float32',
  'float32x2',
  'float32x3',
  'float32x4',
  'uint32',
  'uint32x2',
  'uint32x3',
  'uint32x4',
  'sint32',
  'sint32x2',
  'sint32x3',
  'sint32x4',
  'unorm10-10-10-2',
  'unorm8x4-bgra'
]);

const SMALL_TYPES = [
  'uint8',
  'sint8',
  'unorm8',
  'snorm8',
  'uint16',
  'sint16',
  'unorm16',
  'snorm16'
] as const;
const SIZES = [1, 2, 3, 4];

describe.skipIf(!isRenderTestDeviceEnabled('webgpu'))('WebGPU attribute layouts', () => {
  let webgpuDevice: Device;

  beforeAll(async () => {
    webgpuDevice = await getRequiredWebGPUDevice();
  });

  /** Gets the physical buffer layout for a logical type and size. */
  function getLayoutForAttribute(device: Device, type: string, size: number) {
    const attribute = new Attribute(device, {
      id: `${type}x${size}`,
      type: type as any,
      size,
      accessor: 'getValue'
    });
    const layout = attribute.getBufferLayout();
    attribute.delete();
    return layout;
  }

  for (const type of SMALL_TYPES) {
    for (const size of SIZES) {
      test(`getBufferLayout on WebGPU - ${type} size ${size}`, () => {
        const layout = getLayoutForAttribute(webgpuDevice, type, size);
        expect(layout.attributes?.length, 'layout has one attribute').toBe(1);
        for (const attributeLayout of layout.attributes!) {
          expect(
            GPU_VERTEX_FORMATS.has(attributeLayout.format),
            `${attributeLayout.format} is a GPUVertexFormat`
          ).toBe(true);
          expect(attributeLayout.byteOffset % 4, 'byteOffset is a multiple of 4').toBe(0);
        }
        expect(layout.byteStride! % 4, `byteStride ${layout.byteStride} is a multiple of 4`).toBe(
          0
        );
        // uint8 vectors are read as unorm8 on WebGPU; scalars keep their integer type
        const expectedType = type === 'uint8' && size > 1 ? 'unorm8' : type;
        expect(layout.attributes![0].format.split('x')[0], 'component type').toBe(expectedType);
      });
    }
  }

  test('getBufferLayout on WebGPU - scalars are read as x2 of the same type', () => {
    for (const [type, size, format, byteStride] of [
      ['uint8', 1, 'uint8x2', 4],
      ['unorm8', 1, 'unorm8x2', 4],
      ['snorm16', 1, 'snorm16x2', 4],
      ['uint16', 1, 'uint16x2', 4],
      ['unorm8', 2, 'unorm8x2', 4]
    ] as const) {
      const layout = getLayoutForAttribute(webgpuDevice, type, size);
      expect(layout.attributes![0].format, `${type}x${size}`).toBe(format);
      expect(layout.byteStride, `${type}x${size} stride`).toBe(byteStride);
    }
  });

  test('getBufferLayout on WebGL - unaligned layouts are unchanged', async () => {
    const webglDevice = await getWebGLTestDevice();
    const layout = getLayoutForAttribute(webglDevice, 'unorm8', 3);
    expect(layout.byteStride, 'WebGL keeps the packed stride').toBe(3);
    expect(layout.attributes![0].format, 'WebGL keeps the size-3 format').toBe('unorm8x3-webgl');
  });

  test('getBufferLayout - narrow typed values keep the declared stride', async () => {
    for (const device of [await getWebGLTestDevice(), webgpuDevice]) {
      const attribute = new Attribute(device, {
        id: 'pairs',
        size: 2,
        type: 'unorm8',
        stride: 8,
        accessor: 'getValue'
      });
      attribute.setExternalBuffer({value: new Uint8Array(16), type: 'unorm8'});
      expect(attribute.getBufferLayout().byteStride, device.type).toBe(8);
      attribute.delete();
    }
  });
});
