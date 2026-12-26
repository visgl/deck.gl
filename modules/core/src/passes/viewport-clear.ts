// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Device, RenderPass, RenderPipelineParameters} from '@luma.gl/core';
import {ClipSpace} from '@luma.gl/engine';
import type {ShaderModule} from '@luma.gl/shaders';
import type {NumberArray4} from '@math.gl/core/matrix';

/** Values written by a viewport clear. `false` leaves that buffer unchanged. */
export type ViewportClearOptions = {
  /** Framebuffer rectangle to clear, as [x, y, width, height]. */
  viewport: [number, number, number, number];
  /** Color to write, with channels from 0 to 1. */
  clearColor: NumberArray4 | false;
  /** Depth to write, from 0 to 1. */
  clearDepth: number | false;
  /** Stencil value to write. Ignored if the framebuffer has no stencil buffer. */
  clearStencil: number | false;
  /** Color channels to write. Defaults to all. */
  colorMask?: number;
};

/** Supplies the clear color to the fragment shader. */
const viewportClearUniforms = {
  name: 'viewportClear',
  source: /* wgsl */ `\
struct ViewportClearUniforms {
  color: vec4<f32>,
};
@group(0) @binding(auto) var<uniform> viewportClear: ViewportClearUniforms;
`,
  uniformTypes: {color: 'vec4<f32>'}
} as const satisfies ShaderModule<{color: NumberArray4}>;

/** Fills the viewport with the clear color. */
const FRAGMENT_SHADER = /* wgsl */ `\
@fragment
fn fragmentMain() -> @location(0) vec4<f32> {
  return viewportClear.color;
}
`;

/**
 * Clears one viewport of an open WebGPU render pass.
 * WebGPU attachment clears cover the whole framebuffer and only run when a pass begins, so
 * this draws over the viewport instead.
 */
export default class ViewportClear {
  /** Triangle that covers the viewport. */
  private readonly model: ClipSpace;

  constructor(device: Device) {
    this.model = new ClipSpace(device, {
      id: 'viewport-clear',
      geometryType: 'triangle',
      modules: [viewportClearUniforms],
      source: FRAGMENT_SHADER
    });
  }

  /** Clears the viewport. The caller sets the pass viewport again before drawing layers. */
  draw(
    renderPass: RenderPass,
    {viewport, clearColor, clearDepth, clearStencil, colorMask = 0xf}: ViewportClearOptions
  ): void {
    const depthStencilFormat =
      renderPass.props.framebuffer?.depthStencilAttachment?.texture.format || '';
    const writeStencil = clearStencil !== false && depthStencilFormat.includes('stencil');
    const pipelineParameters: RenderPipelineParameters = {
      blend: false,
      colorMask: clearColor ? colorMask : 0,
      depthWriteEnabled: clearDepth !== false,
      depthCompare: 'always',
      ...(writeStencil && {stencilCompare: 'always', stencilPassOperation: 'replace'})
    };

    // An empty depth range writes exactly `clearDepth`
    const depth = clearDepth || 0;
    renderPass.setParameters({
      viewport: [...viewport, depth, depth],
      ...(writeStencil && {stencilReference: clearStencil})
    });
    this.model.shaderInputs.setProps({viewportClear: {color: clearColor || [0, 0, 0, 0]}});
    this.model.draw(renderPass, {pipelineParameters});
    if (writeStencil) {
      renderPass.setParameters({stencilReference: 0});
    }
  }

  /** Releases the GPU resources. */
  destroy(): void {
    this.model.destroy();
  }
}
