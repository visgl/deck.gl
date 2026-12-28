// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {LayerManager, OrthographicViewport} from '@deck.gl/core';
import {BitmapLayer} from '@deck.gl/layers';
import {Timeline} from '@luma.gl/engine';
import {NullDevice} from '@luma.gl/core/test-utils';

test('BitmapLayer mesh reaches the final bounds of a transition', () => {
  const device = new NullDevice({});
  const timeline = new Timeline();
  const viewport = new OrthographicViewport({width: 100, height: 100});
  const layerManager = new LayerManager(device, {timeline, viewport});
  const errors: Error[] = [];
  layerManager.setProps({onError: error => errors.push(error)});
  const makeLayer = (bounds: [number, number, number, number]) =>
    new BitmapLayer({id: 'bitmap', bounds, transitions: {bounds: 1000}});
  /** Moves the time, then returns the right edge of the mesh. */
  const getRightEdge = (time: number) => {
    timeline.setTime(time);
    layerManager.updateLayers();
    const {positions} = layerManager.getLayers()[0].state.mesh as any;
    return Math.max(...positions);
  };
  try {
    layerManager.setLayers([makeLayer([0, 0, 1, 1])]);
    expect(getRightEdge(0)).toBe(1);
    layerManager.setLayers([makeLayer([0, 0, 3, 1])]);
    expect(getRightEdge(0), 'start').toBe(1);
    expect(getRightEdge(500), 'middle').toBeCloseTo(2, 5);
    expect(getRightEdge(1000), 'end').toBe(3);
    expect(errors).toEqual([]);
  } finally {
    layerManager.finalize();
    device.destroy();
  }
});
