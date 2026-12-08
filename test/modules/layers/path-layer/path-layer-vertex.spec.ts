// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {device} from '@deck.gl/test-utils/vitest';
import {BufferTransform} from '@luma.gl/engine';
import pathVertexShader from '../../../../modules/layers/src/path-layer/path-layer-vertex.glsl';

const webglTest = BufferTransform.isSupported(device) ? test : test.skip;

webglTest('path-layer-vertex#flipIfTrue', () => {
  const helper = pathVertexShader.match(/float flipIfTrue\(bool flag\) \{[\s\S]*?\n\}/)?.[0];
  expect(helper).toBeDefined();

  const inFlag = device.createBuffer({data: new Float32Array([0, 1])});
  const output = device.createBuffer({byteLength: 2 * Float32Array.BYTES_PER_ELEMENT});
  const transform = new BufferTransform(device, {
    vs: `#version 300 es
${helper}
in float inFlag;
out float result;
void main() {
  result = flipIfTrue(bool(inFlag));
  gl_Position = vec4(0.0);
}
`,
    outputs: ['result'],
    bufferLayout: [{name: 'inFlag', format: 'float32'}]
  });

  try {
    transform.model.setVertexCount(2);
    transform.run({inputBuffers: {inFlag}, outputBuffers: {result: output}});
    expect(Array.from(new Float32Array(output.readSyncWebGL().buffer))).toEqual([1, -1]);
  } finally {
    transform.destroy();
    inFlag.destroy();
    output.destroy();
  }
});
