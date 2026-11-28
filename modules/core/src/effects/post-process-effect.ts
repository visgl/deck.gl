// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Framebuffer} from '@luma.gl/core';
import type {WebGLDevice} from '@luma.gl/core/webgl';
import {BackgroundTextureModel, EffectRenderer, type EffectPass} from '@luma.gl/engine';
import {initializeShaderModule, type ShaderPass} from '@luma.gl/shaders';
import type {Effect, EffectContext, PostRenderOptions} from '../lib/effect';

/** Applies a screen-space shader pass to Deck’s rendered layers. WebGPU requires WGSL. */
export default class PostProcessEffect<ShaderPassT extends ShaderPass> implements Effect {
  id: string;
  props: ShaderPassT['props'];
  module: ShaderPassT;
  private renderer?: EffectRenderer;
  private outputModel?: BackgroundTextureModel;

  constructor(module: ShaderPassT, props: ShaderPassT['props']) {
    this.id = `${module.name}-pass`;
    this.props = props;
    initializeShaderModule(module);
    this.module = module;
  }

  setup({device}: EffectContext) {
    const module = this.module;
    if (device.type === 'webgpu' && !module.source) {
      throw new Error(`PostProcessEffect: ${module.name} requires a WGSL shader on WebGPU`);
    }

    const passes = module.passes?.map(pass => getEffectPass(module, pass)) ?? [];
    this.renderer = new EffectRenderer(device, {effects: [{name: module.name, passes}]});
  }

  setProps(props: ShaderPassT['props']) {
    this.props = props;
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  preRender(): void {}

  postRender({
    inputBuffer,
    swapBuffer,
    target,
    clearCanvas
  }: PostRenderOptions): Framebuffer | null {
    const renderer = this.renderer!;
    const {device} = renderer;
    const sourceTexture = inputBuffer.colorAttachments[0].texture;
    const commandEncoder = device.commandEncoder;

    renderer.resize([inputBuffer.width, inputBuffer.height]);
    // Shader inputs supply the effect props before each subpass applies its own uniforms.
    renderer.shaderInputs.setProps({[this.module.name]: this.props});
    const render = () => renderer.render({sourceTexture, commandEncoder});
    // Fullscreen effects write complete pixels. Restore the caller's WebGL blending for presentation.
    const outputTexture: ReturnType<typeof render> =
      device.type === 'webgl'
        ? (device as WebGLDevice).withParametersWebGL({blend: false}, render)
        : render();
    if (!outputTexture) {
      return inputBuffer;
    }

    // Deck owns presentation so an interleaved effect can blend over an existing basemap.
    this.outputModel ??= new BackgroundTextureModel(device, {
      id: `${this.id}-output`,
      backgroundTexture: outputTexture,
      flipY: device.type === 'webgpu',
      parameters: {
        depthWriteEnabled: false,
        depthCompare: 'always',
        blend: true,
        blendColorOperation: 'add',
        blendColorSrcFactor: 'one',
        blendColorDstFactor: 'one-minus-src-alpha',
        blendAlphaOperation: 'add',
        blendAlphaSrcFactor: 'one',
        blendAlphaDstFactor: 'one-minus-src-alpha'
      }
    });
    this.outputModel.setProps({backgroundTexture: outputTexture});
    this.outputModel.predraw(commandEncoder);

    const outputBuffer = target === undefined ? swapBuffer : target;
    const renderPass = commandEncoder.beginRenderPass({
      framebuffer: outputBuffer,
      parameters: {viewport: [0, 0, inputBuffer.width, inputBuffer.height]},
      clearColor: target === undefined || clearCanvas ? [0, 0, 0, 0] : false,
      clearDepth: device.type === 'webgpu' ? false : 1,
      clearStencil: false
    });
    try {
      this.outputModel.draw(renderPass);
    } finally {
      renderPass.end();
    }
    if (device.type === 'webgpu') {
      device.submit();
    }
    return outputBuffer;
  }

  cleanup(): void {
    this.outputModel?.destroy();
    this.outputModel = undefined;
    this.renderer?.destroy();
    this.renderer = undefined;
  }
}

function getEffectPass(
  module: ShaderPass,
  pass: NonNullable<ShaderPass['passes']>[number]
): EffectPass {
  const kind = pass.action ?? (pass.filter || !pass.sampler ? 'filter' : 'sample');
  const legacyFunction = kind === 'filter' ? pass.filter : pass.sampler;
  if (typeof legacyFunction === 'string') {
    const suffix = kind === 'filter' ? 'filterColor_ext' : 'sampleColor';
    const name = `${module.name}_${suffix}`;
    // Legacy shader passes could specify a custom entry point.
    const pattern = new RegExp(`\\b${legacyFunction}\\b`, 'g');
    module = {
      ...module,
      fs: module.fs?.replace(pattern, name),
      source: module.source?.replace(pattern, name)
    };
  }
  const inputs: Record<string, string> = {};
  for (const [binding, source] of Object.entries(pass.inputs ?? {})) {
    if (source !== undefined) {
      inputs[binding] = source;
    }
  }
  return {kind, module, uniforms: pass.uniforms, inputs, output: pass.output};
}
