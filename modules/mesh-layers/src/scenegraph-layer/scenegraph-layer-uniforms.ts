// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Matrix4} from '@math.gl/core/matrix';
import type {ShaderModule} from '@luma.gl/shaders';

const uniformBlockWGSL = /* wgsl */ `\
struct ScenegraphUniforms {
  rowIndexOffset: f32,
  sizeScale: f32,
  sizeMinPixels: f32,
  sizeMaxPixels: f32,
  sceneModelMatrix: mat4x4<f32>,
  composeModelMatrix: f32,
  zUp: f32,
};

@group(0) @binding(auto)
var<uniform> scenegraph: ScenegraphUniforms;
`;

const uniformBlockGLSL = /* glsl */ `\
layout(std140) uniform scenegraphUniforms {
  float rowIndexOffset;
  float sizeScale;
  float sizeMinPixels;
  float sizeMaxPixels;
  mat4 sceneModelMatrix;
  float composeModelMatrix;
  float zUp;
} scenegraph;
`;

export type ScenegraphProps = {
  rowIndexOffset?: number;
  sizeScale: number;
  sizeMinPixels: number;
  sizeMaxPixels: number;
  sceneModelMatrix: Matrix4;
  composeModelMatrix: number;
  /** 1 when common space is +Z up, 0 when it is +Y up. */
  zUp: number;
};

export const scenegraphUniforms = {
  name: 'scenegraph',
  source: uniformBlockWGSL,
  vs: uniformBlockGLSL,
  fs: uniformBlockGLSL,
  uniformTypes: {
    rowIndexOffset: 'f32',
    sizeScale: 'f32',
    sizeMinPixels: 'f32',
    sizeMaxPixels: 'f32',
    sceneModelMatrix: 'mat4x4<f32>',
    composeModelMatrix: 'f32',
    zUp: 'f32'
  }
} as const satisfies ShaderModule<ScenegraphProps>;
