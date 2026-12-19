// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {getShaderAssembler, pickingPlugin} from '@deck.gl/core';
import {type GLSLShaderAssembler, resolveShaderPlugins} from '@luma.gl/shaders';

test('picking#GLSL position hook writes the fallback depth', () => {
  const assembler = getShaderAssembler('glsl') as GLSLShaderAssembler;
  const {modules, injections} = resolveShaderPlugins([pickingPlugin], 'glsl');
  const {vs} = assembler.assembleGLSLShaderPair({
    platformInfo: {
      type: 'webgl',
      shaderLanguage: 'glsl',
      shaderLanguageVersion: 300,
      gpu: 'test-gpu',
      features: new Set()
    },
    modules,
    pluginInjections: injections,
    vs: /* glsl */ `\
#version 300 es
void main() {
  gl_Position = vec4(0.0, 0.0, 0.5, 1.0);
  DECKGL_FILTER_GL_POSITION(gl_Position, geometry);
  picking_setPickingColor(vec3(1.0, 0.0, 0.0));
}
`,
    fs: /* glsl */ `\
#version 300 es
precision highp float;
out vec4 fragColor;
void main() {
  fragColor = picking_filterPickingColor(vec4(1.0));
}
`
  });

  expect(vs).toContain('picking_setPickingAttribute(position.z / position.w);');
});
