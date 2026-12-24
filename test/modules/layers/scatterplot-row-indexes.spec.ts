// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, OrthographicView} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {device} from '@deck.gl/test-utils/vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {expect, test} from 'vitest';

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`ScatterplotLayer updates picking when rowIndexes change on ${backend}`, async ({skip}) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) return skip();

    const parent = document.createElement('div');
    document.body.appendChild(parent);
    const errors: Error[] = [];
    const deck = new Deck({
      parent,
      device: testDevice,
      width: 128,
      height: 128,
      useDevicePixels: false,
      views: new OrthographicView(),
      initialViewState: {target: [0, 0, 0], zoom: 0},
      onError: error => errors.push(error)
    });

    async function pick(indexes?: number[]) {
      const points = [{position: [-32, 0]}, {position: [32, 0]}];
      const data = indexes
        ? Object.assign(points, {attributes: {rowIndexes: new Uint32Array(indexes)}})
        : points;
      const layer = new ScatterplotLayer({
        id: 'points',
        data,
        pickable: true,
        radiusUnits: 'pixels',
        getRadius: 10
      });
      deck.setProps({layers: [layer]});
      await expect.poll(() => layer.isLoaded).toBe(true);
      await expect.poll(() => layer.getModels()[0]?.pipeline.linkStatus).toBe('success');
      const left = await deck.pickObjectAsync({x: 32, y: 64});
      const right = await deck.pickObjectAsync({x: 96, y: 64});
      expect(errors).toEqual([]);
      return {indexes: [left?.index, right?.index], model: layer.getModels()[0]};
    }

    try {
      expect((await pick()).indexes).toEqual([0, 1]);
      const first = await pick([5, 7]);
      expect(first.indexes).toEqual([5, 7]);
      // A buffer with the same layout replaces only the values: the model stays.
      const replaced = await pick([8, 6]);
      expect(replaced.indexes).toEqual([8, 6]);
      expect(replaced.model === first.model).toBe(true);
      expect((await pick()).indexes).toEqual([0, 1]);
    } finally {
      deck.finalize();
      parent.remove();
    }
  });
}
