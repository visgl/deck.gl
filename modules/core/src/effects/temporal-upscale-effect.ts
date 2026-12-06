// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Framebuffer} from '@luma.gl/core';
import {BackgroundTextureModel} from '@luma.gl/engine';
import {TemporalUpscaler, type TemporalUpscalerRenderOptions} from '@luma.gl/engine/effects';
import log from '../utils/log';
import type {Effect, EffectContext, PostRenderOptions} from '../lib/effect';

/** Tuning options of the luma.gl `TemporalUpscaler`. */
export type TemporalUpscaleEffectProps = Partial<
  Pick<
    TemporalUpscalerRenderOptions,
    | 'sharpness'
    | 'kernelSharpness'
    | 'responsiveness'
    | 'historyWeightMax'
    | 'sampleValidation'
    | 'debugView'
  >
>;

/**
 * Experimental. Reconstructs and upscales the scene with the luma.gl `TemporalUpscaler`.
 * Use it with the `_temporal` Deck prop, as the last post-process effect.
 * It needs the WebGPU depth and velocity inputs. Without them it presents the scene
 * without reconstruction.
 */
export default class TemporalUpscaleEffect implements Effect {
  id = 'temporal-upscale';
  props: TemporalUpscaleEffectProps;
  private context?: EffectContext;
  private upscaler?: TemporalUpscaler;
  private upscalerSizes = '';
  private fallbackModel?: BackgroundTextureModel;
  private warned = false;

  constructor(props: TemporalUpscaleEffectProps = {}) {
    this.props = props;
  }

  setup(context: EffectContext): void {
    this.context = context;
  }

  setProps(props: TemporalUpscaleEffectProps): void {
    this.props = props;
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  preRender(): void {}

  postRender(opts: PostRenderOptions): Framebuffer | null {
    const {inputBuffer, swapBuffer, target, clearCanvas, temporal} = opts;
    const device = this.context!.device;
    const depthTexture = temporal?.depthTexture;
    const velocityTexture = temporal?.velocityTexture;

    // The upscaled image has the output size. A swap buffer has the render size, so this
    // effect must write to the final target.
    if (
      device.type !== 'webgpu' ||
      !temporal ||
      !depthTexture ||
      !velocityTexture ||
      target === undefined
    ) {
      this._warnOnce(target === undefined);
      return this._present(opts);
    }

    const sizes = JSON.stringify([temporal.renderSize, temporal.outputSize]);
    if (!this.upscaler) {
      this.upscaler = new TemporalUpscaler(device, {
        id: this.id,
        renderSize: temporal.renderSize,
        outputSize: temporal.outputSize,
        outputFormat: target?.colorAttachments[0]?.texture.format
      });
    } else if (sizes !== this.upscalerSizes) {
      this.upscaler.setSize(temporal.renderSize, temporal.outputSize);
    }
    this.upscalerSizes = sizes;

    this.upscaler.render({
      ...this.props,
      colorTexture: inputBuffer.colorAttachments[0].texture,
      depthTexture,
      velocityTexture,
      target,
      currentJitter: temporal.currentJitter,
      resetHistory: temporal.resetHistory,
      clear: clearCanvas !== false
    });
    device.submit();
    return target ?? swapBuffer;
  }

  cleanup(): void {
    this.upscaler?.destroy();
    this.upscaler = undefined;
    this.upscalerSizes = '';
    this.fallbackModel?.destroy();
    this.fallbackModel = undefined;
  }

  /** Draws the render-size scene into the target without temporal reconstruction. */
  private _present({inputBuffer, swapBuffer, target, clearCanvas}: PostRenderOptions) {
    const device = this.context!.device;
    const backgroundTexture = inputBuffer.colorAttachments[0].texture;
    this.fallbackModel ??= new BackgroundTextureModel(device, {
      id: `${this.id}-present`,
      backgroundTexture,
      flipY: device.type === 'webgpu',
      parameters: {depthWriteEnabled: false, depthCompare: 'always'}
    });
    this.fallbackModel.setProps({backgroundTexture});
    const outputBuffer = target === undefined ? swapBuffer : target;
    const [width, height] = outputBuffer
      ? [outputBuffer.width, outputBuffer.height]
      : device.getDefaultCanvasContext().getDrawingBufferSize();
    const renderPass = device.commandEncoder.beginRenderPass({
      framebuffer: outputBuffer,
      parameters: {viewport: [0, 0, width, height]},
      clearColor: target === undefined || clearCanvas ? [0, 0, 0, 0] : false,
      clearDepth: device.type === 'webgpu' ? false : 1,
      clearStencil: false
    });
    try {
      this.fallbackModel.draw(renderPass);
    } finally {
      renderPass.end();
    }
    if (device.type === 'webgpu') {
      device.submit();
    }
    return outputBuffer;
  }

  private _warnOnce(notLast: boolean) {
    if (!this.warned) {
      this.warned = true;
      log.warn(
        notLast
          ? 'TemporalUpscaleEffect must be the last post-process effect'
          : 'TemporalUpscaleEffect needs _temporal velocity on WebGPU; presenting without reconstruction'
      )();
    }
  }
}
