// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {device} from '@deck.gl/test-utils/vitest';
import PostProcessEffect from '@deck.gl/core/effects/post-process-effect';
const webglTest = device.type === 'webgl' ? test : test.skip;

const fs = `\
vec4 testEffect_sampleColor(sampler2D texture, vec2 texSize, vec2 texCoord) {
  return vec4(0.5, 0.0, 0.0, 0.5);
}
`;

const uniforms = {};

const testModule = {
  name: 'testEffect',
  uniforms,
  fs,
  passes: [{sampler: true}]
};

test('PostProcessEffect#constructor', () => {
  const effect = new PostProcessEffect(testModule);

  expect(effect, 'post-processing effect created').toBeTruthy();
});

webglTest.each([{sampler: true}, {action: 'sample' as const}])(
  'PostProcessEffect#postRender with %o',
  pass => {
    const effect = new PostProcessEffect({...testModule, passes: [pass]});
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
    const buffer2 = effect.postRender({
      inputBuffer,
      swapBuffer: outputBuffer,
      target: testFbo
    });
    expect(buffer2, 'post-processing effect rendered without throwing').toBeTruthy();
    expect(buffer2, 'post-processing effect rendered to target').toBe(testFbo);
    const [red, green, blue, alpha] = device.readPixelsToArrayWebGL(testFbo);
    expect(red).toBeGreaterThanOrEqual(127);
    expect(green).toBe(0);
    expect(blue).toBeGreaterThanOrEqual(127);
    expect(alpha).toBe(255);

    effect.cleanup();
    inputBuffer.destroy();
    outputBuffer.destroy();
    testFbo.colorAttachments[0].destroy();
    testFbo.destroy();
  }
);
