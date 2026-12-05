// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {pbrMaterial} from '@luma.gl/shaders';

import type {
  PBRMaterialBindings,
  PBRMaterialProps,
  PBRMaterialUniforms,
  ShaderModule
} from '@luma.gl/shaders';

import {scenegraphUniforms} from './scenegraph-layer-uniforms';

/**
 * Rotates a common-space direction into the frame of image-based lighting environments, which are
 * +Y up. Common space is +Z up unless `scenegraph.zUp` is 0. Each function that samples the
 * environment calls it first, before the environment rotation of luma.gl's `pbrScene`.
 */
const environmentDirectionGLSL = /* glsl */ `\
vec3 scenegraph_getEnvironmentDirection(vec3 commonDirection) {
  return scenegraph.zUp > 0.5
    ? vec3(commonDirection.x, commonDirection.z, -commonDirection.y)
    : commonDirection;
}

`;

/** The WGSL version of `environmentDirectionGLSL`. */
const environmentDirectionWGSL = /* wgsl */ `\
fn scenegraph_getEnvironmentDirection(commonDirection: vec3f) -> vec3f {
  return select(
    commonDirection,
    vec3f(commonDirection.x, commonDirection.z, -commonDirection.y),
    scenegraph.zUp > 0.5
  );
}

`;

const source = (pbrMaterial.source as string)
  .replace(
    /fn pbr_setPositionNormalTangentUV\([\s\S]*?\n}\n/,
    `fn pbr_setPositionNormalTangentUV(position: vec4f, normal: vec4f, tangent: vec4f, uv: vec2f)
{
  fragmentInputs.pbr_vPosition = position.xyz;
  fragmentInputs.pbr_vNormal = normal.xyz;
  fragmentInputs.pbr_vTBN = mat3x3f(
    vec3f(1.0, 0.0, 0.0),
    vec3f(0.0, 1.0, 0.0),
    vec3f(0.0, 0.0, 1.0)
  );
  fragmentInputs.pbr_vUV0 = uv;
  fragmentInputs.pbr_vUV1 = uv;
}
`
  )
  .replace(/pbrProjection\.camera/g, 'project.cameraPosition')
  .replace(
    /fn getIBLContribution\(pbrInfo: PBRInfo, n: vec3f, reflection: vec3f\) -> vec3f\s*\{/,
    `${environmentDirectionWGSL}\
fn getIBLContribution(pbrInfo: PBRInfo, commonNormal: vec3f, commonReflection: vec3f) -> vec3f
{
  let n = scenegraph_getEnvironmentDirection(commonNormal);
  let reflection = scenegraph_getEnvironmentDirection(commonReflection);`
  )
  .replace(
    /fn calculateDiffuseTransmissionIBL\(\s*pbrInfo: PBRInfo,([^)]*)\) -> vec3f\s*\{/,
    `fn calculateDiffuseTransmissionIBL(
  commonPBRInfo: PBRInfo,$1) -> vec3f {
  var pbrInfo = commonPBRInfo;
  pbrInfo.n = scenegraph_getEnvironmentDirection(commonPBRInfo.n);`
  );

const fs = (pbrMaterial.fs as string)
  .replace(
    /vec3 getIBLContribution\(PBRInfo pbrInfo, vec3 n, vec3 reflection\)\s*\{/,
    `${environmentDirectionGLSL}$&
  n = scenegraph_getEnvironmentDirection(n);
  reflection = scenegraph_getEnvironmentDirection(reflection);`
  )
  .replace(
    /vec3 calculateDiffuseTransmissionIBL\([^)]*\)\s*\{/,
    `$&
  pbrInfo.n = scenegraph_getEnvironmentDirection(pbrInfo.n);`
  );

/**
 * luma.gl's `pbrMaterial` adapted to deck.gl: positions, normals and the camera come from the
 * `project` module (WGSL), and environment lookups use the up axis of the view (GLSL and WGSL).
 */
export const scenegraphPbrMaterial: ShaderModule<
  PBRMaterialProps,
  PBRMaterialUniforms,
  PBRMaterialBindings
> = {
  ...pbrMaterial,
  // The environment lookups read `scenegraph.zUp`.
  dependencies: [...(pbrMaterial.dependencies ?? []), scenegraphUniforms],
  source,
  fs
};
