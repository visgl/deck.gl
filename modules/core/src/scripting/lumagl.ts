// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/**
 * Re-exported luma.gl API in the pre-built bundle
 */
import {luma} from '@luma.gl/core';
/* eslint-disable @typescript-eslint/unbound-method */
// Explicit types: the inferred types name the `Luma` class, which `@luma.gl/core` does not export.
type LumaApi = typeof luma;
export const stats: LumaApi['stats'] = luma.stats;
export const getSupportedAdapters: LumaApi['getSupportedAdapters'] = luma.getSupportedAdapters;
export const setDefaultDeviceProps: LumaApi['setDefaultDeviceProps'] = luma.setDefaultDeviceProps;
export const attachDevice: LumaApi['attachDevice'] = luma.attachDevice;
export const createDevice: LumaApi['createDevice'] = luma.createDevice;
export const enforceWebGL2: LumaApi['enforceWebGL2'] = luma.enforceWebGL2;
export {Device, Buffer, Texture, Framebuffer} from '@luma.gl/core';
export {webgl2Adapter, WebGLDevice, withDeviceParameters} from '@luma.gl/core/webgl';
export {
  Model,
  BufferTransform,
  TextureTransform,
  // Geometry
  Geometry,
  CubeGeometry,
  SphereGeometry,
  // Scenegraph
  ScenegraphNode,
  GroupNode,
  ModelNode
} from '@luma.gl/engine';
