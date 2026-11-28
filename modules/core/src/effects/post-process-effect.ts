// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Device, Framebuffer} from '@luma.gl/core';
import {initializeShaderModule, ShaderPass} from '@luma.gl/shaders';

import ScreenPass from '../passes/screen-pass';

import type {Effect, EffectContext, PostRenderOptions} from '../lib/effect';

/** Applies a screen-space shader pass to Deck’s rendered layers. WebGPU requires WGSL. */
export default class PostProcessEffect<ShaderPassT extends ShaderPass> implements Effect {
  id: string;
  props: ShaderPassT['props'];
  module: ShaderPassT;
  passes?: ScreenPass[];

  constructor(module: ShaderPassT, props: ShaderPassT['props']) {
    this.id = `${module.name}-pass`;
    this.props = props;
    initializeShaderModule(module);
    this.module = module;
  }

  setup({device}: EffectContext) {
    this.passes = createPasses(device, this.module, this.id);
  }

  setProps(props: ShaderPassT['props']) {
    this.props = props;
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  preRender(): void {}

  postRender(params: PostRenderOptions): Framebuffer {
    const passes = this.passes!;

    const {target} = params;
    let inputBuffer = params.inputBuffer;
    let outputBuffer: Framebuffer | null = params.swapBuffer;

    for (let index = 0; index < passes.length; index++) {
      const isLastPass = index === passes.length - 1;
      const renderToTarget = target !== undefined && isLastPass;
      if (renderToTarget) {
        outputBuffer = target;
      }
      const clearCanvas = !renderToTarget || Boolean(params.clearCanvas);
      const moduleProps = {};
      const uniforms = this.module.passes![index].uniforms;
      moduleProps[this.module.name] = {...this.props, ...uniforms};
      passes[index].render({clearCanvas, inputBuffer, outputBuffer, moduleProps});

      const switchBuffer = outputBuffer as Framebuffer;
      outputBuffer = inputBuffer;
      inputBuffer = switchBuffer;
    }
    return inputBuffer;
  }

  cleanup(): void {
    if (this.passes) {
      for (const pass of this.passes) {
        pass.delete();
      }
      this.passes = undefined;
    }
  }
}

function createPasses(device: Device, module: ShaderPass, id: string): ScreenPass[] {
  if (device.type === 'webgpu' && !module.source) {
    throw new Error(`PostProcessEffect: ${module.name} requires a WGSL shader on WebGPU`);
  }
  return module.passes!.map((pass, index) => {
    const action = pass.action ?? (pass.filter || !pass.sampler ? 'filter' : 'sample');
    const filter = action === 'filter';
    const legacyFunction = filter ? pass.filter : pass.sampler;
    const suffix = filter ? 'filterColor_ext' : 'sampleColor';
    const func = typeof legacyFunction === 'string' ? legacyFunction : `${module.name}_${suffix}`;
    const fs = filter ? FILTER_FS_TEMPLATE(func) : SAMPLER_FS_TEMPLATE(func);
    const idn = `${id}-${index}`;
    const source = device.type === 'webgpu' ? getWGSLFragmentShader(func, filter) : undefined;
    return new ScreenPass(device, {id: idn, module, fs, source});
  });
}

const FS_TEMPLATE_INPUTS = `\
#version 300 es
uniform sampler2D texSrc;

in vec2 position;
in vec2 coordinate;
in vec2 uv;

out vec4 fragColor;
`;

const FILTER_FS_TEMPLATE = (func: string) => `\
${FS_TEMPLATE_INPUTS}
void main() {
  fragColor = texture(texSrc, coordinate);
  fragColor = ${func}(fragColor, screen.texSize, coordinate);
}
`;

const SAMPLER_FS_TEMPLATE = (func: string) => `\
${FS_TEMPLATE_INPUTS}
void main() {
  fragColor = ${func}(texSrc, screen.texSize, coordinate);
}
`;

function getWGSLFragmentShader(func: string, filter: boolean): string {
  const color = filter
    ? `${func}(textureSample(texSrc, texSrcSampler, coordinate), texSize, coordinate)`
    : `${func}(texSrc, texSrcSampler, texSize, coordinate)`;

  return /* wgsl */ `
@group(0) @binding(auto) var texSrc: texture_2d<f32>;
@group(0) @binding(auto) var texSrcSampler: sampler;

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let coordinate = vec2f(inputs.coordinate.x, 1.0 - inputs.coordinate.y);
  let texSize = vec2f(textureDimensions(texSrc));
  return ${color};
}
`;
}
