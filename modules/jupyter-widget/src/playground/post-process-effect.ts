// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {PostProcessEffect} from '@deck.gl/core';
import {
  brightnessContrastEffect,
  bulgePinchEffect,
  colorHalftoneEffect,
  denoiseEffect,
  dotScreenEffect,
  edgeWorkEffect,
  fxaaEffect,
  hexagonalPixelateEffect,
  hueSaturationEffect,
  inkEffect,
  magnifyEffect,
  noiseEffect,
  sepiaEffect,
  swirlEffect,
  tiltShiftEffect,
  triangleBlurEffect,
  vibranceEffect,
  vignetteEffect,
  zoomBlurEffect
} from '@luma.gl/engine/effects';

const POST_PROCESS_EFFECTS = {
  brightnessContrast: brightnessContrastEffect,
  bulgePinch: bulgePinchEffect,
  colorHalftone: colorHalftoneEffect,
  denoise: denoiseEffect,
  dotScreen: dotScreenEffect,
  edgeWork: edgeWorkEffect,
  fxaa: fxaaEffect,
  hexagonalPixelate: hexagonalPixelateEffect,
  hueSaturation: hueSaturationEffect,
  ink: inkEffect,
  magnify: magnifyEffect,
  noise: noiseEffect,
  sepia: sepiaEffect,
  swirl: swirlEffect,
  tiltShift: tiltShiftEffect,
  triangleBlur: triangleBlurEffect,
  vibrance: vibranceEffect,
  vignette: vignetteEffect,
  zoomBlur: zoomBlurEffect
};

/** Adapts JSONConverter's single props argument to PostProcessEffect's definition and per-frame inputs. */
export class JSONPostProcessEffect extends PostProcessEffect {
  constructor({module, ...props}: {module?: string; [key: string]: unknown} = {}) {
    const definition = module && POST_PROCESS_EFFECTS[module];
    if (!definition) {
      throw new Error(`Unsupported post-processing module: ${module}`);
    }
    super(definition, {uniforms: {[definition.name]: props}});
  }
}
