// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {testLayerAsync} from '@deck.gl/test-utils/vitest';
import {PathLayer} from '@deck.gl/layers';

const row = (x: number) => ({path: [x, 0, 0, x, 1, 0]});
const binary = (size: 2 | 3, ...xs: number[]) => ({
  length: xs.length,
  startIndices: new Uint32Array([0, ...xs.map((_, i) => (i + 1) * 2)]),
  attributes: {
    getPath: {
      value: new Float64Array(xs.flatMap(x => (size === 3 ? [x, 0, 0, x, 1, 0] : [x, 0, x, 1]))),
      size
    }
  }
});

/** The high parts of the x coordinates that the shader reads for the first vertex of each path. */
async function getStartX(layer: PathLayer): Promise<number[]> {
  const attributes = layer.getAttributeManager()!.getAttributes();
  const attribute = Object.values(attributes).find(
    a => a.settings.shaderAttributes?.instanceStartPositions
  )! as any;
  const layout = attribute.getBufferLayout();
  const start = layout.attributes.find((a: any) => a.attribute === 'instanceStartPositions');
  const bytes = await attribute.getBuffer().readAsync();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const starts = (layer.state as any).pathTesselator.vertexStarts;
  return [0, 1].map(i =>
    view.getFloat32(starts[i] * layout.byteStride + (start.byteOffset || 0), true)
  );
}

test.each([2, 3] as const)('a partial update after binary paths of size %i', async size => {
  const seen: number[][] = [];
  const onAfterUpdate = async ({layer}: any) => void seen.push(await getStartX(layer));
  const data = binary(size, 3, 4);
  await testLayerAsync({
    Layer: PathLayer,
    onError: error => {
      throw error;
    },
    testCases: [
      {
        props: {getPath: (d: any) => d.path, _pathType: 'open', data: [row(1), row(2)]},
        onAfterUpdate
      },
      {updateProps: {data}, onAfterUpdate},
      {
        updateProps: {
          // The second path has one more point.
          data: [row(3), {path: [5, 0, 0, 5, 1, 0, 5, 2, 0]}],
          _dataDiff: () => [{startRow: 1, endRow: 2}]
        },
        onAfterUpdate
      }
    ]
  } as any);
  expect(seen).toEqual([
    [1, 2],
    [3, 4],
    [3, 5]
  ]);
  // The layer must not write to the index array of the user.
  expect([...data.startIndices]).toEqual([0, 2, 4]);
});
