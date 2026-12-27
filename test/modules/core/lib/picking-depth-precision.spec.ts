// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {Deck, MapView} from '@deck.gl/core';
import {SolidPolygonLayer} from '@deck.gl/layers';

/** Width and height of the test canvas in CSS pixels. */
const SIZE = 100;
/** Longitude and latitude of the view center. */
const CENTER = [-122.4, 37.75];
/** Color of each layer on the screen. */
const COLORS: Record<string, [number, number, number]> = {
  roof: [255, 0, 0],
  ground: [0, 0, 255]
};

/** Returns a layer with a flat square that covers the view. */
function makeSquareLayer(id: string, altitude: number) {
  const [x, y] = CENTER;
  return new SolidPolygonLayer({
    id,
    data: [0],
    pickable: true,
    getFillColor: COLORS[id],
    getPolygon: () => [
      [x - 1, y - 1, altitude],
      [x + 1, y - 1, altitude],
      [x + 1, y + 1, altitude],
      [x - 1, y + 1, altitude]
    ]
  });
}

for (const type of ['webgl', 'webgpu'] as const) {
  // Deck moves each layer nearer by 100 depth steps for each layer index. With large steps, the
  // hidden layer comes in front of the visible layer.
  test(`picking#selects the layer that is visible on ${type}`, async ({skip}) => {
    if (type === 'webgpu' && !(await getWebGPUTestDevice())) return skip();
    const copy = new OffscreenCanvas(SIZE, SIZE).getContext('2d')!;
    let screenColor: number[] = [];
    const deck = new Deck({
      width: SIZE,
      height: SIZE,
      useDevicePixels: false,
      deviceProps: {type, adapters: [type === 'webgpu' ? webgpuAdapter : webgl2Adapter]},
      views: new MapView(),
      viewState: {longitude: CENTER[0], latitude: CENTER[1], zoom: 10, pitch: 0},
      layers: [makeSquareLayer('roof', 100), makeSquareLayer('ground', 0)],
      onAfterRender: () => {
        // A WebGPU canvas has its picture only until the end of the task.
        copy.drawImage(deck.getCanvas()!, 0, 0);
        screenColor = [...copy.getImageData(SIZE / 2, SIZE / 2, 1, 1).data];
      }
    });
    try {
      const point = {x: SIZE / 2, y: SIZE / 2};
      await expect
        .poll(async () => deck.isInitialized && (await deck.pickObjectAsync(point)), {
          timeout: 10000
        })
        .toBeTruthy();
      await expect.poll(() => screenColor, 'visible color').toEqual([...COLORS.roof, 255]);
      expect((await deck.pickObjectAsync(point))!.layer!.id, 'color pick').toBe('roof');

      const info = (await deck.pickObjectAsync({...point, unproject3D: true}))!;
      expect(info.layer!.id, 'color pick before a depth pick').toBe('roof');
      expect(Math.abs(info.coordinate![2] - 100), 'height of the depth pick').toBeLessThan(2);
    } finally {
      // @ts-expect-error protected member
      const ownedDevice = deck.device;
      deck.finalize();
      ownedDevice?.destroy();
    }
  });
}
