// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Device, Texture, SamplerProps} from '@luma.gl/core';

const DEFAULT_TEXTURE_PARAMETERS: SamplerProps = {
  minFilter: 'linear',
  mipmapFilter: 'linear',
  magFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge'
};

// Track the textures that are created by us. They need to be released when they are no longer used.
const internalTextures: Record<string, string> = {};

/**
 *
 * @param owner
 * @param device
 * @param image could be one of:
 *   - Texture
 *   - Browser object: Image, ImageData, ImageData, HTMLCanvasElement, HTMLVideoElement, ImageBitmap
 *   - Plain object: {width: <number>, height: <number>, data: <Uint8Array>}
 * @param sampler sampler props merged over the defaults. `mipmapFilter: 'none'` creates the
 *   texture with a single mip level and skips mipmap generation.
 * @returns
 */
export function createTexture(
  owner: string,
  device: Device,
  image: any,
  sampler: SamplerProps
): Texture | null {
  if (!image) {
    // For example a tile whose image failed to load
    return null;
  }
  if (image instanceof Texture) {
    return image;
  } else if (image.constructor && image.constructor.name !== 'Object') {
    // Browser object
    image = {data: image};
  }

  let samplerParameters: SamplerProps | null = null;
  if (image.compressed) {
    samplerParameters = {
      minFilter: 'linear',
      mipmapFilter: image.data.length > 1 ? 'nearest' : 'linear'
    };
  }

  // A plain object gives its size on the object: {width, height, data: Uint8Array}.
  // A browser image wrapped above gives it on `data`.
  const width = image.width ?? image.data?.width;
  const height = image.height ?? image.data?.height;
  const samplerProps: SamplerProps = {
    ...DEFAULT_TEXTURE_PARAMETERS,
    ...samplerParameters,
    ...sampler
  };
  // `mipmapFilter: 'none'` opts out of mipmaps,
  // e.g. for formats that cannot be filtered or rendered to
  const useMipmaps = samplerProps.mipmapFilter !== 'none';
  const texture = device.createTexture({
    ...image,
    sampler: samplerProps,
    mipLevels: useMipmaps ? device.getMipLevelCount(width, height) : 1
  });
  if (useMipmaps) {
    if (device.type === 'webgl') {
      texture.generateMipmapsWebGL();
    } else if (device.type === 'webgpu') {
      device.generateMipmapsWebGPU(texture);
    }
  }

  // Track this texture
  internalTextures[texture.id] = owner;
  return texture;
}

export function destroyTexture(owner: string, texture: Texture) {
  if (!texture || !(texture instanceof Texture)) {
    return;
  }
  // Only delete the texture if requested by the same layer that created it
  if (internalTextures[texture.id] === owner) {
    texture.destroy();
    delete internalTextures[texture.id];
  }
}
