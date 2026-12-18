// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// loaders.gl, MIT license

import {test, expect, vi} from 'vitest';
import Component from '@deck.gl/core/lifecycle/component';
import ComponentState from '@deck.gl/core/lifecycle/component-state';
import {device} from '@deck.gl/test-utils/vitest';
import {load} from '@loaders.gl/core';
import {CSVLoader} from '@loaders.gl/tables/csv';
const webglTest = device.type === 'webgl' ? test : test.skip;

const EMPTY_ARRAY = Object.freeze([]);

type TestComponentProps = {
  data?: any;
  dataTransform?: (any) => any;
  image?: any;
};

const defaultProps = {
  // data: Special handling for null, see below
  data: {type: 'data', value: EMPTY_ARRAY, async: true},
  dataTransform: null,
  image: {type: 'image', value: null, async: true}
};

class TestComponent extends Component<TestComponentProps> {
  constructor(props: TestComponentProps) {
    super(props);
  }
  static componentName = 'TestComponent';
  static defaultProps = defaultProps;
}

type Resolvers = {resolve(T): void; reject(Error): void};

class PromiseWithResolvers<T> extends Promise<T> {
  resolve(value: T): void {}
  reject(error: Error): void {}
}

function makePromise<T = unknown>(): PromiseWithResolvers<T> {
  const resolvers = {} as Resolvers;
  const promise = new Promise<T>((resolve, reject) => {
    resolvers.resolve = resolve;
    resolvers.reject = reject;
  });
  return Object.assign(promise, resolvers);
}

function delay(milliseconds) {
  return new Promise(resolve => {
    setTimeout(resolve, milliseconds);
  });
}

test('ComponentState#imports', () => {
  expect(ComponentState, 'ComponentState import ok').toBeTruthy();
});

test('Component derived props preserve declarative and resolved async values', () => {
  /** Combines synchronous overrides with async inputs. */
  class DerivedComponent extends Component<{opacity: number; data: number[]; scale?: number}> {
    /** Defines a synchronous opacity and an async numeric scale. */
    static defaultProps = {
      ...defaultProps,
      opacity: 0.25,
      scale: {type: 'number', value: 2, async: true}
    };

    /** Applies or clears the opacity override. */
    setComputedOpacity(opacity: number | null) {
      this._setDerivedProps(opacity === null ? null : {opacity});
    }
  }
  const component = new DerivedComponent({data: [1]});
  const state = new ComponentState(component);
  component.internalState = state;
  state.setAsyncProps(component.props);
  state.resetOldProps();

  const original = component.props;
  component.setComputedOpacity(0.75);
  expect(original.opacity).toBe(0.25);
  expect(component.props.opacity).toBe(0.75);
  expect(component.clone({}).props.opacity).toBe(0.25);
  state.resetOldProps();
  state._setDerivedProps({data: [2], scale: 7});
  expect(component.props.data).toEqual([2]);
  expect(component.props.scale).toBe(7);
  expect(component.props.opacity).toBe(0.25);
  expect(state.getOldProps()).toMatchObject({opacity: 0.75});
  expect(Object.isFrozen(component.props)).toBe(true);
  component.setComputedOpacity(null);
  expect(component.props).toBe(original);
  expect(component.props.data).toEqual([1]);
  expect(component.props.scale).toBe(2);
});

test('an override masks a pending load until it clears', async () => {
  const data = makePromise<number[]>();
  const component = new TestComponent({data});
  const state = new ComponentState(component);
  component.internalState = state;
  state.setAsyncProps(component.props);
  const transform = vi.fn((rows: number[]) => rows.map(value => value * 2));
  state._setDerivedProps({data: [2], dataTransform: transform});
  expect(component.props.dataTransform).toBe(transform);
  state.resetOldProps();
  data.resolve([3]);
  await data;
  expect(component.props.data).toEqual([2]);
  expect(state.getOldProps()).toMatchObject({data: [2]});
  state._setDerivedProps(null);
  expect(transform).toHaveBeenCalledOnce();
  expect(component.props.data).toEqual([6]);
});

test('async notifications do not replay derived changes before the next update', async () => {
  /** Tests async resolution after a deferred write. */
  class DerivedComponent extends Component<{opacity: number; data: number[] | Promise<number[]>}> {
    /** Provides a baseline opacity alongside async data. */
    static defaultProps = {...defaultProps, opacity: 0.25};
  }
  const data = makePromise<number[]>();
  const component = new DerivedComponent({data});
  const state = new ComponentState(component);
  component.internalState = state;
  state.setAsyncProps(component.props);
  const notify = vi.fn();
  state.onEffectivePropsUpdated = notify;
  state.deferDerivedProps = true;
  state._setDerivedProps({opacity: 0.75});
  state.resetOldProps();
  state.flushDerivedProps();
  data.resolve([1]);
  await data;
  expect(notify).toHaveBeenCalledTimes(2);
  const [, current, previous] = notify.mock.calls[1];
  expect(previous.opacity).toBe(0.75);
  expect(current.opacity).toBe(0.75);
  expect(previous.data).toEqual([]);
  expect(current.data).toEqual([1]);
  expect(state.getOldProps()).toMatchObject({opacity: 0.25});
});

test('pending updates follow the lifecycle state across multiple replacements', async () => {
  const data = makePromise<number[]>();
  const first = new TestComponent({data});
  const last = new TestComponent({data});
  const state = new ComponentState(first);
  const notify = vi.fn();
  state.onEffectivePropsUpdated = notify;
  for (const component of [first, new TestComponent({data}), last]) {
    component.internalState = state;
    state.setAsyncProps(component.props);
  }
  data.resolve([1]);
  await data;
  expect(notify).toHaveBeenCalledOnce();
  expect(notify.mock.calls[0][0]).toBe(last);
  expect(notify.mock.calls[0][1].data).toEqual([1]);
  state.finalize();
});

test('ComponentState#finalize', async () => {
  const component = new TestComponent({});
  const state = new ComponentState(component);
  component.internalState = state;
  expect(state.component, 'state.component is present').toBe(component);

  const onAsyncPropUpdated = vi.spyOn(state, 'onAsyncPropUpdated');
  const onEffectivePropsUpdated = vi.fn();
  state.onEffectivePropsUpdated = onEffectivePropsUpdated;

  const loadPromiseA = makePromise();
  const loadPromiseB = makePromise();
  state.setAsyncProps({
    data: loadPromiseA,
    image: loadPromiseB
  });
  loadPromiseA.resolve([]);
  await delay(0);
  expect(onEffectivePropsUpdated).toHaveBeenCalledTimes(1);
  expect(onAsyncPropUpdated).toHaveBeenCalledExactlyOnceWith('data', []);
  expect(state.isAsyncPropLoading('data'), 'data is loaded').toBeFalsy();

  state.finalize();
  loadPromiseB.resolve([]);
  await delay(0);
  expect(onEffectivePropsUpdated).toHaveBeenCalledTimes(1);

  expect(state.component, 'state.component is dereferenced').toBeFalsy();
});

test('ComponentState#synchronous async props', () => {
  const component = new Component();
  const state = new ComponentState(component);
  component.internalState = state;
  expect(state, 'ComponentState construction ok').toBeTruthy();

  expect(state.hasAsyncProp('data'), 'ComponentState.hasAsyncProp returned correct value').toBe(
    false
  );
  state.setAsyncProps({data: []});
  state.setAsyncProps({data: []});
  expect(state.hasAsyncProp('data'), 'ComponentState.hasAsyncProp returned correct value').toBe(
    true
  );
  expect(state.getAsyncProp('data'), 'ComponentState.getAsyncProp returned correct value').toEqual(
    []
  );
});

test('ComponentState#asynchronous async props', async () => {
  const component = new Component();
  const state = new ComponentState(component);
  component.internalState = state;
  expect(state, 'ComponentState construction ok').toBeTruthy();

  const loadPromise1 = makePromise();
  const loadPromise2 = makePromise();
  const loadPromise3 = makePromise();

  expect(state.hasAsyncProp('data'), 'ComponentState.hasAsyncProp returned correct value').toBe(
    false
  );
  state.setAsyncProps({data: loadPromise1});
  expect(state.hasAsyncProp('data'), 'ComponentState.hasAsyncProp returned correct value').toBe(
    true
  );
  state.setAsyncProps({data: loadPromise1});
  expect(
    state.isAsyncPropLoading('data'),
    'ComponentState.isAsyncPropLoading returned correct value'
  ).toBe(true);
  loadPromise1.resolve([1]);
  expect(
    state.isAsyncPropLoading('data'),
    'ComponentState.isAsyncPropLoading returned correct value'
  ).toBe(true);

  await delay(0);

  expect(
    state.isAsyncPropLoading('data'),
    'ComponentState.isAsyncPropLoading returned correct value'
  ).toBe(false);
  expect(state.getAsyncProp('data'), 'ComponentState.getAsyncProp returned correct value').toEqual([
    1
  ]);
  state.setAsyncProps({data: loadPromise2});
  state.setAsyncProps({data: loadPromise3});
  loadPromise3.resolve([3]);
  expect(
    state.isAsyncPropLoading('data'),
    'ComponentState.isAsyncPropLoading returned correct value'
  ).toBe(true);
  expect(state.getAsyncProp('data'), 'ComponentState.getAsyncProp returned correct value').toEqual([
    1
  ]);

  await delay(0);

  expect(
    state.isAsyncPropLoading('data'),
    'ComponentState.isAsyncPropLoading returned correct value'
  ).toBe(false);
  expect(state.getAsyncProp('data'), 'ComponentState.getAsyncProp returned correct value').toEqual([
    3
  ]);
  loadPromise2.resolve([2]);

  await delay(0);

  expect(
    state.isAsyncPropLoading('data'),
    'ComponentState.isAsyncPropLoading returned correct value'
  ).toBe(false);
  expect(state.getAsyncProp('data'), 'ComponentState.getAsyncProp returned correct value').toEqual([
    3
  ]);
});

test('ComponentState#stale async prop load does not release the current value', async () => {
  const released: unknown[] = [];
  const transformed: unknown[] = [];

  class ReleaseTestComponent extends Component<{resource?: any}> {
    static componentName = 'ReleaseTestComponent';
    static defaultProps = {
      resource: {
        type: 'object',
        value: null,
        async: true,
        transform: value => {
          transformed.push(value);
          return {source: value};
        },
        release: value => {
          if (value) {
            released.push(value);
          }
        }
      }
    };
  }

  const component = new ReleaseTestComponent({});
  const state = new ComponentState(component);
  component.internalState = state;

  const olderLoad = makePromise();
  const newerLoad = makePromise();
  state.setAsyncProps({resource: olderLoad});
  state.setAsyncProps({resource: newerLoad});

  // The newer request completes first
  newerLoad.resolve('newer');
  await delay(0);
  const current = state.getAsyncProp('resource');
  expect(current, 'newer value is resolved').toEqual({source: 'newer'});

  // The older request completes afterwards and must be ignored entirely
  olderLoad.resolve('older');
  await delay(0);
  expect(state.getAsyncProp('resource'), 'stale value is discarded').toBe(current);
  expect(released, 'current value is not released by a stale load').not.toContain(current);
  expect(transformed, 'stale value is not transformed').toEqual(['newer']);
});

webglTest('ComponentState#async props with transform', async () => {
  const testContext = {device};

  const testData = [0, 1, 2, 3, 4];
  // biome-ignore format: preserve layout
  const testImage = {data: new Uint8ClampedArray([
    0, 0, 0, 255,
    255, 0, 0, 255,
    0, 255, 0, 255,
    0, 0, 255, 255
  ]), width: 2, height: 2};

  // @ts-expect-error
  const state = new ComponentState();

  // Simulate Layer class
  const makeComponent = (props: Record<string, unknown>) => {
    const comp = new TestComponent(props);
    comp.internalState = state;
    // @ts-expect-error
    comp.context = testContext;

    state.component = comp;
    state.setAsyncProps(comp.props);

    return comp;
  };

  // Synchronous value for async prop
  let component = makeComponent({
    data: testData,
    dataTransform: d => d.slice(0, 2),
    image: testImage
  });

  let image = component.props.image;
  let data = component.props.data;
  expect(data, 'Synchronous value for data should be transformed').toEqual([0, 1]);
  expect(image.handle, 'Synchronous value for image should be transformed').toBeTruthy();

  component = makeComponent({
    data: testData,
    dataTransform: d => d.slice(0, 2),
    image: testImage
  });
  expect(component.props.data, 'Unchanged data value is not transformed again').toBe(data);
  expect(component.props.image, 'Unchanged image value is not transformed again').toBe(image);

  component = makeComponent({
    data,
    dataTransform: d => d.slice(0, 2),
    image
  });
  expect(component.props.data, 'Unchanged data value is not transformed again').toBe(data);
  expect(component.props.image, 'Unchanged image value is not transformed again').toBe(image);

  // Async value for async prop
  const testDataAsync = Promise.resolve(testData);
  const testImageAsync = Promise.resolve(testImage);
  component = makeComponent({
    data: testDataAsync,
    dataTransform: d => d.slice(0, 2),
    image: testImageAsync
  });

  await testDataAsync;
  data = component.props.data;
  expect(data, 'Async value for data should be transformed').toEqual([0, 1]);

  await testImageAsync;
  expect(image.destroyed, 'Last texture is deleted').toBeTruthy();
  image = component.props.image;
  expect(image, 'Async value for image should be transformed').toBeTruthy();

  const loadDataAsync = load('./test/data/bart-stations.csv', [CSVLoader], {
    csv: {shape: 'object-row-table'}
  });
  component = makeComponent({
    data: loadDataAsync,
    image: testImageAsync
  });

  await loadDataAsync;
  expect(component.props.image, 'Unchanged image value is not transformed again').toBe(image);
  data = component.props.data;
  expect(Array.isArray(data), 'loaders.gl table object is properly transformed').toBeTruthy();

  // A null image, for example from a tile that failed to load, must not throw (#9751)
  component = makeComponent({data, image: null});
  expect(component.props.image, 'Null image is transformed to null').toBeNull();
  expect(image.destroyed, 'Last texture is deleted when the image becomes null').toBeTruthy();

  component = makeComponent({data, image: testImage});
  image = component.props.image;
  const nullImageAsync = Promise.resolve(null);
  component = makeComponent({data, image: nullImageAsync});
  await nullImageAsync;
  await delay(0);
  expect(component.props.image, 'Async null image is transformed to null').toBeNull();
  expect(image.destroyed, 'Last texture is deleted when the async image becomes null').toBeTruthy();

  component = makeComponent({data, image: testImage});
  image = component.props.image;
  state.finalize();
  expect(image.destroyed, 'Texture is deleted on finalization').toBeTruthy();
});

test('masked async inputs compare promise identities across owners', () => {
  const data = makePromise<number[]>();
  const first = new TestComponent({data});
  const state = new ComponentState(first);
  first.internalState = state;
  state.setAsyncProps(first.props);
  state._setDerivedProps({data: [2]});
  state.resetOldProps();
  const next = new TestComponent({data: makePromise<number[]>()});
  next.internalState = state;
  state.setAsyncProps(next.props);
  expect(state.hasOverriddenChanges(first._originalProps)).toBe(false);
  expect(state.hasOverriddenChanges(next._originalProps)).toBe(true);
  state.finalize();
});
