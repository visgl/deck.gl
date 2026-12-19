// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  ShadowMapRenderer,
  type ShadowCamera,
  type ShadowShaderProps
} from '@luma.gl/engine/lighting';
import {Matrix4} from '@math.gl/core/matrix';
import type {Effect, EffectContext, PreRenderOptions} from '../../lib/effect';
import type Layer from '../../lib/layer';
import {shadowMapPlugin as plugin} from '../../shaderlib/shadow/shadow-map';
import type Viewport from '../../viewports/viewport';
import {
  CascadeCasterPass,
  getCommonSpace,
  getShadowCamera as getCamera
} from './shadow-caster-pass';

/** Settings for opt-in WebGPU directional shadow maps. */
export type ShadowMapEffectProps = {
  /** Direction the light travels, in Deck common space. */
  direction: [number, number, number];
  /** Cascaded shadow quality. Defaults to balanced. */
  quality?: 'low' | 'balanced' | 'cinematic';
  /** Shadow tint as normalized RGBA. */
  shadowColor?: [number, number, number, number];
};

/** Renders cascaded directional shadows using luma.gl's ShadowMapRenderer on WebGPU. */
export class ShadowMapEffect implements Effect {
  readonly id = 'deck-shadow-map';
  readonly useInPicking = true;
  private renderer?: ShadowMapRenderer;
  private fallbackRenderer?: ShadowMapRenderer;
  private casterPass?: CascadeCasterPass;
  private emptyShadowProps?: ShadowShaderProps;
  private frame?: {shadow: ShadowShaderProps; camera: ShadowCamera; viewport: Viewport};

  constructor(public props: ShadowMapEffectProps) {}

  setup({device, deck}: EffectContext): void {
    if (device.type !== 'webgpu') {
      throw new Error('ShadowMapEffect requires WebGPU');
    }
    this.renderer = new ShadowMapRenderer(device, {
      quality: this.props.quality,
      spotLightCapacity: 0,
      pointLightCapacity: 0,
      spotMapSize: 1,
      pointMapSize: 1
    });
    this.fallbackRenderer = new ShadowMapRenderer(device, {
      directionalMapSize: 1,
      directionalLightCapacity: 0,
      spotLightCapacity: 0,
      pointLightCapacity: 0,
      spotMapSize: 1,
      pointMapSize: 1
    });
    this.emptyShadowProps = this.fallbackRenderer.render({
      camera: {viewMatrix: new Matrix4(), projectionMatrix: new Matrix4(), near: 0.1, far: 1},
      drawShadowCasters: () => {}
    });
    this.casterPass = new CascadeCasterPass(device);
    deck._addDefaultShaderPlugin(plugin);
  }

  setProps(props: ShadowMapEffectProps): void {
    this.props = props;
    this.frame = undefined;
    this.renderer?.setProps({quality: props.quality});
  }

  preRender(options: PreRenderOptions): void {
    const viewport = options.viewports[0];
    if (options.isPicking || !this.renderer) return;
    this.frame = undefined;
    if (!viewport || options.viewports.length !== 1 || viewport.subViewports?.length) return;

    const camera = getCamera(viewport);
    if (!camera) return;
    const [x, y, z] = this.props.direction;
    const {device} = this.renderer;
    const shadowProps = this.renderer.render({
      camera,
      directionalLights: [{direction: [-x, -y, -z]}],
      drawShadowCasters: view => {
        this.casterPass!.draw(view, viewport, options, this.emptyShadowProps!);
        // Submit before the next cascade updates the same layer uniform buffers.
        // The renderer also ends the pass, which is safe after it has ended here.
        view.renderPass.end();
        device.submit();
      }
    });
    this.casterPass!.resetCasterState(this.emptyShadowProps!);
    this.frame = {shadow: shadowProps, camera, viewport};
  }

  /** Bind the shadow maps during screen draws and neutral textures for auxiliary passes. */
  getShaderModuleProps(
    _layer: Layer,
    _otherShaderModuleProps: Record<string, unknown>,
    pass = 'screen'
  ) {
    const frame = pass === 'screen' ? this.frame : undefined;
    return {
      shadow: frame?.shadow ?? this.emptyShadowProps,
      deckShadowMap: {
        caster: 0,
        viewMatrix: frame?.camera.viewMatrix,
        color: this.props.shadowColor ?? [0, 0, 0, 0.6],
        ...getCommonSpace(frame?.viewport)
      }
    };
  }

  cleanup({deck}: EffectContext): void {
    this.renderer?.destroy();
    this.fallbackRenderer?.destroy();
    this.renderer = this.fallbackRenderer = undefined;
    this.casterPass = undefined;
    this.emptyShadowProps = undefined;
    this.frame = undefined;
    deck._removeDefaultShaderPlugin(plugin);
  }
}
