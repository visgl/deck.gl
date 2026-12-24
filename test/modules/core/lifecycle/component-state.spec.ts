// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// loaders.gl, MIT license

import {test, expect} from 'vitest';
import Component from '@deck.gl/core/lifecycle/component';
import ComponentState from '@deck.gl/core/lifecycle/component-state';
import {device} from '@deck.gl/test-utils/vitest';
import {load} from '@loaders.gl/core';
import {CSVLoader} from '@loaders.gl/tables/csv';
const webglTest = device.type === 'webgl' ? test : test.skip;

const EMPTY_ARRAY = Object.freeze([]);

type TestComponentProps = {
  label?: string;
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

test('pending updates follow the lifecycle state across multiple replacements', async () => {
  const data = makePromise<number[]>();
  const first = new TestComponent({data});
  const last = new TestComponent({data});
  const state = new ComponentState(first);
  const owners: TestComponent[] = [];
  state.onPropsUpdated = owner => owners.push(owner);
  for (const component of [first, new TestComponent({data}), last]) {
    state.setAsyncProps(component.props);
  }
  data.resolve([1]);
  await data;
  expect(owners).toHaveLength(1);
  expect(owners[0]).toBe(last);
  state.finalize();
});

test('ComponentState#finalize', async () => {
  const component = new TestComponent({});
  // @ts-expect-error
  component.internalState = new ComponentState(component);
  // @ts-expect-error
  const state = component.internalState;
  expect(state.component, 'state.component is present').toBe(component);

  const updateCallbackCalled = {};
  state.onPropsUpdated = (_owner, propName) => {
    updateCallbackCalled[propName] = true;
  };

  const loadPromiseA = makePromise();
  const loadPromiseB = makePromise();
  state.setAsyncProps({
    data: loadPromiseA,
    image: loadPromiseB
  });
  loadPromiseA.resolve([]);
  await delay(0);
  expect(updateCallbackCalled['data'], 'onPropsUpdated callback is called for data').toBeTruthy();
  expect(state.isAsyncPropLoading('A'), 'A is loaded').toBeFalsy();

  state.finalize();
  loadPromiseB.resolve([]);
  await delay(0);
  expect(
    updateCallbackCalled['image'],
    'onPropsUpdated callback is not called for image'
  ).toBeFalsy();

  expect(state.component, 'state.component is dereferenced').toBeFalsy();
});

test('ComponentState#synchronous async props', () => {
  const component = new Component();
  // @ts-expect-error
  component.internalState = new ComponentState(component);
  // @ts-expect-error
  const state = component.internalState;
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
  // @ts-expect-error
  component.internalState = new ComponentState(component);
  // @ts-expect-error
  const state = component.internalState;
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
  // @ts-expect-error
  component.internalState = new ComponentState(component);
  // @ts-expect-error
  const state = component.internalState;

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
    // @ts-expect-error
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

test('resolved values follow the owner and clear to the latest caller props', () => {
  const first = new TestComponent({label: 'first'});
  const state = new ComponentState(first);
  const owners: TestComponent[] = [];
  state.onPropsUpdated = owner => owners.push(owner);
  state.resetOldProps();
  const values = {label: 'computed', data: [2]};
  state.setDerivedProps(values);
  state.setDerivedProps({...values});
  values.label = 'mutated';
  expect(first.props.label).toBe('computed');
  expect(first.clone({}).props.label).toBe('first');
  expect(state.getOldProps()).toMatchObject({label: 'first'});
  expect(Object.isFrozen(first.props)).toBe(true);

  const next = new TestComponent({label: 'next', data: [3]});
  const original = next.props;
  state.setAsyncProps(next.props);
  expect(next.props).toMatchObject({label: 'computed', data: [2]});
  state.setDerivedProps({label: 'only'});
  expect(next.props.data).toEqual([3]);
  state.setDerivedProps(null);
  expect(next.props).toBe(original);
  state.finalize();
  state.setDerivedProps(values);
  expect(owners).toEqual([first, next, next]);
});

test('clearing a shadowed async getter reveals the completed load', async () => {
  const data = makePromise<number[]>();
  const component = new TestComponent({data});
  const state = new ComponentState(component);
  Object.assign(component, {internalState: state});
  state.setAsyncProps(component.props);
  state.setDerivedProps({data: [2]});
  state.resetOldProps();
  data.resolve([3]);
  await data;
  expect(component.props.data).toEqual([2]);
  expect(state.getOldProps()).toMatchObject({data: [2]});
  state.setDerivedProps(null);
  expect(component.props.data).toEqual([3]);
  state.finalize();
});
