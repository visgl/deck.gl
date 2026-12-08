// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {
  mergeShaders,
  convertLegacyInjections,
  LegacyInjectGLSLShaderAssembler
} from '@deck.gl/core/utils/shader';
import {resolveShaderPlugins} from '@luma.gl/shaders';

const VS = `\
#version 300 es
void main() {
  gl_Position = vec4(0.0);
}
`;
const FS = `\
#version 300 es
precision highp float;
out vec4 fragColor;
void main() {
  fragColor = vec4(1.0);
}
`;

const assembler = new LegacyInjectGLSLShaderAssembler();
assembler.addShaderInjectionTarget({
  name: 'DECKGL_FILTER_COLOR',
  stage: 'fragment',
  glsl: {parameters: 'inout vec4 color'}
} as any);

/** Assemble a shader descriptor as luma.gl Model does with the deck.gl GLSL assembler. */
function assembleFragment(shaders): string {
  const resolved = resolveShaderPlugins(shaders.plugins, 'glsl');
  return assembler.assembleGLSLShaderPair({
    platformInfo: {type: 'webgl', shaderLanguage: 'glsl', shaderLanguageVersion: 300, gpu: ''},
    ...shaders,
    vs: VS,
    fs: FS,
    modules: shaders.modules || [],
    pluginInjectionTargets: resolved.injectionTargets,
    pluginInjections: resolved.injections
  } as any).fs;
}

// deck.gl 9 joins the `inject` maps target first: `(target.inject[key] || '') + source.inject[key]`
test('mergeShaders keeps target injections before already converted source injections', () => {
  const source = mergeShaders({inject: {'fs:#main-end': 'source-a;'}}, {});
  expect(source.plugins, 'the source is converted').toHaveLength(1);
  const merged = mergeShaders({inject: {'fs:#main-end': 'target;'}}, source);
  expect(merged.plugins[0].injections.map(injection => injection.glsl)).toEqual([
    'target;',
    'source-a;'
  ]);
});

// deck.gl 9 and luma.gl both sort all injections at a target by `order`
test('converted order 0 injections run before an order 99 plugin, as the inject option does', () => {
  const picking = {
    name: 'late',
    injections: [{stage: 'fragment', target: 'DECKGL_FILTER_COLOR', glsl: 'late99;', order: 99}]
  };
  const converted = convertLegacyInjections({
    plugins: [picking],
    inject: {'fs:DECKGL_FILTER_COLOR': 'legacy0;'}
  });
  expect(converted.plugins.map(plugin => plugin.name)).toEqual(['late', 'layer-inject']);
  const fromPlugin = assembleFragment(converted);
  expect(fromPlugin.indexOf('legacy0;')).toBeLessThan(fromPlugin.indexOf('late99;'));
  // luma.gl `inject` option without conversion: the same order
  const fromOption = assembleFragment({
    plugins: [picking],
    inject: [{stage: 'fragment', target: 'DECKGL_FILTER_COLOR', glsl: 'legacy0;'}]
  });
  expect(fromOption.indexOf('legacy0;')).toBeLessThan(fromOption.indexOf('late99;'));
});

// deck.gl 9 TripsLayer: its `inject` option comes before the module injections of extensions
test('legacy extension injections run after a plugin that a subclass appends', () => {
  const extensionModule = {
    name: 'legacy-extension',
    inject: {'fs:DECKGL_FILTER_COLOR': 'color.a = 1.0;'}
  };
  // Layer.getShaders: merge the extension shaders, then convert
  const shaders = convertLegacyInjections(mergeShaders({}, {modules: [extensionModule]}));
  // TripsLayer.getShaders: append the plugin after super.getShaders()
  const trips = {
    name: 'trips',
    injections: [{stage: 'fragment', target: 'DECKGL_FILTER_COLOR', glsl: 'color.a *= fade;'}]
  };
  shaders.plugins = [...(shaders.plugins || []), trips];
  const fs = assembleFragment(shaders);
  expect(fs.indexOf('color.a *= fade;'), 'the fade runs first').toBeLessThan(
    fs.indexOf('color.a = 1.0;')
  );
});
