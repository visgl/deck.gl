// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {shadow} from '@luma.gl/shaders';
import type {ShaderModule, ShaderPlugin} from '@luma.gl/shaders';
import project from '../project/project';

/** WGSL declaration of the uniform block. */
const SOURCE_WGSL = /* wgsl */ `
struct DeckShadowMapUniforms {
  caster: i32,
  matrix: mat4x4f,
  viewMatrix: mat4x4f,
  color: vec4f,
  commonOrigin: vec3f,
  unitsPerMeter: f32,
};
@group(0) @binding(auto) var<uniform> deckShadowMap: DeckShadowMapUniforms;
`;

/**
 * Deck common-space adapter for luma.gl's `shadow` module. Casters draw into the maps that
 * `ShadowMapRenderer` owns, and receivers tint toward `color` where luma reports occlusion.
 */
export const shadowMap = {
  name: 'deckShadowMap',
  source: SOURCE_WGSL,
  dependencies: [project, shadow],
  uniformTypes: {
    caster: 'i32',
    matrix: 'mat4x4<f32>',
    viewMatrix: 'mat4x4<f32>',
    color: 'vec4<f32>',
    commonOrigin: 'vec3<f32>',
    unitsPerMeter: 'f32'
  }
} as const satisfies ShaderModule;

/** Receiver tint: mixes the final color toward `deckShadowMap.color` where luma reports occlusion. */
const RECEIVER_WGSL = /* wgsl */ `
if (deckShadowMap.caster == 0 && deckShadowMap_position.w > 0.0 && shadow.directionalLightCount > 0) {
  let position = deckShadowMap_position;
  let viewDepth = -(deckShadowMap.viewMatrix * position).z;
  let normal = select(vec3f(0.0, 0.0, 1.0), deckShadowMap_normal,
    dot(deckShadowMap_normal, deckShadowMap_normal) > 0.0);
  let visibility = shadow_getDirectionalFactor(position.xyz, normal, viewDepth);
  (*color) = vec4f(mix((*color).rgb, deckShadowMap.color.rgb,
    (1.0 - visibility) * deckShadowMap.color.a), (*color).a);
}
`;

/** Records the centered position for receivers, and moves casters into the shadow map view. */
const CASTER_WGSL = /* wgsl */ `
if (geometry.position.w != 0.0 && deckShadowMap.unitsPerMeter > 0.0) {
  let centeredPosition = geometry.position.xyz + (project.commonOrigin - deckShadowMap.commonOrigin);
  deckShadowMap_position = vec4f(centeredPosition / deckShadowMap.unitsPerMeter, 1.0);
  deckShadowMap_normal = geometry.normal;
}
if (deckShadowMap.caster != 0) {
  // Vertices without a common-space position must not cast in camera clip space.
  if (deckShadowMap_position.w > 0.0) {
    *position = deckShadowMap.matrix * deckShadowMap_position;
  } else {
    *position = vec4f(0.0, 0.0, 2.0, 1.0);
  }
}
`;

/** Adds shadow map casting and receiving to every layer, on WebGPU. */
export const shadowMapPlugin: ShaderPlugin = {
  name: 'deckShadowMap',
  module: shadowMap,
  interStageVariables: {
    deckShadowMap_position: {type: 'vec4<f32>'},
    deckShadowMap_normal: {type: 'vec3<f32>'}
  },
  injections: {
    'wgsl:vs:DECKGL_FILTER_GL_POSITION': CASTER_WGSL,
    'wgsl:fs:DECKGL_FILTER_COLOR': RECEIVER_WGSL
  }
};
