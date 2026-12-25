// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Texture, type Device} from '@luma.gl/core';
import {Computation} from '@luma.gl/engine';
import {getResourceCounts, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import PickingColorReducer from '@deck.gl/core/lib/picking/picking-color-reducer';

test('PickingColorReducer#checks the padded size and workgroup limits', () => {
  const limits = {
    maxBufferSize: 8 * 1024 ** 2,
    maxStorageBufferBindingSize: 4 * 1024 ** 2,
    maxStorageBuffersPerShaderStage: 2,
    maxComputeWorkgroupSizeX: 16,
    maxComputeWorkgroupSizeY: 16,
    maxComputeInvocationsPerWorkgroup: 256,
    maxComputeWorkgroupsPerDimension: 64
  };
  const device = {limits, isLost: false} as Device;
  const {isSupported} = PickingColorReducer;
  expect(isSupported(device, 1024, 1024, 4194304)).toBe(true);
  expect(isSupported(device, 512, 512, 1048576)).toBe(false);
  expect(isSupported(device, 1024, 1024, 4194560)).toBe(false);
  expect(isSupported(device, 2048, 512, 4194304)).toBe(false);
  expect(isSupported({limits, isLost: true} as Device, 1024, 1024, 4194304)).toBe(false);
  limits.maxComputeInvocationsPerWorkgroup = 128;
  expect(isSupported(device, 1024, 1024, 4194304)).toBe(false);
});

test('PickingColorReducer#concurrent WebGPU reads keep the original pixels on overflow', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    skip();
    return;
  }
  const width = 1025;
  const height = 1024;
  const rectangle = {x: 3, y: 1, width, height};
  const texture = device.createTexture({
    width: width + 4,
    height: height + 3,
    format: 'rgba8unorm',
    usage: Texture.COPY_DST | Texture.COPY_SRC
  });
  const reducer = new PickingColorReducer(device);
  const before = getResourceCounts();
  const dispatch = vi.spyOn(Computation.prototype, 'dispatch');
  try {
    // Exactly 4096 candidates but only two unique colors. The last column
    // is transparent and the texture copy has padding after each row.
    const data = new Uint8Array(width * height * 4);
    const first = [7, 8, 9, 255];
    const second = [7, 8, 9, 1];
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 1024; column++) {
        data.set((row + column) % 2 ? second : first, ((height - 1 - row) * width + column) * 4);
      }
    }
    const upload = {...rectangle, y: 2, bytesPerRow: width * 4};
    texture.writeData(data, upload);
    // A failed dispatch must fall back to these same pixels.
    dispatch.mockImplementationOnce(() => {
      throw new Error('Dispatch failed');
    });
    expect(await reducer.readColors(texture, rectangle)).toEqual(
      new Uint8Array([...first, ...second])
    );
    dispatch.mockClear();
    const atLimit = reducer.readColors(texture, rectangle);

    // The 4097th candidate forces a full read of this request's snapshot.
    const last = [255, 255, 255, 128];
    data.set(last, (width - 1) * 4);
    texture.writeData(data, upload);
    const overflow = reducer.readColors(texture, rectangle);
    texture.writeData(data.fill(0), upload);
    const empty = reducer.readColors(texture, rectangle);
    reducer.destroy();

    const [candidates, colors, none] = await Promise.all([atLimit, overflow, empty]);
    expect(dispatch).toHaveBeenCalledTimes(3);
    expect(candidates.length).toBe(4096 * 4);
    expect(candidates.slice(0, 8)).toEqual(new Uint8Array([...first, ...second]));
    expect(colors).toEqual(new Uint8Array([...first, ...second, ...last]));
    expect(none.length).toBe(0);
    expect(getResourceCounts().Buffer).toBe(before.Buffer);
  } finally {
    dispatch.mockRestore();
    reducer.destroy();
    texture.destroy();
  }
});
