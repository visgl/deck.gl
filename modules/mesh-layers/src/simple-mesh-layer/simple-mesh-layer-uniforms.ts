// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Texture} from '@luma.gl/core';
import type {ShaderModule} from '@luma.gl/shaders';

const uniformBlockWGSL = /* wgsl */ `\
struct SimpleMeshUniforms {
  sizeScale: f32,
  sizeMinPixels: f32,
  sizeMaxPixels: f32,
  composeModelMatrix: i32,
  hasTexture: i32,
  flatShading: i32,
  rowIndexOffset: u32,
};

@group(0) @binding(auto) var<uniform> simpleMesh: SimpleMeshUniforms;
@group(0) @binding(auto) var simpleMeshTexture: texture_2d<f32>;
@group(0) @binding(auto) var simpleMeshTextureSampler: sampler;
`;

const uniformBlockGLSL = `\
layout(std140) uniform simpleMeshUniforms {
  float sizeScale;
  float sizeMinPixels;
  float sizeMaxPixels;
  bool composeModelMatrix;
  bool hasTexture;
  bool flatShading;
  highp uint rowIndexOffset;
} simpleMesh;
`;

export type SimpleMeshProps = {
  sizeScale?: number;
  sizeMinPixels?: number;
  sizeMaxPixels?: number;
  composeModelMatrix?: boolean;
  hasTexture?: boolean;
  flatShading?: boolean;
  rowIndexOffset?: number;
  sampler?: Texture;
  simpleMeshTexture?: Texture;
};

export const simpleMeshUniforms = {
  name: 'simpleMesh',
  source: uniformBlockWGSL,
  vs: uniformBlockGLSL,
  fs: uniformBlockGLSL,
  uniformTypes: {
    sizeScale: 'f32',
    sizeMinPixels: 'f32',
    sizeMaxPixels: 'f32',
    composeModelMatrix: 'i32',
    hasTexture: 'i32',
    flatShading: 'i32',
    rowIndexOffset: 'u32'
  }
} as const satisfies ShaderModule<SimpleMeshProps>;
