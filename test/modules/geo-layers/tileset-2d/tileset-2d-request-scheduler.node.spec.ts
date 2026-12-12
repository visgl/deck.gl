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

/** A scheduler that records the tiles and their priorities, and gives each tile a slot at once. */
function makeScheduler() {
  const tileIds: string[] = [];
  const priorities: number[] = [];
  const scheduler: Tileset2DRequestScheduler = {
    scheduleRequest: async (tile, getPriority) => {
      tileIds.push(tile.id);
      // The tileset needs the tile to compute its priority
      priorities.push(getPriority(tile));
      return {done: () => {}};
    }
  };
  return {scheduler, tileIds, priorities};
}

test('Tileset2D requests tiles through the _requestScheduler option', async () => {
  const {scheduler, tileIds, priorities} = makeScheduler();
  const getTileData = vi.fn(() => []);
  const tileset = new Tileset2D({getTileData, _requestScheduler: scheduler});

  tileset.update(VIEWPORT, {zRange: null, modelMatrix: null});
  await vi.waitFor(() => expect(tileset.isLoaded).toBe(true));

  const selectedIds = tileset.selectedTiles!.map(tile => tile.id).sort();
  expect(selectedIds.length).toBeGreaterThan(0);
  expect([...tileIds].sort()).toEqual(selectedIds);
  expect(getTileData).toHaveBeenCalledTimes(selectedIds.length);
  // getPriority needs the tile that the scheduler passes back, and returns a number for it
  expect(priorities.length).toBe(selectedIds.length);
  expect(priorities.every(priority => Number.isFinite(priority))).toBe(true);
  tileset.finalize();
});

test('Tileset2D uses a _requestScheduler that setOptions sets later', async () => {
  const {scheduler, tileIds} = makeScheduler();
  const tileset = new Tileset2D({getTileData: () => []});
  tileset.setOptions({_requestScheduler: scheduler});

  tileset.update(VIEWPORT, {zRange: null, modelMatrix: null});
  await vi.waitFor(() => expect(tileset.isLoaded).toBe(true));

  expect(tileIds.length).toBe(tileset.selectedTiles!.length);
  tileset.finalize();
});

test('Tileset2D keeps the _requestScheduler when maxRequests or debounceTime changes', async () => {
  const {scheduler, tileIds} = makeScheduler();
  const tileset = new Tileset2D({getTileData: () => [], _requestScheduler: scheduler});
  tileset.setOptions({maxRequests: 2, debounceTime: 10});

  tileset.update(VIEWPORT, {zRange: null, modelMatrix: null});
  await vi.waitFor(() => expect(tileset.isLoaded).toBe(true));

  expect(tileIds.length).toBe(tileset.selectedTiles!.length);
  tileset.finalize();
});

test('Tileset2D still uses a scheduler that replaces the private _requestScheduler field', async () => {
  // Applications that predate the option (tangram.gl) wrap the private field directly
  const {scheduler, tileIds} = makeScheduler();
  const tileset = new Tileset2D({getTileData: () => []});
  (tileset as unknown as {_requestScheduler: Tileset2DRequestScheduler})._requestScheduler =
    scheduler;

  tileset.update(VIEWPORT, {zRange: null, modelMatrix: null});
  await vi.waitFor(() => expect(tileset.isLoaded).toBe(true));

  expect(tileIds.length).toBe(tileset.selectedTiles!.length);
  tileset.finalize();
});
