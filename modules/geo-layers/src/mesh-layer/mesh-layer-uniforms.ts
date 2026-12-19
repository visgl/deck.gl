// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ShaderModule} from '@luma.gl/shaders';

const uniformBlock = `\
layout(std140) uniform meshUniforms {
  bool pickFeatureIds;
} mesh;
`;

const source = /* wgsl */ `\
struct MeshUniforms {
  pickFeatureIds: i32,
};

@group(0) @binding(auto) var<uniform> mesh: MeshUniforms;
`;

export type MeshProps = {
  pickFeatureIds: boolean;
};

export const meshUniforms = {
  name: 'mesh',
  vs: uniformBlock,
  fs: uniformBlock,
  source,
  uniformTypes: {
    pickFeatureIds: 'i32'
  }
} as const satisfies ShaderModule<MeshProps>;
