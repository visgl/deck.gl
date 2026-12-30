// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {ScatterplotLayer} from '@deck.gl/layers';
import {device, testLayerAsync} from '@deck.gl/test-utils/vitest';

/** One point and its RGB color. */
type Point = {position: [number, number, number]; color: [number, number, number]};

test('ScatterplotLayer keeps every color when binary RGB changes to rows with _dataDiff', async () => {
  const rows: Point[] = [0, 1, 2, 3].map(index => ({
    position: [index, 0, 0],
    color: [10 * index + 1, 10 * index + 2, 10 * index + 3]
  }));
  // The spare rows make the buffer large enough to be reused for RGBA colors
  const colors = new Uint8Array(24);
  colors.set(rows.flatMap(row => row.color));
  let uploaded: number[] = [];

  await testLayerAsync({
    Layer: ScatterplotLayer<Point>,
    device,
    draw: false,
    testCases: [
      {
        title: 'Binary RGB colors',
        props: {
          data: {
            length: rows.length,
            attributes: {
              getPosition: {value: new Float32Array(rows.flatMap(row => row.position)), size: 3},
              getFillColor: {value: colors, size: 3, type: 'unorm8'}
            }
          },
          getPosition: row => row.position,
          getFillColor: row => row.color
        }
      },
      {
        title: 'Rows with one changed row',
        updateProps: {data: rows, _dataDiff: () => [{startRow: 1, endRow: 2}]},
        onAfterUpdate: async ({layer}) => {
          const {instanceFillColors} = layer.getAttributeManager()!.attributes;
          const bytes = await instanceFillColors.getBuffer()!.readAsync(0, 16);
          uploaded = Array.from(new Uint8Array(bytes.buffer, bytes.byteOffset, 16));
        }
      }
    ]
  });
  expect(uploaded).toEqual(rows.flatMap(row => [...row.color, 255]));
});
