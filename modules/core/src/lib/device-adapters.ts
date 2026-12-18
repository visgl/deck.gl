// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Adapter, Device, DeviceProps} from '@luma.gl/core';
import {bundledWebGPUAdapter} from './bundled-webgpu-adapter';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import log from '../utils/log';

/** Default selection policy for the current distribution. */
export const defaultDeviceType = bundledWebGPUAdapter ? 'best-available' : 'webgl';

/**
 * Wrap bundled and caller-supplied adapters so the selected adapter applies Deck's
 * canvas ownership and WebGPU alpha defaults during device creation.
 */
export function getDeviceAdapters(
  ownsCanvas: boolean,
  adapters: readonly Adapter[] = []
): Adapter[] {
  const bundledAdapters: Adapter[] = bundledWebGPUAdapter
    ? [webgl2Adapter, bundledWebGPUAdapter]
    : [webgl2Adapter];
  return [
    ...bundledAdapters.filter(adapter => !adapters.some(a => a.type === adapter.type)),
    ...adapters
  ].map(adapter => ({
    type: adapter.type,
    get pageLoaded() {
      return adapter.pageLoaded;
    },
    isSupported: () => adapter.isSupported(),
    isDeviceHandle: handle => adapter.isDeviceHandle(handle),
    attach: (handle, props) => adapter.attach(handle, props),
    // luma may select WebGL after a WebGPU adapter request returns null.
    create: props =>
      adapter.create({
        ...props,
        ownsHandle: props.ownsHandle ?? (ownsCanvas || adapter.type !== 'webgl'),
        createCanvasContext:
          adapter.type === 'webgpu' && typeof props.createCanvasContext === 'object'
            ? {alphaMode: 'premultiplied', ...props.createCanvasContext}
            : props.createCanvasContext
      })
  }));
}

/** Canvases of the host contexts that devices were attached to with `attachWebGLContext`. */
const hostCanvases = new WeakSet<HTMLCanvasElement | OffscreenCanvas>();

/**
 * Whether a host application, such as a basemap, owns and sizes `canvas`.
 * @param canvas The canvas a Deck renders to
 * @returns `true` if a device was attached to the canvas's context with `attachWebGLContext`
 */
export function isHostCanvas(canvas: HTMLCanvasElement | OffscreenCanvas | null): boolean {
  return canvas !== null && hostCanvases.has(canvas);
}

/**
 * Attaches a luma.gl device to a host application's existing WebGL2 context, such as a basemap's.
 * Pass the result as `Deck`'s `device` prop. The host keeps ownership of the context and canvas.
 * @param gl The host's WebGL2 context
 * @param props The Deck props that configure the device: `deviceProps` and `debug`
 * @returns A promise for the device attached to `gl`; the same device if one is already attached
 */
export function attachWebGLContext(
  gl: WebGL2RenderingContext,
  props: {deviceProps?: DeviceProps; debug?: boolean} = {}
): Promise<Device> {
  if (gl instanceof WebGLRenderingContext) {
    log.error('WebGL1 context not supported.')();
  }
  hostCanvases.add(gl.canvas);
  return webgl2Adapter.attach(gl, {
    // Shader and pipeline caching, as for a device Deck creates. Without it an interleaved
    // overlay creates new pipelines every frame.
    _cacheShaders: true,
    _cachePipelines: true,
    _reuseDevices: true,
    ...props.deviceProps,
    debug: props.deviceProps?.debug ?? props.debug
  });
}
