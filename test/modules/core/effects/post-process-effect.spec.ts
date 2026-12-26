// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import type {EffectDefinition} from '@luma.gl/engine';
import {device} from '@deck.gl/test-utils/vitest';
import PostProcessEffect from '@deck.gl/core/effects/post-process-effect';
const webglTest = device.type === 'webgl' ? test : test.skip;

const fs = `\
layout(std140) uniform testEffectUniforms {
  float opacity;
} testEffect;
uniform sampler2D colorTexture;

vec4 testEffect_sampleColor(sampler2D source, vec2 texSize, vec2 texCoord) {
  return texture(colorTexture, vec2(0.5)) * testEffect.opacity;
}
`;

const definition = {
  name: 'testEffect',
  resources: {intermediate: {}},
  passes: [
    {
      kind: 'sample',
      module: {
        name: 'testEffect',
        fs,
        bindingLayout: [{name: 'colorTexture', group: 0}],
        uniformTypes: {opacity: 'f32'}
      },
      output: 'intermediate'
    },
    {
      kind: 'filter',
      module: {
        name: 'copy',
        fs: 'vec4 copy_filterColor_ext(vec4 color, vec2 size, vec2 coord) { return color; }'
      },
      inputs: {sourceTexture: 'intermediate'}
    }
  ]
} satisfies EffectDefinition;

test('PostProcessEffect#constructor', () => {
  const effect = new PostProcessEffect(definition);

  expect(effect, 'post-processing effect created').toBeTruthy();
});

webglTest('PostProcessEffect#postRender blends a native effect over a target', () => {
  const colorTexture = device.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    data: new Uint8Array([255, 0, 0, 255])
  });
  const bindings = {colorTexture};
  const effect = new PostProcessEffect(definition, {
    uniforms: {testEffect: {opacity: 1}},
    bindings
  });
  effect.setup({device});
  effect.preRender();
  const inputBuffer = device.createFramebuffer({
    width: 1,
    height: 1,
    colorAttachments: ['rgba8unorm']
  });
  const outputBuffer = device.createFramebuffer({
    width: 1,
    height: 1,
    colorAttachments: ['rgba8unorm']
  });

  const buffer1 = effect.postRender({inputBuffer, swapBuffer: outputBuffer});

  expect(buffer1, 'post-processing effect rendered without throwing').toBeTruthy();
  expect(buffer1, 'post-processing effect buffer swapped').toBe(outputBuffer);

  const testFbo = device.createFramebuffer({
    width: 1,
    height: 1,
    colorAttachments: [device.createTexture({width: 1, height: 1})]
  });
  device.beginRenderPass({framebuffer: testFbo, clearColor: [0, 0, 1, 1]}).end();
  effect.setProps({uniforms: {testEffect: {opacity: 0.5}}, bindings});
  const buffer2 = effect.postRender({
    inputBuffer,
    swapBuffer: outputBuffer,
    framebuffer: testFbo
  });
  expect(buffer2, 'post-processing effect rendered without throwing').toBeTruthy();
  expect(buffer2, 'post-processing effect rendered to target').toBe(testFbo);
  const [red, green, blue, alpha] = device.readPixelsToArrayWebGL(testFbo);
  expect(red).toBeGreaterThanOrEqual(127);
  expect(green).toBe(0);
  expect(blue).toBeGreaterThanOrEqual(127);
  expect(alpha).toBe(255);

  effect.cleanup();
  colorTexture.destroy();
  inputBuffer.destroy();
  outputBuffer.destroy();
  testFbo.colorAttachments[0].destroy();
  testFbo.destroy();
});
