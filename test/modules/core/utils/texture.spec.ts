// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import type {SamplerProps, Texture} from '@luma.gl/core';
import {device} from '@deck.gl/test-utils/vitest';
import {createTexture, destroyTexture} from '@deck.gl/core/utils/texture';

/** Creates an 8x4 texture and counts the WebGL mipmap generation calls made on it. */
function createTextureCountingMipmapGeneration(sampler: SamplerProps): {
  texture: Texture;
  generateCount: number;
} {
  const width = 8;
  const height = 4;
  // Device textures are sealed, so spy on their class instead of the instance
  const probe = device.createTexture({width: 1, height: 1});
  const generateSpy = vi.spyOn(Object.getPrototypeOf(probe), 'generateMipmapsWebGL');
  probe.destroy();
  try {
    const texture = createTexture(
      'texture-spec',
      device,
      {width, height, data: new Uint8Array(width * height * 4).fill(255)},
      sampler
    );
    return {texture: texture!, generateCount: generateSpy.mock.calls.length};
  } finally {
    generateSpy.mockRestore();
  }
}

test('createTexture#plain object with size on the object', () => {
  const width = 8;
  const height = 4;
  const texture = createTexture(
    'texture-spec',
    device,
    {width, height, data: new Uint8Array(width * height * 4).fill(255)},
    {}
  );
  expect(texture).toBeTruthy();
  expect(texture!.width).toBe(width);
  expect(texture!.height).toBe(height);
  expect(texture!.mipLevels).toBe(device.getMipLevelCount(width, height));
  destroyTexture('texture-spec', texture!);
});

test('createTexture#generates mipmaps by default', () => {
  const {texture, generateCount} = createTextureCountingMipmapGeneration({});
  expect(generateCount).toBe(1);
  destroyTexture('texture-spec', texture);
});

test('createTexture#mipmapFilter none disables mipmaps', () => {
  const {texture, generateCount} = createTextureCountingMipmapGeneration({mipmapFilter: 'none'});
  expect(texture.mipLevels).toBe(1);
  expect(texture.sampler.props.mipmapFilter).toBe('none');
  expect(generateCount).toBe(0);
  destroyTexture('texture-spec', texture);
});

test('createTexture#browser image object', () => {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 2;
  const texture = createTexture('texture-spec', device, canvas, {});
  expect(texture!.width).toBe(16);
  expect(texture!.height).toBe(2);
  expect(texture!.mipLevels).toBe(device.getMipLevelCount(16, 2));
  destroyTexture('texture-spec', texture!);
});
