// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {WebMercatorViewport} from '@deck.gl/core';
import {tile2DDeckAdapter} from '@deck.gl/geo-layers';
import {Tileset2D} from '@loaders.gl/tiles/tileset-2d';
import {Tile2DView} from '../../../../modules/geo-layers/src/tileset-2d/tile-2d-view';

const CURRENT = new WebMercatorViewport({
  width: 256,
  height: 256,
  longitude: 0,
  latitude: 0,
  zoom: 3
});
const TARGET = new WebMercatorViewport({
  width: 256,
  height: 256,
  longitude: 40,
  latitude: 20,
  zoom: 6
});

type Request = {id: string; signal?: AbortSignal; resolve: () => void};

/** A tileset whose loads stay pending until the test resolves them. */
function makeTileset(opts: Record<string, any> = {}) {
  const requests: Request[] = [];
  const tileset = new Tileset2D({
    adapter: tile2DDeckAdapter,
    getTileData: ({id, signal}) =>
      new Promise<any>(resolve => {
        requests.push({id, signal, resolve: () => resolve({byteLength: 1})});
      }),
    ...opts
  });
  return {tileset, requests};
}

function getIds(tileset: Tileset2D, viewport: WebMercatorViewport): string[] {
  return tileset
    .getTileIndices({
      viewState: viewport,
      zRange: null,
      maxZoom: tileset.maxZoom,
      minZoom: tileset.minZoom
    })
    .map(index => tileset.getTileId(index));
}

const ids = (tiles: readonly {id: string}[] | null) => (tiles || []).map(tile => tile.id).sort();

async function settle() {
  await new Promise(resolve => setTimeout(resolve, 10));
}

test('Tileset2D preload: view requests the target tiles first without selecting them', async () => {
  const {tileset, requests} = makeTileset({maxRequests: 1});
  const view = new Tile2DView(tileset);
  const targetIds = getIds(tileset, TARGET);
  const currentIds = getIds(tileset, CURRENT);
  expect(
    targetIds.some(id => currentIds.includes(id)),
    'disjoint sets'
  ).toBe(false);

  view.update(CURRENT, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
  await settle();

  expect(
    requests.map(r => r.id),
    'one slot, given to the first target tile'
  ).toEqual([targetIds[0]]);
  expect(ids(view.selectedTiles), 'selection is the current view').toEqual([...currentIds].sort());
  for (const tile of tileset.tiles.filter(t => targetIds.includes(t.id))) {
    expect(tileset.selectedTiles.includes(tile), `${tile.id} not selected`).toBe(false);
    expect(view.isTileVisible(tile), `${tile.id} not visible`).toBe(false);
  }

  // The preload set drains before the selected tiles, in index order.
  for (let i = 0; i < targetIds.length + currentIds.length; i++) {
    requests[i].resolve();
    await settle();
  }
  expect(requests.map(r => r.id)).toEqual([...targetIds, ...currentIds]);
  view.finalize();
});

test('Tileset2D preload: view requests destination, selected, then coverage tiles', async () => {
  const {tileset, requests} = makeTileset({maxRequests: 1});
  const view = new Tile2DView(tileset);
  const targetIds = getIds(tileset, TARGET);
  const currentIds = getIds(tileset, CURRENT);
  view.update(CURRENT, {
    lodStrategy: 'coverage',
    zRange: null,
    modelMatrix: null,
    preloadViewport: TARGET
  });
  const coverageIds = tileset.tiles
    .map(tile => tile.id)
    .filter(id => !targetIds.includes(id) && !currentIds.includes(id));
  expect(coverageIds.length).toBeGreaterThan(0);
  const total = targetIds.length + currentIds.length + coverageIds.length;
  for (let i = 0; i < total; i++) {
    await vi.waitFor(() => expect(requests.length).toBeGreaterThan(i));
    requests[i].resolve();
  }
  const loaded = requests.map(request => request.id);
  expect(loaded.slice(0, targetIds.length)).toEqual(targetIds);
  expect(loaded.slice(targetIds.length, targetIds.length + currentIds.length).sort()).toEqual(
    currentIds.sort()
  );
  expect(loaded.slice(-coverageIds.length).sort()).toEqual(coverageIds.sort());
  view.finalize();
  tileset.finalize();
});

test('Tileset2D preload: without a preload viewport the selected tiles load first', async () => {
  const {tileset, requests} = makeTileset({maxRequests: 1});
  new Tile2DView(tileset).update(CURRENT, {zRange: null, modelMatrix: null});
  await settle();
  expect(getIds(tileset, CURRENT)).toContain(requests[0].id);
  expect(tileset.tiles.length, 'no target tiles in the cache').toBe(
    getIds(tileset, CURRENT).length
  );
});

test('Tileset2D preload: the set is capped by the tile-count limit of the cache', () => {
  const {tileset: probe} = makeTileset();
  const currentIds = getIds(probe, CURRENT);
  const targetIds = getIds(probe, TARGET);
  expect(targetIds.length).toBeGreaterThan(1);

  const maxCacheSize = currentIds.length + 1;
  const {tileset} = makeTileset({maxCacheSize});
  const view = new Tile2DView(tileset);
  view.update(CURRENT, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
  const cached = tileset.tiles.map(tile => tile.id);
  expect(
    targetIds.filter(id => cached.includes(id)),
    'first target tile only'
  ).toEqual(targetIds.slice(0, 1));
  expect(tileset.tiles.length).toBe(maxCacheSize);
});

test('Tileset2D preload: queued and loading preload tiles are not aborted', async () => {
  const {tileset, requests} = makeTileset({maxRequests: 2});
  const view = new Tile2DView(tileset);
  view.update(CURRENT, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
  await settle();
  const targetIds = getIds(tileset, TARGET);
  expect(requests.map(r => r.id)).toEqual(targetIds.slice(0, 2));

  // Move the current view: more selected tiles than slots, so pruning runs.
  const moved = new WebMercatorViewport({...CURRENT, longitude: -60});
  view.update(moved, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
  await settle();
  expect(
    requests.some(r => r.signal?.aborted),
    'no preload request aborted'
  ).toBe(false);
  for (const tile of tileset.tiles.filter(t => targetIds.includes(t.id))) {
    expect(tile.contentState === 'loading' || tile.isSettled, `${tile.id} still requested`).toBe(
      true
    );
  }
});

test('Tileset2D preload: loaded preload tiles survive eviction until the set clears', async () => {
  const unloaded: string[] = [];
  const {tileset, requests} = makeTileset({
    maxCacheSize: 8,
    onTileUnload: tile => unloaded.push(tile.id)
  });
  const targetIds = getIds(tileset, TARGET);
  const firstVisitIds = getIds(tileset, new WebMercatorViewport({...CURRENT, longitude: -120}));
  const view = new Tile2DView(tileset);
  view.update(CURRENT, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
  await settle();
  requests.forEach(r => r.resolve());
  await settle();

  // Visit other places; each visit adds new selected tiles and overflows the cache.
  for (const longitude of [-120, -60, 100, 150]) {
    const viewport = new WebMercatorViewport({...CURRENT, longitude});
    view.update(viewport, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
    await settle();
    requests.forEach(r => r.resolve());
    await settle();
  }
  const cached = () => tileset.tiles.map(tile => tile.id);
  expect(
    firstVisitIds.every(id => unloaded.includes(id)),
    'eviction ran'
  ).toBe(true);
  expect(
    targetIds.filter(id => unloaded.includes(id)),
    'no target tile evicted'
  ).toEqual([]);
  expect(
    targetIds.every(id => cached().includes(id)),
    'target tiles kept'
  ).toBe(true);

  // Interrupt: the preload set clears and the target tiles become ordinary unused tiles.
  for (const longitude of [-150, -90, 60, 120, -30, 30]) {
    const viewport = new WebMercatorViewport({...CURRENT, longitude});
    view.update(viewport, {zRange: null, modelMatrix: null, preloadViewport: null});
    await settle();
    requests.forEach(r => r.resolve());
    await settle();
  }
  expect(
    targetIds.every(id => unloaded.includes(id)),
    'target tiles evicted'
  ).toBe(true);
  expect(targetIds.some(id => cached().includes(id))).toBe(false);
});

test('Tileset2D preload: a cleared set cancels the queued preload requests', async () => {
  const {tileset, requests} = makeTileset({maxRequests: 1});
  const targetIds = getIds(tileset, TARGET);
  const currentIds = getIds(tileset, CURRENT);
  const view = new Tile2DView(tileset);
  view.update(CURRENT, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
  await settle();
  expect(requests.map(r => r.id)).toEqual([targetIds[0]]);

  view.update(CURRENT, {zRange: null, modelMatrix: null, preloadViewport: null});
  await settle();
  requests[0].resolve();
  await vi.waitFor(() => expect(requests.length).toBeGreaterThan(1));
  for (let i = 1; i <= currentIds.length; i++) {
    await vi.waitFor(() => expect(requests.length).toBeGreaterThan(i));
    requests[i].resolve();
  }
  await settle();
  expect(
    requests.slice(1).map(r => r.id),
    'only the selected tiles load after the clear'
  ).toEqual(currentIds);
  const queued = tileset.tiles.filter(t => targetIds.slice(1).includes(t.id));
  expect(
    queued.every(tile => !tile.isSettled),
    'queued preload tiles never loaded'
  ).toBe(true);
});

test('Tileset2D preload: visible placeholders do not push preload tiles out of the cache', async () => {
  const zoomed = new WebMercatorViewport({...CURRENT, zoom: 4});
  const {tileset: probe} = makeTileset();
  const currentIds = getIds(probe, CURRENT);
  const zoomedIds = getIds(probe, zoomed);
  const targetIds = getIds(probe, TARGET);
  expect(targetIds.length).toBeGreaterThan(1);
  // Room for the selected tiles, their placeholders and one preload tile.
  const maxCacheSize = zoomedIds.length + currentIds.length + 1;
  const unloaded: string[] = [];
  const {tileset, requests} = makeTileset({
    maxCacheSize,
    refinementStrategy: 'best-available',
    onTileUnload: tile => unloaded.push(tile.id)
  });
  const view = new Tile2DView(tileset);
  view.update(CURRENT, {zRange: null, modelMatrix: null});
  await settle();
  requests.forEach(r => r.resolve());
  await settle();

  // Zoom in: the new tiles are not loaded, so the loaded parents stay visible as placeholders.
  view.update(zoomed, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
  await settle();
  const placeholders = tileset.tiles.filter(
    t => view.isTileVisible(t) && currentIds.includes(t.id)
  );
  expect(placeholders.length, 'placeholders exist').toBe(currentIds.length);

  expect(
    targetIds.filter(id => unloaded.includes(id)),
    'no preload tile evicted'
  ).toEqual([]);
  expect(
    requests.filter(r => r.signal?.aborted).map(r => r.id),
    'no request aborted'
  ).toEqual([]);
  expect(
    targetIds.filter(id => tileset.tiles.some(t => t.id === id)),
    'the preload set shrinks to the best tile'
  ).toEqual(targetIds.slice(0, 1));
  expect(tileset.tiles.length).toBeLessThanOrEqual(maxCacheSize);
});

test('Tileset2D preload: a second consumer does not evict the preload tiles of the first', async () => {
  const other = new WebMercatorViewport({...TARGET, longitude: -40});
  const {tileset: probe} = makeTileset();
  const currentIds = getIds(probe, CURRENT);
  const targetIds = getIds(probe, TARGET);
  const otherIds = getIds(probe, other);
  expect(otherIds.some(id => targetIds.includes(id) || currentIds.includes(id))).toBe(false);

  const unloaded: string[] = [];
  const {tileset, requests} = makeTileset({
    maxCacheSize: currentIds.length + targetIds.length,
    onTileUnload: tile => unloaded.push(tile.id)
  });
  const first = new Tile2DView(tileset);
  const second = new Tile2DView(tileset);
  first.update(CURRENT, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
  second.update(CURRENT, {zRange: null, modelMatrix: null, preloadViewport: other});
  await settle();

  expect(
    requests.filter(r => r.signal?.aborted).map(r => r.id),
    'no preload request aborted'
  ).toEqual([]);
  expect(
    targetIds.filter(id => unloaded.includes(id)),
    'first consumer keeps its preload tiles'
  ).toEqual([]);
  expect(
    targetIds.every(id => tileset.tiles.some(t => t.id === id)),
    'first preload set cached'
  ).toBe(true);
  expect(
    otherIds.filter(id => tileset.tiles.some(t => t.id === id)),
    'no room for the second preload set'
  ).toEqual([]);
  first.finalize();
  second.finalize();
});

test('Tileset2D preload: the preload set shrinks, best tiles first, when other views need the cache', async () => {
  const other = new WebMercatorViewport({...TARGET, longitude: -40});
  const {tileset: probe} = makeTileset();
  const currentIds = getIds(probe, CURRENT);
  const targetIds = getIds(probe, TARGET);
  const otherIds = getIds(probe, other);
  expect(targetIds.length).toBeGreaterThan(1);

  // Room for both views' selected tiles and one preload tile.
  const maxCacheSize = currentIds.length + otherIds.length + 1;
  const {tileset} = makeTileset({maxCacheSize});
  const first = new Tile2DView(tileset);
  const second = new Tile2DView(tileset);
  first.update(CURRENT, {zRange: null, modelMatrix: null, preloadViewport: TARGET});
  expect(
    targetIds.every(id => tileset.tiles.some(t => t.id === id)),
    'room for the whole set at first'
  ).toBe(true);

  second.update(other, {zRange: null, modelMatrix: null});
  await settle();
  const cached = tileset.tiles.map(tile => tile.id);
  expect(
    otherIds.every(id => cached.includes(id)),
    'the selected tiles of the second view are kept'
  ).toBe(true);
  expect(
    targetIds.filter(id => cached.includes(id)),
    'the best preload tile is kept'
  ).toEqual(targetIds.slice(0, 1));
  expect(tileset.tiles.length).toBeLessThanOrEqual(maxCacheSize);
  first.finalize();
  second.finalize();
});

test('Tileset2D preload: best-available shows a loaded preload tile as a placeholder', async () => {
  // Zoom in: the target tiles are descendants of the selected tiles.
  const current = new WebMercatorViewport({
    width: 256,
    height: 256,
    longitude: 0,
    latitude: 0,
    zoom: 2
  });
  const target = new WebMercatorViewport({
    width: 256,
    height: 256,
    longitude: 5,
    latitude: 5,
    zoom: 4
  });
  for (const refinementStrategy of ['best-available', 'no-overlap'] as const) {
    const {tileset, requests} = makeTileset({maxRequests: 1, refinementStrategy});
    const targetIds = getIds(tileset, target);
    const view = new Tile2DView(tileset);
    view.update(current, {zRange: null, modelMatrix: null, preloadViewport: target});
    await settle();
    // Load only the preload tiles. The selected tiles stay pending.
    for (let i = 0; i < targetIds.length; i++) {
      requests[i].resolve();
      await settle();
    }
    view.update(current, {zRange: null, modelMatrix: null, preloadViewport: target});
    const visible = tileset.tiles.filter(
      tile => targetIds.includes(tile.id) && view.isTileVisible(tile)
    );
    expect(
      view.selectedTiles!.every(tile => !tile.isSettled),
      refinementStrategy
    ).toBe(true);
    expect(visible.length, refinementStrategy).toBeGreaterThan(0);
    expect(
      visible.every(tile => !tileset.selectedTiles.includes(tile)),
      refinementStrategy
    ).toBe(true);
  }
});

test('preloads respect byte budgets and leave room for coverage requests', () => {
  const {tileset: probe} = makeTileset({});
  const view = new Tile2DView(probe);
  view.update(CURRENT, {lodStrategy: 'coverage', zRange: null, modelMatrix: null});
  const retained = ids(probe.tiles);
  for (const budget of [{maxCacheSize: retained.length}, {maxCacheByteSize: 128}]) {
    const {tileset} = makeTileset({...budget});
    const consumer = new Tile2DView(tileset);
    consumer.update(CURRENT, {
      lodStrategy: 'coverage',
      zRange: null,
      modelMatrix: null,
      preloadViewport: TARGET
    });
    // Before a payload size is known loaders.gl permits one probe within a byte budget.
    const expected =
      'maxCacheByteSize' in budget ? [...retained, getIds(tileset, TARGET)[0]].sort() : retained;
    expect(ids(tileset.tiles)).toEqual(expected);
    consumer.finalize();
    tileset.finalize();
  }
  view.finalize();
  probe.finalize();
});

test('evicted coverage from a stationary consumer leaves space for another view to preload', () => {
  const {tileset} = makeTileset({maxCacheSize: 1});
  const stationary = Symbol('stationary');
  const moving = Symbol('moving');
  tileset.attachConsumer(stationary);
  tileset.attachConsumer(moving);
  tileset.getTileIndices({
    viewState: CURRENT,
    zRange: null,
    minZoom: undefined,
    maxZoom: undefined
  });
  const coverage = tileset.getTile({x: 0, y: 0, z: 1}, true);
  const selected = tileset.getTile({x: 1, y: 0, z: 1}, true);
  tileset.updateConsumer(stationary, [selected], [], {coverageTiles: new Map([[coverage, 0]])});
  expect(tileset.tiles).toEqual([selected]);
  tileset.setOptions({maxCacheSize: 2});
  const target = {x: 1, y: 1, z: 1};
  tileset.updateConsumer(moving, [], [], {preloadIndices: [target]});
  expect(tileset.tiles.map(tile => tile.id)).toContain(tileset.getTileId(target));
  tileset.finalize();
});
