// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {WebMercatorViewport} from '@deck.gl/core';
import {Tileset2D, type Tileset2DRequestScheduler} from '@deck.gl/geo-layers';

const VIEWPORT = new WebMercatorViewport({
  width: 256,
  height: 256,
  longitude: 0,
  latitude: 0,
  zoom: 2
});

/** A scheduler that records the tiles it is asked about and gives each one a slot at once. */
function makeScheduler() {
  const tileIds: string[] = [];
  const scheduler: Tileset2DRequestScheduler = {
    scheduleRequest: async tile => {
      tileIds.push((tile as {id: string}).id);
      return {done: () => {}};
    }
  };
  return {scheduler, tileIds};
}

test('Tileset2D requests tiles through the requestScheduler option', async () => {
  const {scheduler, tileIds} = makeScheduler();
  const getTileData = vi.fn(() => []);
  const tileset = new Tileset2D({getTileData, requestScheduler: scheduler});

  tileset.update(VIEWPORT, {zRange: null, modelMatrix: null});
  await vi.waitFor(() => expect(tileset.isLoaded).toBe(true));

  const selectedIds = tileset.selectedTiles!.map(tile => tile.id).sort();
  expect(selectedIds.length).toBeGreaterThan(0);
  expect([...tileIds].sort()).toEqual(selectedIds);
  expect(getTileData).toHaveBeenCalledTimes(selectedIds.length);
  tileset.finalize();
});

test('Tileset2D uses a requestScheduler that setOptions sets later', async () => {
  const {scheduler, tileIds} = makeScheduler();
  const tileset = new Tileset2D({getTileData: () => []});
  tileset.setOptions({requestScheduler: scheduler});

  tileset.update(VIEWPORT, {zRange: null, modelMatrix: null});
  await vi.waitFor(() => expect(tileset.isLoaded).toBe(true));

  expect(tileIds.length).toBe(tileset.selectedTiles!.length);
  tileset.finalize();
});

test('Tileset2D keeps the requestScheduler when maxRequests or debounceTime changes', async () => {
  const {scheduler, tileIds} = makeScheduler();
  const tileset = new Tileset2D({getTileData: () => [], requestScheduler: scheduler});
  tileset.setOptions({maxRequests: 2, debounceTime: 10});

  tileset.update(VIEWPORT, {zRange: null, modelMatrix: null});
  await vi.waitFor(() => expect(tileset.isLoaded).toBe(true));

  expect(tileIds.length).toBe(tileset.selectedTiles!.length);
  tileset.finalize();
});
