// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* eslint-disable func-style, no-console, max-len */
import {test, expect, vi} from 'vitest';
import {LayerManager, ScatterplotLayer, Layer, CompositeLayer, Viewport, MapView} from 'deck.gl';
import ViewManager from '../../../../modules/core/src/lib/view-manager';
import {Timeline} from '@luma.gl/engine';
import {device} from '@deck.gl/test-utils/vitest';

class TestLayer extends Layer {
  initializeState() {}
}

TestLayer.layerName = 'TestLayer';

class TestCompositeLayer extends CompositeLayer {
  renderLayers() {
    return [
      new TestLayer({id: `${this.props.id}-sublayer-1`, ...this.getSubLayerProps()}),
      new TestLayer({id: `${this.props.id}-sublayer-2`, ...this.getSubLayerProps()})
    ];
  }
}

TestCompositeLayer.layerName = 'TestCompositeLayer';

const LAYERS = [
  new TestLayer({id: 'primitive'}),
  new TestCompositeLayer({id: 'composite', stroked: true, filled: true})
];

test('LayerManager#constructor', () => {
  expect(LayerManager, 'LayerManager imported').toBeTruthy();

  let layerManager = new LayerManager(device);
  expect(layerManager, 'LayerManager created').toBeTruthy();
  layerManager.finalize();
  console.log('LayerManager finalized');

  layerManager = new LayerManager(null);
  expect(layerManager, 'LayerManager created without GL context').toBeTruthy();
  layerManager.finalize();
  console.log('LayerManager finalized');
});

test('LayerManager#getLayers', () => {
  const layerManager = new LayerManager(device, {viewport: new Viewport()});
  layerManager.setLayers(LAYERS);
  let layers = layerManager.getLayers();
  expect(layers.length, 'LayerManager.getLayers()').toBe(4);
  layers = layerManager.getLayers({layerIds: ['composite']});
  expect(layers.length, 'LayerManager.getLayers()').toBe(3);
  layers = layerManager.getLayers({layerIds: ['non-existent-id']});
  expect(layers.length, 'LayerManager.getLayers()').toBe(0);
});

test('LayerManager#getViewports follows active views, removal and renaming', () => {
  const viewManager = new ViewManager({
    width: 256,
    height: 256,
    timeline: new Timeline(),
    eventManager: null
  });
  const deck = {getViewports: () => viewManager.getViewports()} as any;
  const layerManager = new LayerManager(device, {deck});
  try {
    const setViews = (ids: string[]) =>
      viewManager.setProps({
        views: ids.map(id => new MapView({id})),
        viewState: {longitude: 0, latitude: 0, zoom: 4}
      });
    setViews(['main', 'mini']);
    expect(layerManager.getViewports().map(viewport => viewport.id)).toEqual(['main', 'mini']);
    setViews(['main']);
    expect(layerManager.getViewports().map(viewport => viewport.id)).toEqual(['main']);
    setViews(['main', 'mini2']);
    expect(layerManager.getViewports().map(viewport => viewport.id)).toEqual(['main', 'mini2']);
  } finally {
    layerManager.finalize();
    viewManager.finalize();
  }
});

test('LayerManager#getViewports falls back to the active viewport without a deck', () => {
  const viewport = new Viewport({id: 'fallback'});
  const layerManager = new LayerManager(device, {viewport});
  try {
    expect(layerManager.getViewports()).toEqual([viewport]);
    const next = new Viewport({id: 'next'});
    layerManager.activateViewport(next);
    expect(layerManager.getViewports()).toEqual([next]);
  } finally {
    layerManager.finalize();
  }
});

test('LayerManager#setLayers', () => {
  const stats = {
    initializeCalled: 0,
    updateCalled: 0,
    dataChanged: false,
    propsChanged: false,
    finalizeCalled: 0
  };

  class SubLayer extends Layer {
    initializeState() {
      stats.initializeCalled++;
    }

    updateState({changeFlags}) {
      stats.updateCalled++;
      stats.dataChanged = changeFlags.dataChanged;
      stats.propsChanged = changeFlags.propsChanged;
    }

    finalizeState() {
      stats.finalizeCalled++;
    }
  }

  SubLayer.defaultProps = {
    image: {type: 'object', value: null, async: true}
  };

  const DATA = [];
  const ALT_DATA = [1];
  const IMAGE = {};
  const ALT_IMAGE = {};
  const TEST_CASES = [
    {
      title: 'add layer with empty props',
      layers: [new SubLayer({id: 'primitive'})],
      initialize: true,
      update: true,
      finalize: false,
      dataChanged: true,
      propsChanged: true
    },
    {
      title: 'set data prop',
      layers: [new SubLayer({id: 'primitive', data: DATA})],
      initialize: false,
      update: true,
      finalize: false,
      dataChanged: true,
      propsChanged: false
    },
    {
      title: 'set non-data prop',
      layers: [new SubLayer({id: 'primitive', data: DATA, size: 1})],
      initialize: false,
      update: true,
      finalize: false,
      dataChanged: false,
      propsChanged: true
    },
    {
      title: 'no prop change',
      layers: [new SubLayer({id: 'primitive', data: DATA, size: 1})],
      initialize: false,
      update: false,
      propsChanged: false
    },
    {
      title: 'change data prop',
      layers: [new SubLayer({id: 'primitive', data: ALT_DATA, size: 1})],
      initialize: false,
      update: true,
      finalize: false,
      dataChanged: true,
      propsChanged: false
    },
    {
      title: 'set non-data async prop',
      layers: [new SubLayer({id: 'primitive', data: ALT_DATA, size: 1, image: IMAGE})],
      initialize: false,
      update: true,
      finalize: false,
      dataChanged: false,
      propsChanged: true
    },
    {
      title: 'change non-data async prop',
      layers: [new SubLayer({id: 'primitive', data: ALT_DATA, size: 1, image: ALT_IMAGE})],
      initialize: false,
      update: true,
      finalize: false,
      dataChanged: false,
      propsChanged: true
    },
    {
      title: 'remove layer',
      layers: [],
      initialize: false,
      update: false,
      finalize: true
    }
  ];

  const layerManager = new LayerManager(device, {viewport: new Viewport()});

  TEST_CASES.forEach(testCase => {
    console.log(testCase.title);
    const oldStats = Object.assign({}, stats);
    layerManager.setLayers(testCase.layers);
    expect(
      stats.initializeCalled - oldStats.initializeCalled,
      `${testCase.initialize ? 'should' : 'shoudl not'} initialize layer`
    ).toBe(testCase.initialize ? 1 : 0);
    expect(
      stats.updateCalled - oldStats.updateCalled,
      `${testCase.update ? 'should' : 'shoudl not'} update layer`
    ).toBe(testCase.update ? 1 : 0);
    if (testCase.update) {
      expect(Boolean(stats.dataChanged), 'set dataChanged flag correctly').toBe(
        testCase.dataChanged
      );
      expect(Boolean(stats.propsChanged), 'set propsChanged flag correctly').toBe(
        testCase.propsChanged
      );
    }
    expect(
      stats.finalizeCalled - oldStats.finalizeCalled,
      `${testCase.finalize ? 'should' : 'shoudl not'} finalize layer`
    ).toBe(testCase.finalize ? 1 : 0);
  });
});

test('LayerManager#error handling', () => {
  const errorArgs = [];
  const onError = (error, layer) => errorArgs.push({error, layer});

  class BadLayer extends Layer {
    initializeState() {}

    updateState() {
      if (this.props.throw) {
        throw new Error();
      }
    }
  }

  BadLayer.layerName = 'BadLayer';

  const layerManager = new LayerManager(device, {viewport: new Viewport()});
  layerManager.setProps({onError});

  layerManager.setLayers([
    new ScatterplotLayer({id: 'scatterplot'}),
    new BadLayer({id: 'crash-on-init', throw: true}),
    new BadLayer({id: 'crash-on-update', throw: false})
  ]);

  expect(errorArgs.length, 'onError is called').toBe(1);
  expect(errorArgs[0].layer.id, 'onError is called with correct args').toBe('crash-on-init');

  layerManager.setLayers([
    new ScatterplotLayer({id: 'scatterplot'}),
    new BadLayer({id: 'crash-on-init', throw: true}),
    new BadLayer({id: 'crash-on-update', throw: true})
  ]);

  expect(errorArgs.length, 'onError is called').toBe(2);
  expect(errorArgs[1].layer.id, 'onError is called with correct args').toBe('crash-on-update');
});

test('LayerManager defers lifecycle work until a viewport is available', () => {
  const manager = new LayerManager(device);
  const discarded = new TestLayer({id: 'discarded'});
  const composite = new TestCompositeLayer({id: 'pending'});
  const initialize = vi.spyOn(composite, '_initialize');
  const update = vi.spyOn(composite, '_update');
  const render = vi.spyOn(composite, 'renderLayers');
  const discardedInitialize = vi.spyOn(discarded, '_initialize');
  try {
    expect(manager.context.viewport).toBeNull();
    manager.setLayers([discarded]);
    manager.setProps({layers: [composite]});
    manager.addDefaultShaderModule({name: 'pending-module'});
    manager.updateLayers();
    manager.updateLayers();
    expect(manager.needsUpdate()).toBeTruthy();
    expect(manager.getLayers()).toHaveLength(0);
    expect(initialize).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();

    const viewport = new Viewport({id: 'resolved'});
    manager.activateViewport(viewport);
    manager.updateLayers();
    expect(discardedInitialize).not.toHaveBeenCalled();
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledTimes(1);
    expect(manager.getLayers()).toHaveLength(3);
    expect(manager.needsUpdate()).toBe(false);

    composite.activateViewport(viewport);
    update.mockClear();
    render.mockClear();
    manager.activateViewport(null);
    composite.setNeedsUpdate();
    manager.updateLayers();
    expect(manager.context.viewport).toBeNull();
    expect(update).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();
    expect(manager.needsUpdate()).toBeTruthy();

    const nextViewport = new Viewport({id: 'next'});
    manager.activateViewport(nextViewport);
    expect(update).not.toHaveBeenCalled();
    manager.updateLayers();
    expect(update).toHaveBeenCalledTimes(1);
    expect(composite.internalState!.viewport).toBe(nextViewport);
    expect(render).toHaveBeenCalledTimes(1);

    manager.activateViewport(undefined);
    const finalize = vi.spyOn(composite, '_finalize');
    manager.finalize();
    expect(finalize).toHaveBeenCalledTimes(1);
  } catch (error) {
    manager.finalize();
    throw error;
  }
});

test('LayerManager#setLayers initializes a layer that another LayerManager finalized', () => {
  const initializeState = vi.spyOn(TestLayer.prototype, 'initializeState');
  const layer = new TestLayer({id: 'reused'});

  const firstManager = new LayerManager(device, {viewport: new Viewport()});
  firstManager.setLayers([layer]);
  const firstState = layer.internalState;
  expect(firstState, 'The first manager initializes the layer').toBeTruthy();
  firstManager.finalize();
  expect(layer.lifecycle, 'The layer is finalized with its manager').toBe(
    'Finalized! Awaiting garbage collection'
  );

  // As when a map overlay replaces its Deck and passes it the same layers
  const secondManager = new LayerManager(device, {viewport: new Viewport()});
  secondManager.setLayers([layer]);
  expect(layer.internalState, 'The second manager gives the layer new state').not.toBe(firstState);
  expect(layer.lifecycle, 'The layer is initialized again').toBe('Initialized');
  expect(initializeState).toHaveBeenCalledTimes(2);
  expect(secondManager.getLayers()).toEqual([layer]);

  secondManager.finalize();
  initializeState.mockRestore();
});

test('LayerManager#setLayers initializes a removed layer that is added back', () => {
  const layer = new TestLayer({id: 'removed'});
  const layerManager = new LayerManager(device, {viewport: new Viewport()});
  layerManager.setLayers([layer]);
  const firstState = layer.internalState;

  layerManager.setLayers([]);
  layerManager.setLayers([layer]);
  expect(layer.internalState, 'The layer gets new state').not.toBe(firstState);
  expect(layer.lifecycle, 'The layer is initialized again').toBe('Initialized');

  layerManager.finalize();
});

test('LayerManager#setLayers initializes a layer whose finalization threw', () => {
  class ThrowOnFinalizeLayer extends TestLayer {
    finalizeState() {
      throw new Error('finalize failed');
    }
  }
  ThrowOnFinalizeLayer.layerName = 'ThrowOnFinalizeLayer';
  const layer = new ThrowOnFinalizeLayer({id: 'throws-on-finalize'});
  const onError = vi.fn();

  const firstManager = new LayerManager(device, {viewport: new Viewport()});
  firstManager.setProps({onError});
  firstManager.setLayers([layer]);
  const firstState = layer.internalState;
  firstManager.finalize();
  expect(onError, 'The failed finalization is reported').toHaveBeenCalled();
  expect(layer.lifecycle).toBe('No longer matched. Awaiting garbage collection');

  const secondManager = new LayerManager(device, {viewport: new Viewport()});
  secondManager.setLayers([layer]);
  expect(layer.internalState, 'The second manager gives the layer new state').not.toBe(firstState);
  expect(layer.lifecycle, 'The layer is initialized again').toBe('Initialized');

  vi.spyOn(layer, 'finalizeState').mockImplementation(() => {});
  secondManager.finalize();
});

test('LayerManager#setLayers clears a reused layer state only once', () => {
  let fail = true;
  class FailOnceLayer extends TestLayer {
    initializeState() {
      if (fail) {
        fail = false;
        throw new Error('initialize failed');
      }
    }
  }
  FailOnceLayer.layerName = 'FailOnceLayer';
  const layer = new FailOnceLayer({id: 'fails-once'});
  fail = false;
  const firstManager = new LayerManager(device, {viewport: new Viewport()});
  firstManager.setLayers([layer]);
  firstManager.finalize();

  // The new manager's first initialization throws and leaves the layer's new state in place
  fail = true;
  const secondManager = new LayerManager(device, {viewport: new Viewport()});
  secondManager.setProps({onError: () => {}});
  secondManager.setLayers([layer]);
  const stateAfterFailure = layer.internalState;
  expect(layer.lifecycle, 'The reused layer is no longer marked finalized').not.toBe(
    'Finalized! Awaiting garbage collection'
  );

  // A later update keeps that state, so the manager can still finalize it
  secondManager.setLayers([layer]);
  expect(layer.internalState).toBe(stateAfterFailure);

  secondManager.finalize();
});
