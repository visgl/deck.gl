// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ShaderModule} from '@luma.gl/shaders';

/** Transform a normal with the cofactor matrix, without dividing by a possibly zero determinant. */
export const meshNormal = {
  name: 'meshNormal',
  vs: /* glsl */ `
vec3 meshNormal_transform(mat3 transform, vec3 normal) {
  mat3 cofactor = mat3(
    cross(transform[1], transform[2]),
    cross(transform[2], transform[0]),
    cross(transform[0], transform[1])
  );
  // project_normal normalizes the result, so only the determinant's sign is needed.
  vec3 result = cofactor * normal;
  return dot(transform[0], cofactor[0]) < 0.0 ? -result : result;
}
`,
  source: /* wgsl */ `
fn meshNormal_transform(transform: mat3x3<f32>, normal: vec3<f32>) -> vec3<f32> {
  let cofactor = mat3x3<f32>(
    cross(transform[1], transform[2]),
    cross(transform[2], transform[0]),
    cross(transform[0], transform[1])
  );
  let result = cofactor * normal;
  return select(result, -result, dot(transform[0], cofactor[0]) < 0.0);
}
`
} as const satisfies ShaderModule;
