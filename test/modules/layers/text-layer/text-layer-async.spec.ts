// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {LayerManager, WebMercatorViewport} from '@deck.gl/core';
import {TextLayer} from '@deck.gl/layers';
import {NullDevice} from '@luma.gl/core/test-utils';

/** Keep the layer id and accessors stable when replacing the data. */
const textProps = {
  id: 'async-text',
  characterSet: 'oldnewsta',
  getPosition: [0, 0] as [number, number],
  getText: (text: string) => text
};

test.each(['array', 'promise'])('TextLayer clears %s data after an empty promise', async source => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new WebMercatorViewport()});
  try {
    const data = source === 'array' ? ['old'] : Promise.resolve(['old']);
    const initial = new TextLayer<string>({...textProps, data});
    manager.setLayers([initial]);
    await data;
    manager.updateLayers();
    expect(initial.getSubLayers()[0].getNumInstances()).toBe(3);

    const empty = Promise.resolve<string[]>([]);
    const current = new TextLayer<string>({...textProps, data: empty});
    manager.setLayers([current]);
    await empty;
    manager.updateLayers();
    expect(current.getNumInstances()).toBe(0);
    expect(current.getSubLayers()[0].getNumInstances()).toBe(0);
  } finally {
    manager.finalize();
    device.destroy();
  }
});

/** Let the test choose when the data arrives. */
function deferredText() {
  let resolve!: (data: string[]) => void;
  const promise = new Promise<string[]>(resolvePromise => {
    resolve = resolvePromise;
  });
  return {promise, resolve};
}

test('TextLayer ignores an older promise after newer data resolves', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new WebMercatorViewport()});
  const older = deferredText();
  const newer = Promise.resolve(['new']);
  try {
    manager.setLayers([new TextLayer<string>({...textProps, data: older.promise})]);
    const current = new TextLayer<string>({...textProps, data: newer});
    manager.setLayers([current]);
    await newer;
    manager.updateLayers();
    expect(current.getNumInstances()).toBe(3);
    older.resolve(['stale']);
    await older.promise;
    manager.updateLayers();
    expect(current.props.data).toEqual(['new']);
    expect(current.getNumInstances()).toBe(3);
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('TextLayer ignores data that resolves after removal', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new WebMercatorViewport()});
  const pending = deferredText();
  const onDataLoad = vi.fn();
  try {
    manager.setLayers([new TextLayer<string>({...textProps, data: pending.promise, onDataLoad})]);
    manager.setLayers([]);
    pending.resolve(['late']);
    await pending.promise;
    manager.updateLayers();
    expect(onDataLoad).not.toHaveBeenCalled();
    expect(manager.getLayers()).toHaveLength(0);
  } finally {
    manager.finalize();
    device.destroy();
  }
});
