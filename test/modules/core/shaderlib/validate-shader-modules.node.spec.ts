// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import type {PlatformInfo, ShaderModule} from '@luma.gl/shaders';
import {GLSLShaderAssembler, WGSLShaderAssembler} from '@luma.gl/shaders';
import {assert, getShaderAssembler} from '@deck.gl/core';

/** Assemble a minimal shader with deck.gl's shared assembler for a language. */
function assembleShader(language: 'glsl' | 'wgsl', modules: ShaderModule[]) {
  const shaderAssembler = getShaderAssembler(language);
  const platformInfo: PlatformInfo = {
    type: language === 'wgsl' ? 'webgpu' : 'webgl',
    shaderLanguage: language,
    shaderLanguageVersion: 300,
    gpu: 'unknown',
    features: new Set()
  };
  if (language === 'wgsl') {
    assert(shaderAssembler instanceof WGSLShaderAssembler);
    const source = '@compute @workgroup_size(1) fn main() {}';
    return shaderAssembler.assembleWGSLShader({platformInfo, source, modules});
  }
  assert(shaderAssembler instanceof GLSLShaderAssembler);
  const vs = '#version 300 es\nvoid main() { gl_Position = vec4(0.0); }';
  const fs = '#version 300 es\nvoid main() {}';
  return shaderAssembler.assembleGLSLShaderPair({platformInfo, vs, fs, modules});
}

/** Return a module with the `inject` field that deck.gl 9 modules could have. */
function makeModule(name: string, inject: unknown): ShaderModule {
  return {name, inject} as ShaderModule;
}

test.each(['glsl', 'wgsl'] as const)('%s assembly accepts an undefined inject field', language => {
  expect(() => assembleShader(language, [makeModule('offset', undefined)])).not.toThrow();
});

test.each(['glsl', 'wgsl'] as const)(
  '%s assembly rejects removed injections in default modules',
  language => {
    const inject = {'vs:DECKGL_FILTER_GL_POSITION': 'position.x += 0.01;'};
    const defaultModule: ShaderModule = {
      name: 'defaultModule',
      dependencies: [makeModule('legacyDependency', inject)]
    };
    const shaderAssembler = getShaderAssembler(language);
    shaderAssembler.addDefaultModule(defaultModule);
    try {
      expect(() => assembleShader(language, [makeModule('legacyModule', inject)])).toThrow(
        'on shader modules "legacyModule", "legacyDependency" to ShaderPlugin descriptors'
      );
      expect(() => assembleShader(language, [])).toThrow('on shader module "legacyDependency"');
    } finally {
      shaderAssembler.removeDefaultModule(defaultModule);
    }
  }
);
