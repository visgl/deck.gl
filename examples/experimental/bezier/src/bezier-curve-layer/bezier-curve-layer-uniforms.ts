// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** GLSL uniform block shared by the bezier curve vertex and fragment shaders. */
const uniformBlock = `\
layout(std140) uniform bezierUniforms {
  float numSegments;
  float strokeWidth;
} bezier;
`;

/** Shader module that supplies the bezier curve layer's uniforms. */
export const bezierUniforms = {
  name: 'bezier',
  vs: uniformBlock,
  fs: uniformBlock,
  uniformTypes: {
    numSegments: 'f32',
    strokeWidth: 'f32'
  }
};
