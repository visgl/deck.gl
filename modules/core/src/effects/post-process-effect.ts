// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Framebuffer} from '@luma.gl/core';
import type {WebGLDevice} from '@luma.gl/core/webgl';
import {
  BackgroundTextureModel,
  EffectRenderer,
  type EffectDefinition,
  type EffectRenderOptions
} from '@luma.gl/engine';
import type {Effect, EffectContext, PostRenderOptions} from '../lib/effect';
import type Viewport from '../viewports/viewport';

/** Per-frame uniforms, external bindings and history control for a fullscreen effect. */
export type PostProcessEffectOptions = Pick<
  EffectRenderOptions,
  'uniforms' | 'bindings' | 'resetHistory'
>;

/** Applies a luma.gl effect definition to Deck’s rendered layers. */
export default class PostProcessEffect implements Effect {
  id: string;
  props: PostProcessEffectOptions;
  /** The effect definition used to construct the renderer. */
  readonly definition: EffectDefinition;
  private renderer?: EffectRenderer;
  private outputModel?: BackgroundTextureModel;

  /** Creates an effect with optional per-frame inputs. */
  constructor(definition: EffectDefinition, props: PostProcessEffectOptions = {}) {
    this.id = `${definition.name}-pass`;
    this.props = props;
    this.definition = definition;
  }

  setup({device}: EffectContext) {
    this.renderer = new EffectRenderer(device, {effects: [this.definition]});
  }

  /** Replaces the per-frame inputs. */
  setProps(props: PostProcessEffectOptions) {
    this.props = props;
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  preRender(): void {}

  postRender({
    inputBuffer,
    swapBuffer,
    framebuffer,
    clearCanvas,
    depthTexture,
    viewports
  }: PostRenderOptions): Framebuffer | null {
    const renderer = this.renderer!;
    const {device} = renderer;
    const sourceTexture = inputBuffer.colorAttachments[0].texture;
    const commandEncoder = device.commandEncoder;

    renderer.resize([inputBuffer.width, inputBuffer.height]);
    const frame = this.props;
    const useSceneDepth = depthTexture && !frame.bindings?.depthTexture;
    const bindings = useSceneDepth ? {...frame.bindings, depthTexture} : frame.bindings;
    const uniforms =
      useSceneDepth && viewports?.length === 1
        ? getDepthUniforms(this.definition, viewports[0], frame.uniforms)
        : frame.uniforms;
    const render = () =>
      renderer.render({
        sourceTexture,
        commandEncoder,
        bindings,
        uniforms,
        resetHistory: frame.resetHistory
      });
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

    const outputBuffer = framebuffer === undefined ? swapBuffer : framebuffer;
    const renderPass = commandEncoder.beginRenderPass({
      framebuffer: outputBuffer,
      parameters: {viewport: [0, 0, inputBuffer.width, inputBuffer.height]},
      clearColor: framebuffer === undefined || clearCanvas ? [0, 0, 0, 0] : false,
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

function getDepthUniforms(
  definition: EffectDefinition,
  viewport: Viewport,
  uniforms: PostProcessEffectOptions['uniforms']
): PostProcessEffectOptions['uniforms'] {
  const matrix = viewport.projectionMatrix;
  // luma.gl's perspective depth reconstruction expects the camera's clip distances.
  if (
    matrix[11] !== -1 ||
    viewport.subViewports?.some(({projectionMatrix}) =>
      [10, 11, 14].some(index => projectionMatrix[index] !== matrix[index])
    )
  ) {
    return uniforms;
  }
  const nearPlane = matrix[14] / (matrix[10] - 1);
  const farPlane = matrix[14] / (matrix[10] + 1);
  if (!(nearPlane > 0 && farPlane > nearPlane && Number.isFinite(farPlane))) {
    return uniforms;
  }

  const result = {...uniforms};
  for (const pass of [...(definition.initialPasses?.fragment ?? []), ...definition.passes]) {
    const module = pass.kind === 'fullscreen' ? pass.shaderPass : pass.module;
    if (
      module.uniformTypes?.nearPlane &&
      module.uniformTypes?.farPlane &&
      module.bindingLayout?.some(binding => binding.name === 'depthTexture')
    ) {
      result[module.name] = {nearPlane, farPlane, ...uniforms?.[module.name]};
    }
  }
  return result;
}
