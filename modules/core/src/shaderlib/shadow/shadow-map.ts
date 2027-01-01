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

/** GLSL declaration of the uniform block, field for field the same as the WGSL struct. */
const UNIFORMS_GLSL = /* glsl */ `
layout(std140) uniform deckShadowMapUniforms {
  highp int caster;
  mat4 matrix;
  mat4 viewMatrix;
  vec4 color;
  vec3 commonOrigin;
  float unitsPerMeter;
} deckShadowMap;
`;

/**
 * Deck common-space adapter for luma.gl's `shadow` module. Casters draw into the maps that
 * `ShadowMapRenderer` owns, and receivers lay `color` over their pixels where luma reports occlusion.
 */
export const shadowMap = {
  name: 'deckShadowMap',
  source: SOURCE_WGSL,
  vs: UNIFORMS_GLSL,
  fs: UNIFORMS_GLSL,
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

/**
 * Receiver tint. Every casting light's occlusion is averaged, as the legacy `_shadow` path did,
 * and lays `deckShadowMap.color` over the pixel. Alpha grows with the shadow, so a transparent layer
 * shows the shadows that fall on it.
 * TODO: move the factor into each light's direct term once the RFC settles attenuation.
 */
const RECEIVER_WGSL = /* wgsl */ `
if (deckShadowMap.caster == 0 && deckShadowMap_position.w > 0.0 && shadow.directionalLightCount > 0) {
  let position = deckShadowMap_position;
  let viewDepth = -(deckShadowMap.viewMatrix * position).z;
  let normal = select(vec3f(0.0, 0.0, 1.0), deckShadowMap_normal,
    dot(deckShadowMap_normal, deckShadowMap_normal) > 0.0);
  var occlusion = 0.0;
  for (var slot = 0; slot < shadow.directionalLightCount; slot++) {
    occlusion += 1.0 - shadow_getDirectionalLightFactor(slot, position.xyz, normal, viewDepth);
  }
  occlusion /= f32(shadow.directionalLightCount);
  let shade = occlusion * deckShadowMap.color.a;
  let alpha = shade + (*color).a * (1.0 - shade);
  // alpha is 0 where nothing shades an invisible pixel
  (*color) = vec4f(mix((*color).rgb, deckShadowMap.color.rgb, shade / max(alpha, 1e-6)), alpha);
}
`;

/** GLSL port of {@link RECEIVER_WGSL}. */
const RECEIVER_GLSL = /* glsl */ `
if (deckShadowMap.caster == 0 && deckShadowMap_position.w > 0.0 && shadow.directionalLightCount > 0) {
  vec4 position = deckShadowMap_position;
  float viewDepth = -(deckShadowMap.viewMatrix * position).z;
  vec3 normal = dot(deckShadowMap_normal, deckShadowMap_normal) > 0.0
    ? deckShadowMap_normal : vec3(0.0, 0.0, 1.0);
  float occlusion = 0.0;
  for (int slot = 0; slot < 4; slot++) {
    if (slot >= shadow.directionalLightCount) break;
    occlusion += 1.0 - shadow_getDirectionalLightFactor(slot, position.xyz, normal, viewDepth);
  }
  occlusion /= float(shadow.directionalLightCount);
  float shade = occlusion * deckShadowMap.color.a;
  float alpha = shade + color.a * (1.0 - shade);
  // alpha is 0 where nothing shades an invisible pixel
  color = vec4(mix(color.rgb, deckShadowMap.color.rgb, shade / max(alpha, 1e-6)), alpha);
}
`;

/**
 * Records the centered position for receivers, and moves casters into the shadow map view.
 * Common positions are relative to `project.commonOrigin`, except in globe meter offsets without
 * `_cameraRelative`, where `project_position` returns them absolute and `commonOrigin` only
 * anchors the local frame. With `_cameraRelative`, globe meter offsets are also relative to
 * `project.commonOrigin`.
 */
const CASTER_WGSL = /* wgsl */ `
if (geometry.position.w != 0.0 && deckShadowMap.unitsPerMeter > 0.0) {
  let layerOrigin = select(project.commonOrigin, vec3f(0.0),
    project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS && project.globeRelative == 0);
  let centeredPosition = geometry.position.xyz + (layerOrigin - deckShadowMap.commonOrigin);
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

/** GLSL port of {@link CASTER_WGSL}. */
const CASTER_GLSL = /* glsl */ `
if (geometry.position.w != 0.0 && deckShadowMap.unitsPerMeter > 0.0) {
  vec3 layerOrigin =
    project.projectionMode == PROJECTION_MODE_GLOBE_METER_OFFSETS && project.globeRelative == 0
    ? vec3(0.0) : project.commonOrigin;
  vec3 centeredPosition = geometry.position.xyz + (layerOrigin - deckShadowMap.commonOrigin);
  deckShadowMap_position = vec4(centeredPosition / deckShadowMap.unitsPerMeter, 1.0);
  deckShadowMap_normal = geometry.normal;
}
if (deckShadowMap.caster != 0) {
  // Vertices without a common-space position must not cast in camera clip space.
  if (deckShadowMap_position.w > 0.0) {
    position = deckShadowMap.matrix * deckShadowMap_position;
    // Shadow matrices output WebGPU's [0, 1] clip depth, which receivers compare against.
    // WebGL maps [-1, 1] to the depth buffer, so remap to store the same depth.
    position.z = position.z * 2.0 - position.w;
  } else {
    position = vec4(0.0, 0.0, 2.0, 1.0);
  }
}
`;

/** Adds shadow map casting and receiving to every layer, on WebGPU and WebGL2. */
export const shadowMapPlugin: ShaderPlugin = {
  name: 'deckShadowMap',
  module: shadowMap,
  interStageVariables: {
    deckShadowMap_position: {type: 'vec4<f32>'},
    deckShadowMap_normal: {type: 'vec3<f32>'}
  },
  injections: {
    'wgsl:vs:DECKGL_FILTER_GL_POSITION': CASTER_WGSL,
    'glsl:vs:DECKGL_FILTER_GL_POSITION': CASTER_GLSL,
    'wgsl:fs:DECKGL_FILTER_COLOR': RECEIVER_WGSL,
    'glsl:fs:DECKGL_FILTER_COLOR': RECEIVER_GLSL
  }
};
