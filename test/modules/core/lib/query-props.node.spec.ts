// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Layer, LayerManager, Viewport} from '@deck.gl/core';
import {NullDevice} from '@luma.gl/core/test-utils';
import {Field, Float64, tableFromArrays, vectorFromArray} from 'apache-arrow';
import type {_QueryProps as QueryProps} from '@deck.gl/core';
import {evaluateQueryProps} from '../../../../modules/core/src/arrow/query-props';

test('_queryProps evaluates aggregate-derived numeric layer values', async () => {
  const table = tableFromArrays({population: [4, 9, 16]});
  const values = await evaluateQueryProps(table, {
    radiusScale: '100 / MAX(population)',
    opacity: 'AVG(population) / SUM(population)',
    elevationScale: 'MIN(population) * 2',
    count: 'COUNT(*)',
    perRow: '100 / COUNT(*)'
  });
  expect(values.radiusScale).toBe(6.25);
  expect(values.opacity).toBeCloseTo(1 / 3);
  expect(values.elevationScale).toBe(8);
  expect(values.count).toBe(3);
  // math.gl uses integer division for an integer literal and COUNT.
  expect(values.perRow).toBe(33);
});

test('_queryProps rejects row values, extra columns and invalid results', () => {
  const table = tableFromArrays({population: [0]});
  for (const expression of [
    'population',
    'MAX(population), 2',
    'MAX(population)) AS extra, (2',
    'MAX(population)) AS value0 FROM data WHERE population > 0 --',
    '',
    '1 / MIN(population)',
    "'text'"
  ]) {
    expect(() => evaluateQueryProps(table, {radiusScale: expression})).toThrow();
  }
  expect(() => evaluateQueryProps([], {opacity: 'COUNT(*)'})).toThrow('Arrow table');
});

class AggregateLayer extends Layer<{radiusScale?: number}> {
  static layerName = 'AggregateLayer';
  static defaultProps = {radiusScale: 1};
  initializeState() {}
}

test('_queryProps follows the active owner and restores the latest caller value', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const data = tableFromArrays({population: [4, 20]});
  const props = {data, _queryProps: {radiusScale: '100 / MAX(population)'}};
  const onError = vi.fn(() => true);
  const empty = new AggregateLayer({_queryProps: props._queryProps, onError});
  const first = empty.clone({data});
  try {
    manager.setLayers([empty]);
    await vi.waitFor(() => expect(empty.isLoaded).toBe(true));
    expect(onError).not.toHaveBeenCalled();
    manager.setLayers([first]);
    expect(first.isLoaded).toBe(false);
    const current = first.clone({radiusScale: 2});
    manager.setLayers([current]);
    await vi.waitFor(() => expect(current.isLoaded).toBe(true));
    manager.updateLayers();
    expect(current.clone({}).props.radiusScale).toBe(2);
    expect(current.props.radiusScale).toBe(5);
    const cleared = current.clone({_queryProps: null});
    manager.setLayers([cleared]);
    expect(cleared.props.radiusScale).toBe(2);
    const missing = cleared.clone({data: null, _queryProps: props._queryProps});
    manager.setLayers([missing]);
    await vi.waitFor(() => expect(missing.isLoaded).toBe(true));
    expect(onError).not.toHaveBeenCalled();
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('_queryProps rejects nonnumeric targets before publishing any values', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onError = vi.fn(() => true);
  const layer = new AggregateLayer({
    data: tableFromArrays({v: [1]}),
    // @ts-expect-error JavaScript callers can bypass the numeric target check.
    _queryProps: {radiusScale: 'MAX(v) * 5', pickable: 'COUNT(*)'},
    onError
  });
  try {
    manager.setLayers([layer]);
    await vi.waitFor(() => expect(layer.isLoaded).toBe(true));
    expect(onError).toHaveBeenCalledOnce();
    expect(layer.props.pickable).toBe(false);
    expect(layer.props.radiusScale).toBe(1);
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('_queryProps ignores superseded and removed requests', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onError = vi.fn();
  const first = new AggregateLayer({
    data: tableFromArrays({v: [10]}),
    _queryProps: {opacity: 'MAX(missing)'},
    onError
  });
  try {
    manager.setLayers([first]);
    const next = first.clone({_queryProps: {opacity: 'MIN(v) / 20'}});
    manager.setLayers([next]);
    await vi.waitFor(() => expect(next.isLoaded).toBe(true));
    manager.updateLayers();
    expect(next.props.opacity).toBe(0.5);
    manager.setLayers([first.clone({_queryProps: {opacity: 'MAX(missing)'}})]);
    manager.setLayers([]);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(onError).not.toHaveBeenCalled();
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('_queryProps works with promised data and clears overrides on errors', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onError = vi.fn(() => true);
  const data = Promise.resolve(tableFromArrays({v: [2]}));
  const layer = new AggregateLayer({
    data,
    opacity: 0.25,
    _queryProps: {opacity: '1 / MAX(v)'},
    onError
  });
  try {
    manager.setLayers([layer]);
    await data;
    manager.updateLayers();
    await vi.waitFor(() => expect(layer.isLoaded).toBe(true));
    manager.updateLayers();
    expect(layer.props.opacity).toBe(0.5);
    const reload = layer.clone({data: Promise.reject(new Error('reload failed'))});
    manager.setLayers([reload]);
    expect(reload.props.opacity).toBe(0.5);
    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
    manager.updateLayers();
    expect(reload.props.opacity).toBe(0.5);
    onError.mockClear();
    const invalid = layer.clone({_queryProps: {opacity: 'MAX(missing)'}});
    manager.setLayers([invalid]);
    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(invalid.props.opacity).toBe(0.25);
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('QueryProps maps only numeric properties to optional SQL strings', () => {
  type Props = {radiusScale?: number; opacity?: number; pickable?: boolean; name?: string};
  const valid: QueryProps<Props> = {radiusScale: 'MAX(radius)', opacity: 'AVG(opacity)'};
  expect(valid.radiusScale).toBe('MAX(radius)');
  // @ts-expect-error Boolean props are not queryable in the initial numeric-only API.
  const invalid: QueryProps<Props> = {pickable: 'COUNT(*)'};
  expect(invalid).toBeDefined();
});

test('_queryProps explains unsafe integer results and honors explicit casts', () => {
  const cities = tableFromArrays({population: new Int32Array([8000000])});
  expect(
    evaluateQueryProps(cities, {radiusScale: '100 / CAST(MAX(population) AS FLOAT64)'}).radiusScale
  ).toBeCloseTo(0.0000125, 10);
  const table = tableFromArrays({v: new BigInt64Array([9007199254740993n])});
  expect(() => evaluateQueryProps(table, {radiusScale: 'MAX(v)'})).toThrow(/safe integer.*CAST/);
  expect(evaluateQueryProps(table, {radiusScale: 'CAST(MAX(v) AS FLOAT64)'}).radiusScale).toBe(
    9007199254740992
  );
});

test('aggregate transitions start only on later results and respect SQL function changes', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onStart = vi.fn();
  const declaration = (offset: number) => ({
    name: 'ADJUST',
    prototypes: [
      {
        arguments: [new Field('value', new Float64())],
        result: new Field('adjusted', new Float64()),
        evaluate: ([values]) =>
          vectorFromArray(
            Array.from(values, value => value + offset),
            new Float64()
          )
      }
    ]
  });
  const first = new AggregateLayer({
    data: tableFromArrays({v: [2]}),
    transitions: {radiusScale: {duration: 100, onStart}},
    _queryProps: {radiusScale: 'MAX(ADJUST(v))'}
  });
  try {
    manager.setProps({sqlFunctions: [declaration(3)]});
    manager.setLayers([first]);
    await vi.waitFor(() => expect(first.props.radiusScale).toBe(5));
    manager.updateLayers();
    expect(onStart).not.toHaveBeenCalled();
    const same = first.clone({data: tableFromArrays({v: [2]})});
    manager.setLayers([same]);
    await vi.waitFor(() => expect(same.isLoaded).toBe(true));
    expect(manager.needsUpdate()).toBeTruthy();
    manager.updateLayers();
    const next = same.clone({sqlFunctions: [declaration(4)]});
    manager.setLayers([next]);
    await vi.waitFor(() => expect(next.props.radiusScale).toBe(6));
    expect(onStart).toHaveBeenCalledOnce();
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test.each([5, 10])('the first aggregate cancels a caller transition to %i', async radiusScale => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onInterrupt = vi.fn();
  const first = new AggregateLayer({
    data: tableFromArrays({v: [5]}),
    radiusScale: 1,
    transitions: {radiusScale: {duration: 1000, onInterrupt}}
  });
  try {
    manager.setLayers([first]);
    const next = first.clone({radiusScale, _queryProps: {radiusScale: 'MAX(v)'}});
    manager.setLayers([next]);
    expect(next.hasUniformTransition()).toBe(true);
    await vi.waitFor(() => expect(next.isLoaded).toBe(true));
    manager.updateLayers();
    expect(onInterrupt).toHaveBeenCalledOnce();
    expect(next.hasUniformTransition()).toBe(false);
    expect(next.internalState!.propsInTransition?.radiusScale).toBe(5);
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('a failed aggregate leaves caller transitions enabled', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onStart = vi.fn();
  const first = new AggregateLayer({
    data: tableFromArrays({v: [5]}),
    _queryProps: {radiusScale: 'MAX(missing)'},
    transitions: {radiusScale: {duration: 1000, onStart}},
    onError: () => true
  });
  try {
    manager.setLayers([first]);
    await vi.waitFor(() => expect(first.isLoaded).toBe(true));
    manager.updateLayers();
    manager.setLayers([first.clone({radiusScale: 3})]);
    expect(onStart).toHaveBeenCalledOnce();
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('interrupt callbacks can replace the query with a new caller transition', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const replacement = new AggregateLayer({radiusScale: 7, transitions: {radiusScale: 1000}});
  const onInterrupt = vi.fn().mockImplementationOnce(() => manager.setLayers([replacement]));
  const first = new AggregateLayer({
    data: tableFromArrays({v: [5]}),
    transitions: {radiusScale: {duration: 1000, onInterrupt}}
  });
  try {
    manager.setLayers([first]);
    manager.setLayers([first.clone({radiusScale: 3, _queryProps: {radiusScale: 'MAX(v)'}})]);
    await vi.waitFor(() => expect(onInterrupt).toHaveBeenCalledOnce());
    expect(replacement.props.radiusScale).toBe(7);
    expect(replacement.hasUniformTransition()).toBe(true);
    expect(replacement.isLoaded).toBe(true);
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('interrupt callbacks observe the published aggregate on an equivalent owner', async () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const data = tableFromArrays({v: [5]});
  const queries = {radiusScale: 'MAX(v)', opacity: 'MIN(v) / 10'};
  const replacement = new AggregateLayer({
    data,
    _queryProps: queries,
    radiusScale: 7,
    transitions: {radiusScale: 1000, opacity: 1000}
  });
  const observed: unknown[] = [];
  const first = new AggregateLayer({data});
  const next = first.clone({
    radiusScale: 3,
    opacity: 0.25,
    _queryProps: queries,
    transitions: {
      opacity: 1000,
      radiusScale: {
        duration: 1000,
        onInterrupt: () => {
          observed.push(next.isLoaded, next.props.radiusScale);
          manager.setLayers([replacement]);
        }
      }
    }
  });
  try {
    manager.setLayers([first]);
    manager.setLayers([next]);
    await vi.waitFor(() => expect(observed).toHaveLength(2));
    expect(observed).toEqual([true, 5]);
    expect(replacement.props.radiusScale).toBe(5);
    expect(replacement.hasUniformTransition()).toBe(false);
    manager.updateLayers();
    expect(replacement.internalState!.propsInTransition?.opacity).toBe(0.5);
  } finally {
    manager.finalize();
    device.destroy();
  }
});
