// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import type {Device} from '@luma.gl/core';
import type {Viewport} from '@deck.gl/core';
import {HeightMapBuilder} from '../../../../modules/extensions/src/terrain/height-map-builder';

/** Returns the sampler filters of the height map color texture on a stub device. */
function getHeightMapFilters(type: 'webgl' | 'webgpu', features: string[]) {
  // Like luma.gl, return textures that can change owner and a framebuffer whose color
  // attachments are views with a `texture` field.
  const createTexture = vi.fn((props: Record<string, unknown>) => ({
    ...props,
    transferOwnershipTo: vi.fn()
  }));
  const createFramebuffer = vi.fn((props: {colorAttachments: unknown[]}) => ({
    ...props,
    colorAttachments: props.colorAttachments.map(texture => ({texture}))
  }));
  const device = {
    type,
    features: new Set(features),
    createTexture,
    createFramebuffer
  } as unknown as Device;
  const builder = new HeightMapBuilder(device);
  builder.renderViewport = {} as Viewport;
  expect(builder.getRenderFramebuffer()).toBeTruthy();
  expect(createTexture).toHaveBeenCalledTimes(1);
  const {sampler} = createTexture.mock.calls[0][0] as {
    sampler: {minFilter: string; magFilter: string};
  };
  return {minFilter: sampler.minFilter, magFilter: sampler.magFilter};
}

test('HeightMapBuilder#filter uses linear samples when float32 textures can be filtered', () => {
  expect(getHeightMapFilters('webgl', ['float32-filterable'])).toEqual({
    minFilter: 'linear',
    magFilter: 'linear'
  });
});

test('HeightMapBuilder#filter uses nearest samples when float32 textures cannot be filtered', () => {
  expect(getHeightMapFilters('webgl', [])).toEqual({minFilter: 'nearest', magFilter: 'nearest'});
});

test('HeightMapBuilder#filter uses nearest samples on WebGPU', () => {
  expect(getHeightMapFilters('webgpu', ['float32-filterable'])).toEqual({
    minFilter: 'nearest',
    magFilter: 'nearest'
  });
});
