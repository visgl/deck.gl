// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {RenderPipelineParameters} from '@luma.gl/core';
import type {ShadowCamera, ShadowRenderView, ShadowShaderProps} from '@luma.gl/engine/lighting';
import {Matrix4} from '@math.gl/core/matrix';
import type {PreRenderOptions} from '../../lib/effect';
import type Layer from '../../lib/layer';
import LayersPass from '../../passes/layers-pass';
import type Viewport from '../../viewports/viewport';

/** Draws shadow casters into one `ShadowMapRenderer` view, such as a cascade of a light. */
export class CascadeCasterPass extends LayersPass {
  /** This pass draws into its own shadow map, so it ignores the temporal jitter and render scale. */
  protected get usesTemporalInputs(): boolean {
    return false;
  }

  /** Raster state the renderer asks for in the current view, such as depth bias. */
  private rasterParameters: Readonly<RenderPipelineParameters> = {};
  /** Layers drawn as casters since the last {@link resetCasterState}. */
  private casterLayers = new Set<Layer>();

  /** Draws every casting layer of `viewport` into `view`. */
  draw(
    view: ShadowRenderView,
    viewport: Viewport,
    options: PreRenderOptions,
    emptyShadow: ShadowShaderProps
  ): void {
    this.rasterParameters = view.rasterParameters;
    this._drawIntoPass(view.renderPass, viewport, {
      ...options,
      pass: 'shadow',
      target: view.framebuffer,
      effects: undefined,
      shaderModuleProps: {
        // A depth attachment cannot be bound for sampling in the same pass.
        shadow: emptyShadow,
        deckShadowMap: {caster: 1, matrix: view.viewProjectionMatrix, ...getCommonSpace(viewport)}
      }
    });
  }

  /**
   * Turns the caster flag off on every layer drawn since the last call. Module props persist on
   * a layer's models, and passes that do not include the effect, such as the collision pass,
   * would otherwise draw those layers from the light's point of view.
   */
  resetCasterState(emptyShadow: ShadowShaderProps): void {
    for (const layer of this.casterLayers) {
      layer.setShaderModuleProps({shadow: emptyShadow, deckShadowMap: {caster: 0}});
    }
    this.casterLayers.clear();
  }

  shouldDrawLayer(layer: Layer): boolean {
    const shouldDraw =
      (layer.props as {shadowEnabled?: boolean}).shadowEnabled !== false &&
      layer.props.operation.includes('draw');
    if (shouldDraw) {
      this.casterLayers.add(layer);
    }
    return shouldDraw;
  }

  protected getLayerParameters(layer: Layer): RenderPipelineParameters {
    return {...layer.props.parameters, ...this.rasterParameters, blend: false, cullMode: 'none'};
  }
}

/** Returns the common-space origin and scale that shadow positions are centered on. */
export function getCommonSpace(viewport?: Viewport) {
  return {
    commonOrigin: viewport?.center ?? [0, 0, 0],
    unitsPerMeter: viewport?.getDistanceScales().unitsPerMeter[2] ?? 1
  };
}

/**
 * Returns how far receivers are offset along their normal before sampling, in meters: two
 * screen pixels at the viewport center. luma.gl's 4 cm default is far below a cascade texel at
 * map zooms, so flat ground that also casts would shadow itself. One pixel still leaves acne in
 * the farther cascades.
 */
export function getShadowNormalBias(viewport: Viewport): number {
  return (2 * viewport.getDistanceScales().metersPerUnit[2]) / viewport.scale;
}

/**
 * Returns the camera that `ShadowMapRenderer` fits cascades to, in meters around the viewport
 * center, or null when the viewport has no positive, finite depth range.
 */
export function getShadowCamera(viewport: Viewport): ShadowCamera | null {
  const {viewMatrix, projectionMatrix} = viewport;
  const {unitsPerMeter, commonOrigin} = getCommonSpace(viewport);
  const viewUnitsPerMeter =
    unitsPerMeter * Math.hypot(viewMatrix[8], viewMatrix[9], viewMatrix[10]);
  const depth = projectionMatrix[10];
  const translation = projectionMatrix[14];
  const perspective = projectionMatrix[11] !== 0;
  const near =
    (perspective ? translation / (depth - 1) : (translation + 1) / depth) / viewUnitsPerMeter;
  const far =
    (perspective ? translation / (depth + 1) : (translation - 1) / depth) / viewUnitsPerMeter;
  // Luma fits cascades only for a positive, finite camera depth range.
  if (!(near > 0 && far > near && Number.isFinite(far))) return null;
  return {
    viewMatrix: new Matrix4()
      .scale(1 / viewUnitsPerMeter)
      .multiplyRight(viewMatrix)
      .translate(commonOrigin)
      .scale(unitsPerMeter),
    projectionMatrix: new Matrix4(projectionMatrix).scale(viewUnitsPerMeter),
    near,
    far
  };
}
