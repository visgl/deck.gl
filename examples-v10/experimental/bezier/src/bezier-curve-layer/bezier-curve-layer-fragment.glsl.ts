// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

export default `\
#version 300 es
#define SHADER_NAME bezier-curve-layer-fragment-shader

precision highp float;

in vec4 vColor;
out vec4 fragColor;

void main(void) {
  fragColor = vColor;

  // Applies highlight and picking colors through the picking module's hook.
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;
