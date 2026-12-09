// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {getShaderAssembler, project, phongMaterial} from '@deck.gl/core';
import {resolveShaderPlugins} from '@luma.gl/shaders';
import {mergeShaders} from '@deck.gl/core/utils/shader';

const TEST_SHADERS = {vs: 'vs', fs: 'fs'};
const discardPlugin = {name: 'discard', injections: {'glsl:fs:#main-start': 'discard;'}};
const colorPlugin = {
  name: 'color',
  injections: {'glsl:fs:#main-end': 'filter_pickingColor(gl_FragColor);'}
};

const TEST_CASES = [
  {
    title: 'empty',
    input: null,
    output: {vs: 'vs', fs: 'fs'}
  },
  {
    title: 'missing target fields',
    input: {
      defines: {DRAW: 1},
      modules: [project],
      plugins: [discardPlugin]
    },
    output: {
      vs: 'vs',
      fs: 'fs',
      defines: {DRAW: 1},
      modules: [project],
      plugins: [discardPlugin]
    }
  },
  {
    title: 'deep merge source and target fields',
    input: {
      vs: 'vs-v2',
      defines: {DRAW: 0, EXTRUDE: 1},
      modules: [phongMaterial],
      plugins: [colorPlugin]
    },
    output: {
      vs: 'vs-v2',
      fs: 'fs',
      defines: {DRAW: 0, EXTRUDE: 1},
      modules: [project, phongMaterial],
      plugins: [discardPlugin, colorPlugin]
    }
  }
];

test('mergeShaders', () => {
  let shaders = TEST_SHADERS;

  for (const testCase of TEST_CASES) {
    shaders = mergeShaders(shaders, testCase.input);
    expect(shaders, `${testCase.title} returned correct result`).toEqual(testCase.output);
  }
});

test('mergeShaders preserves layer and extension plugins in order', () => {
  const basePlugin = {name: 'base'};
  const firstPlugin = {name: 'first'};
  const secondPlugin = {name: 'second'};
  const shaders = {plugins: [basePlugin]};
  const merged = mergeShaders(mergeShaders(shaders, {plugins: [firstPlugin]}), {
    plugins: [secondPlugin]
  });
  expect(merged.plugins).toEqual([basePlugin, firstPlugin, secondPlugin]);
  expect(shaders.plugins).toEqual([basePlugin]);
});

test('mergeShaders preserves ordered injections without coercing them to strings', () => {
  const target = {inject: {'fs:DECKGL_FILTER_COLOR': {injection: 'first();', order: -2}}};
  const source = {inject: {'fs:DECKGL_FILTER_COLOR': 'second();'}};
  const merged = mergeShaders(target, source);
  expect(merged.inject).toEqual([
    {
      stage: 'fragment',
      target: 'DECKGL_FILTER_COLOR',
      glsl: 'first();',
      wgsl: 'first();',
      order: -2
    },
    {
      stage: 'fragment',
      target: 'DECKGL_FILTER_COLOR',
      glsl: 'second();',
      wgsl: 'second();',
      order: 0
    }
  ]);
  const next = {stage: 'vertex', target: '#decl', wgsl: 'const foo = 0.0;'};
  expect(mergeShaders(merged, {inject: [next]}).inject).toEqual([...merged.inject, next]);
  expect(target.inject['fs:DECKGL_FILTER_COLOR']).toEqual({injection: 'first();', order: -2});
});

test('a subclass plugin can run before equal-order descriptor injections', () => {
  const shaders = mergeShaders(
    {inject: {'fs:DECKGL_FILTER_COLOR': {injection: 'color.a += 0.25;', order: 0}}},
    {inject: {'fs:DECKGL_FILTER_COLOR': 'color.a = 1.0;'}}
  );
  // TripsLayer adds its fade plugin after super.getShaders() merges the extensions.
  const plugins = resolveShaderPlugins(
    [{name: 'trip-fade', injections: {'glsl:fs:DECKGL_FILTER_COLOR': 'color.a *= 0.5;'}}],
    'glsl'
  );
  const {fs} = getShaderAssembler('glsl').assembleGLSLShaderPair({
    platformInfo: {type: 'webgl', shaderLanguage: 'glsl', shaderLanguageVersion: 300, gpu: ''},
    vs: '#version 300 es\nvoid main() { gl_Position = vec4(0.0); }',
    fs: '#version 300 es\nprecision highp float;\nout vec4 color;\nvoid main() { DECKGL_FILTER_COLOR(color, geometry); }',
    modules: [],
    inject: shaders.inject,
    pluginInjections: plugins.injections
  });

  const fade = fs.indexOf('color.a *= 0.5;');
  const first = fs.indexOf('color.a += 0.25;');
  expect(fade).toBeGreaterThanOrEqual(0);
  expect(first).toBeGreaterThan(fade);
  expect(fs.indexOf('color.a = 1.0;')).toBeGreaterThan(first);
});
