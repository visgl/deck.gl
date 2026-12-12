// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {_Tile2DHeader as Tile2DHeader} from '@deck.gl/geo-layers';
import {RequestScheduler} from '@loaders.gl/core/loader-utils';

const getRequestPriority = tile => (tile.isSelected ? 1 : -1);

test('Tile2DHeader', async () => {
  let onTileLoadCalled = false;
  let onTileErrorCalled = false;
  const requestScheduler = new RequestScheduler({throttleRequests: false});

  let tile2d = new Tile2DHeader({});
  await tile2d.loadData({
    requestScheduler,
    getRequestPriority,
    getData: () => 'loaded data',
    onLoad: () => (onTileLoadCalled = true),
    onError: () => (onTileErrorCalled = true)
  });

  expect(tile2d.isLoaded, 'Tile is loaded').toBeTruthy();
  expect(onTileLoadCalled, 'invoked onLoad callback').toBeTruthy();
  expect(tile2d.data, 'data field is populated').toBe('loaded data');

  tile2d = new Tile2DHeader({});
  await tile2d.loadData({
    requestScheduler,
    getRequestPriority,
    getData: () => {
      throw new Error('getTileData error');
    },
    onLoad: () => (onTileLoadCalled = true),
    onError: () => (onTileErrorCalled = true)
  });
  expect(tile2d.isLoaded, 'Tile is loaded').toBeTruthy();
  expect(onTileErrorCalled, 'invoked onError callback').toBeTruthy();
});

test('Tile2DHeader#Cancel request if not selected', async () => {
  let tileRequestCount = 0;
  let onTileLoadCalled = 0;
  let onTileErrorCalled = 0;

  const requestScheduler = new RequestScheduler({throttleRequests: true, maxConcurrency: 1});
  const opts = {
    requestScheduler,
    getRequestPriority,
    getData: () => tileRequestCount++,
    onLoad: () => onTileLoadCalled++,
    onError: () => onTileErrorCalled++
  };

  const tile1 = new Tile2DHeader({});
  const tile2 = new Tile2DHeader({});
  tile1.isSelected = true;
  tile2.isSelected = false;

  // Await later so that request scheduler has both queued at the same time
  const loader1 = tile1.loadData(opts);
  const loader2 = tile2.loadData(opts);
  await loader1;
  await loader2;

  expect(tileRequestCount, 'One successful request').toBe(1);
  expect(tile1._isCancelled, 'First request was not cancelled').toBeFalsy();
  expect(tile2._isCancelled, 'Second request was cancelled').toBeTruthy();
  expect(onTileLoadCalled === 1 && onTileErrorCalled === 0, 'Callbacks invoked').toBeTruthy();
});

test('Tile2DHeader#request priority', async () => {
  const requestOrder: string[] = [];
  const requestScheduler = new RequestScheduler({throttleRequests: true, maxConcurrency: 1});
  const opts = {
    requestScheduler,
    getRequestPriority: tile => (tile.id === 'preferred' ? 0 : 10),
    getData: ({id}) => {
      requestOrder.push(id);
      return id;
    },
    onLoad: () => {},
    onError: () => {}
  };

  const edgeTile = new Tile2DHeader({});
  edgeTile.id = 'edge';
  edgeTile.isSelected = true;
  const preferredTile = new Tile2DHeader({});
  preferredTile.id = 'preferred';
  preferredTile.isSelected = true;

  const edgeLoader = edgeTile.loadData(opts);
  const preferredLoader = preferredTile.loadData(opts);
  await edgeLoader;
  await preferredLoader;

  expect(requestOrder, 'lower request priority values load first').toEqual(['preferred', 'edge']);
});

test('Tile2DHeader#abort', async () => {
  const requestScheduler = new RequestScheduler({throttleRequests: true, maxConcurrency: 1});
  let onTileLoadCalled = false;
  let onTileErrorCalled = false;

  const opts = {
    requestScheduler,
    getRequestPriority,
    getData: () => null,
    onLoad: () => (onTileLoadCalled = true),
    onError: () => (onTileErrorCalled = true)
  };
  const tile = new Tile2DHeader({});
  tile.isSelected = true;

  // Await later so that the abort could go off before the getTileData call.
  const loader = tile.loadData(opts);
  tile.abort();
  await loader;

  expect(onTileErrorCalled || onTileLoadCalled, 'Callbacks should not be invoked').toBeFalsy();
  expect(requestScheduler.requestMap.has(tile), 'Scheduler deletes tile on abort').toBeFalsy();
});

test('Tile2DHeader#reload', async () => {
  const requestScheduler = new RequestScheduler({throttleRequests: true, maxConcurrency: 2});
  const getTileData = (result, delay) =>
    new Promise(resolve => {
      /* global setTimeout */
      setTimeout(() => {
        console.log(`Loaded ${result}`);
        resolve(result);
      }, delay);
    });

  let onTileLoadCalled = 0;
  let onTileErrorCalled = 0;
  const opts = {
    requestScheduler,
    getRequestPriority,
    onLoad: () => onTileLoadCalled++,
    onError: () => onTileErrorCalled++
  };

  const tile = new Tile2DHeader({});
  tile.isSelected = true;

  await tile.loadData({...opts, getData: () => getTileData('a', 0)});
  expect(tile.data, 'initial load').toBe('a');

  tile.setNeedsReload();
  await tile.loadData({...opts, getData: () => getTileData('b', 0)});
  expect(tile.data, 'reloaded').toBe('b');

  // Reload before a load is finished
  const loaderc1 = tile.loadData({...opts, getData: () => getTileData('c1', 0)});
  tile.loadData({...opts, getData: () => getTileData('c2', 10)});
  await loaderc1;
  expect(tile.content, 'outdated result is discarded').toBe('b');
  expect(await tile.data, 'loaded the result of the last request').toBe('c2');

  // Multiple load requests resolved out of order
  tile.loadData({...opts, getData: () => getTileData('d1', 50)});
  tile.loadData({...opts, getData: () => getTileData('d2', 0)});
  expect(await tile.data, 'loaded the result of the last request').toBe('d2');
});

test('Tile2DHeader#isFailed', async () => {
  const requestScheduler = new RequestScheduler({throttleRequests: false});
  const opts = {requestScheduler, getRequestPriority, onLoad: () => {}, onError: () => {}};
  const tile = new Tile2DHeader({x: 0, y: 0, z: 0});
  expect(tile.isFailed, 'not failed before loading').toBe(false);

  await tile.loadData({...opts, getData: async () => null});
  expect(tile.isLoaded, 'empty result settles the request').toBe(true);
  expect(tile.isFailed, 'empty result is not a failure').toBe(false);

  await tile.loadData({
    ...opts,
    getData: async () => {
      throw new Error('404');
    }
  });
  expect(tile.isLoaded, 'error settles the request').toBe(true);
  expect(tile.isFailed, 'error is a failure').toBe(true);

  tile.setNeedsReload();
  expect(tile.isFailed, 'not failed while awaiting reload').toBe(false);

  await tile.loadData({...opts, getData: async () => []});
  expect(tile.isFailed, 'successful reload clears the failure').toBe(false);
});

test('Tile2DHeader#isFailed is false for requests aborted during fetch', async () => {
  const requestScheduler = new RequestScheduler({throttleRequests: false});
  let onErrorCalled = false;
  let resolveStarted: () => void = () => {};
  const started = new Promise<void>(resolve => {
    resolveStarted = resolve;
  });

  const tile = new Tile2DHeader({x: 0, y: 0, z: 0});
  const loader = tile.loadData({
    requestScheduler,
    getRequestPriority,
    getData: ({signal}) =>
      new Promise((_, reject) => {
        signal!.addEventListener('abort', () =>
          reject(new DOMException('The request was aborted', 'AbortError'))
        );
        resolveStarted();
      }),
    onLoad: () => {},
    onError: () => (onErrorCalled = true)
  });
  await started;
  tile.abort();
  await loader;

  expect(tile.isLoaded, 'aborted request is not settled').toBe(false);
  expect(tile.isFailed, 'aborted request is not a failure').toBe(false);
  expect(tile.needsReload, 'aborted request is reloaded when selected again').toBe(true);
  expect(onErrorCalled, 'onError is not called for aborted requests').toBe(false);
});
