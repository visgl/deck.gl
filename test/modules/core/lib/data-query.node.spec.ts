// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {CSVLoader} from '@loaders.gl/tables/csv';
import {NullDevice} from '@luma.gl/core/test-utils';
import {LayerManager, Viewport} from '@deck.gl/core';
import {tableFromArrays} from 'apache-arrow';
import Layer from '../../../../modules/core/src/lib/layer';
import LayerState from '../../../../modules/core/src/lib/layer-state';
import {sqlParser} from '../../../../modules/core/src/arrow/upstream-math/sql-parser';

class QueryLayer extends Layer {
  static layerName = 'QueryLayer';
  initializeState() {}
}

test('query reloads a URL only when its query changes', async () => {
  const fetch = vi.fn(async () => new Response('value\n1\n2\n'));
  const props = {
    data: 'https://example.test/points.csv',
    loaders: [CSVLoader],
    loadOptions: {core: {fetch}}
  };
  const makeLayer = (query: string) => {
    const layer = new QueryLayer({...props, query});
    Object.assign(layer, {context: {}});
    return layer;
  };
  const first = makeLayer('SELECT value WHERE value = 1');
  const state = new LayerState({attributeManager: null, layer: first});
  state.setAsyncProps(first.props);

  await vi.waitFor(() => expect(state.getAsyncProp('data').getChild('value').get(0)).toBe(1));
  const initialFetchCount = fetch.mock.calls.length;
  expect(initialFetchCount).toBeGreaterThan(0);
  state.setAsyncProps(makeLayer('SELECT value WHERE value = 1').props);
  expect(fetch).toHaveBeenCalledTimes(initialFetchCount);

  state.setAsyncProps(makeLayer('SELECT value WHERE value = 2').props);
  await vi.waitFor(() => expect(state.getAsyncProp('data').getChild('value').get(0)).toBe(2));
  expect(fetch).toHaveBeenCalledTimes(2 * initialFetchCount);
});

test('layer query groups URL data through the loaders.gl scan', async () => {
  const layer = new QueryLayer({
    data: 'https://example.test/visits.csv',
    loaders: [CSVLoader],
    loadOptions: {core: {fetch: async () => new Response('hex,count\na,2\nb,7\na,3\n')}},
    query: 'SELECT hex, SUM(count) AS visits FROM data GROUP BY hex'
  });
  Object.assign(layer, {context: {}});
  const state = new LayerState({attributeManager: null, layer});
  state.setAsyncProps(layer.props);
  await vi.waitFor(() =>
    expect(Array.from(state.getAsyncProp('data').getChild('visits'))).toEqual([5, 7])
  );
});

test.each([false, true])('query works with Arrow table data (promised: %s)', async promised => {
  const table = tableFromArrays({value: [1, 2], label: ['first', 'second']});
  const data = promised ? Promise.resolve(table) : table;
  const parseQuery = vi.fn(sqlParser.parseQuery);
  const makeLayer = (query?: string) => {
    const layer = new QueryLayer({data, query});
    Object.assign(layer, {context: {sqlParser: {parseQuery}}});
    return layer;
  };
  const first = makeLayer('SELECT * FROM data WHERE value = 1');
  const state = new LayerState({attributeManager: null, layer: first});
  state.setAsyncProps(first.props);

  await vi.waitFor(() => expect(state.getAsyncProp('data').get(0)?.label).toBe('first'));
  state.setAsyncProps(makeLayer('SELECT * FROM data WHERE value = 1').props);
  expect(parseQuery).toHaveBeenCalledTimes(1);
  state.setAsyncProps(makeLayer('SELECT * WHERE value = 2').props);
  await vi.waitFor(() => expect(state.getAsyncProp('data').get(0)?.label).toBe('second'));
  state.setAsyncProps(makeLayer().props);
  await vi.waitFor(() => expect(state.getAsyncProp('data')).toBe(table));
});

test('layer query groups matching keys across Arrow record batches', async () => {
  const first = tableFromArrays({hex: ['a', 'b'], count: [2, 7]});
  const data = first.concat(tableFromArrays({hex: ['a'], count: [3]}));
  const layer = new QueryLayer({
    data,
    query: 'SELECT hex, SUM(count) AS visits FROM data GROUP BY hex ORDER BY hex'
  });
  Object.assign(layer, {context: {}});
  const state = new LayerState({attributeManager: null, layer});
  state.setAsyncProps(layer.props);
  await vi.waitFor(() =>
    expect(Array.from(state.getAsyncProp('data').getChild('visits'))).toEqual([5, 7])
  );
});

test.each([null, undefined])(
  'grouped query waits for data when initialized with %s',
  async data => {
    const device = new NullDevice({});
    const manager = new LayerManager(device, {viewport: new Viewport()});
    const onError = vi.fn();
    const layer = new QueryLayer({
      id: 'grouped',
      data,
      query: 'SELECT hex, SUM(count) AS visits FROM data GROUP BY hex',
      onError
    });
    try {
      manager.setLayers([layer]);
      await vi.waitFor(() => expect(layer.isLoaded).toBe(true));
      expect(layer.props.data).toEqual([]);
      const next = layer.clone({data: tableFromArrays({hex: ['a', 'a'], count: [2, 3]})});
      manager.setLayers([next]);
      await vi.waitFor(() => expect(next.isLoaded).toBe(true));
      expect((next.props.data as ReturnType<typeof tableFromArrays>).get(0)?.visits).toBe(5);
      expect(onError).not.toHaveBeenCalled();
    } finally {
      manager.finalize();
      device.destroy();
    }
  }
);

test('changing the query parser refreshes a reused layer', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const data = tableFromArrays({value: [1, 2]});
  const onError = vi.fn();
  const layer = new QueryLayer({data, query: 'SELECT * WHERE value = 1', onError});
  try {
    manager.setLayers([layer]);
    expect(layer.isLoaded).toBe(false);
    await vi.waitFor(() => expect((layer.props.data as typeof data).get(0)?.value).toBe(1));

    const parseQuery = vi.fn(() => sqlParser.parseQuery('SELECT * WHERE value = 2'));
    manager.setProps({sqlParser: {parseQuery}});
    manager.updateLayers();
    await vi.waitFor(() => expect((layer.props.data as typeof data).get(0)?.value).toBe(2));
    manager.updateLayers();
    expect(parseQuery).toHaveBeenCalledOnce();

    manager.setProps({sqlParser: undefined});
    manager.updateLayers();
    await vi.waitFor(() => expect((layer.props.data as typeof data).get(0)?.value).toBe(1));
    expect(onError).not.toHaveBeenCalled();
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('URL queries use a custom fetch and refresh when it changes', async () => {
  const data = 'https://example.test/points';
  const query = 'SELECT * WHERE value > 0';
  const fetch = vi.fn(async () => tableFromArrays({value: [-1, 2]}));
  const replacement = vi.fn(async () => tableFromArrays({value: [-1, 3]}));
  const makeLayer = (load: typeof fetch) => {
    const layer = new QueryLayer({data, query, fetch: load});
    Object.assign(layer, {context: {sqlParser}});
    return layer;
  };
  const first = makeLayer(fetch);
  const state = new LayerState({attributeManager: null, layer: first});
  state.setAsyncProps(first.props);
  await vi.waitFor(() => expect(state.getAsyncProp('data').get(0)?.value).toBe(2));
  expect(fetch).toHaveBeenCalledExactlyOnceWith(data, {propName: 'data', layer: first});

  state.setAsyncProps(makeLayer(replacement).props);
  await vi.waitFor(() => expect(state.getAsyncProp('data').get(0)?.value).toBe(3));
  expect(replacement).toHaveBeenCalledOnce();
});

test('effective queries refresh a reused layer and restore the original table', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const data = tableFromArrays({value: [1, 2]});
  const layer = new QueryLayer({
    data,
    dataTransform: table =>
      tableFromArrays({
        value: Array.from((table as typeof data).getChild('value')!, (v: number) => v * 10)
      })
  });
  try {
    manager.setLayers([layer]);
    for (const value of [2, 1]) {
      layer.internalState!._setDerivedProps({query: `SELECT * WHERE value = ${value}`});
      manager.updateLayers();
      await vi.waitFor(() => expect((layer.props.data as typeof data).numRows).toBe(1));
      await vi.waitFor(() =>
        expect((layer.props.data as typeof data).get(0)?.value).toBe(value * 10)
      );
    }
    layer.internalState!._setDerivedProps(null);
    manager.updateLayers();
    expect(Array.from((layer.props.data as typeof data).getChild('value')!)).toEqual([10, 20]);
  } finally {
    manager.finalize();
    device.destroy();
  }
});
