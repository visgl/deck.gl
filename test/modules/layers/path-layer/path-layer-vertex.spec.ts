// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {device, testLayerAsync} from '@deck.gl/test-utils/vitest';
import {PathLayer} from '@deck.gl/layers';
import {PATH_POSITION_PADDING} from '@deck.gl/layers/path-layer/path-tesselator';
import type {Buffer} from '@luma.gl/core';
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

webglTest('PathLayer uploads cleared neighbor padding on a finite partial update', async () => {
  const grownPath = Array.from({length: 8}, (_, index) => [index + 1, index + 1]);
  let initialBuffer: Buffer;
  let paddingOffset: number;
  let paddingByteLength: number;
  await testLayerAsync({
    Layer: PathLayer,
    onError: error => {
      throw error;
    },
    testCases: [
      {
        props: {
          data: [grownPath.slice(0, 2)],
          getPath: path => path,
          positionFormat: 'XY',
          _dataDiff: () => [{startRow: 0, endRow: 1}]
        }
      },
      {
        // The first buffer holds only the packed rows. After it grows once, it has room to grow
        // again without a new buffer.
        updateProps: {data: [grownPath.slice(0, 6)]},
        onAfterUpdate: ({layer}) => {
          const positions = layer.getAttributeManager()!.attributes.vertexPositions;
          initialBuffer = positions.getBuffer()!;
          const componentSize = (positions.value as Float32Array | Float64Array).BYTES_PER_ELEMENT;
          paddingOffset = positions.byteOffset + grownPath.length * 3 * componentSize;
          paddingByteLength = PATH_POSITION_PADDING * componentSize;
          expect(paddingOffset + paddingByteLength).toBeLessThanOrEqual(initialBuffer.byteLength);
          initialBuffer.write(new Uint8Array(paddingByteLength).fill(255), paddingOffset);
        }
      },
      {
        updateProps: {data: [grownPath]},
        onAfterUpdate: async ({layer}) => {
          const positions = layer.getAttributeManager()!.attributes.vertexPositions;
          expect(positions.getBuffer()).toBe(initialBuffer);
          const padding = await initialBuffer.readAsync(paddingOffset, paddingByteLength);
          expect(padding.every(byte => byte === 0)).toBe(true);
        }
      }
    ]
  });
});
