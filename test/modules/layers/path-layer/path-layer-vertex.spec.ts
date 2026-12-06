// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';

// import {COORDINATE_SYSTEM, Viewport, WebMercatorViewport} from 'deck.gl';
import {device} from '@deck.gl/test-utils/vitest';
import {picking, project32} from '@deck.gl/core';
import {Buffer} from '@luma.gl/core';
import {BufferTransform} from '@luma.gl/engine';
import VS from '../../../../modules/layers/src/path-layer/path-layer-vertex.glsl';

test('path-layer-vertex#flipIfTrue', async () => {
  if (!BufferTransform.isSupported(device)) {
    console.log('BufferTransform not supported skipping the test');
    return;
  }

  const inject = {
    'vs:#decl': `
in float inFlag;
out float result;
`,
    'vs:#main-start': '  if (true) { result = flipIfTrue(bool(inFlag)); } else {\n',
    'vs:#main-end': '  }\n'
  };
  const inFlag = device.createBuffer({data: Float32Array([0, 1])});
  const output = device.createBuffer({byteLength: 8, usage: Buffer.COPY_SRC | Buffer.VERTEX});
  const transform = new BufferTransform(device, {
    vs: VS,
    modules: [picking, project32],
    inject,
    outputs: ['result'],
    bufferLayout: [{name: 'inFlag', format: 'float32'}],
    vertexCount: 2
  });
  try {
    transform.run({inputBuffers: {inFlag}, outputBuffers: {result: output}});
    const result = await output.readAsync();
    expect(Array.from(new Float32Array(result.buffer, result.byteOffset, 2))).toEqual([1, -1]);
  } finally {
    transform.destroy();
    inFlag.destroy();
    output.destroy();
  }
});
