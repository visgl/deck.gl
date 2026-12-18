// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {CompositeLayer, Layer, type UpdateParameters} from '@deck.gl/core';
import {testLayer} from '@deck.gl/test-utils';
import {testLayerAsync} from '@deck.gl/test-utils/vitest';

class AsyncDataLayer extends Layer {
  static layerName = 'AsyncDataLayer';

  initializeState(): void {
    this.setState({dataLength: 0});
  }

  updateState({props}: UpdateParameters<this>): void {
    this.setState({dataLength: Array.isArray(props.data) ? props.data.length : 0});
  }
}

for (const asyncAssertion of [false, true]) {
  test(`testLayerAsync checks resolved data with asyncAssertion=${asyncAssertion}`, async () => {
    const rows = [1, 2];
    const checkedLengths: number[] = [];
    await testLayerAsync({
      Layer: AsyncDataLayer,
      draw: false,
      testCases: [
        {
          title: 'resolved data',
          props: {data: Promise.resolve(rows)},
          onAfterUpdate: ({layer}) => {
            const check = () => {
              if (layer.isLoaded) checkedLengths.push(layer.state.dataLength);
            };
            return asyncAssertion ? Promise.resolve().then(check) : check();
          }
        }
      ]
    });
    expect(checkedLengths.at(-1)).toBe(rows.length);
  });
}

class ParentUpdateLayer extends Layer {
  static layerName = 'ParentUpdateLayer';

  initializeState(): void {
    this.parent?.setState({ready: true});
  }
}

class DeferredParentLayer extends CompositeLayer {
  static layerName = 'DeferredParentLayer';

  initializeState(): void {
    this.setState({ready: false});
  }

  renderLayers() {
    return new ParentUpdateLayer(this.getSubLayerProps({id: 'child'}), {
      data: [this.state.ready]
    });
  }
}

test('testLayerAsync applies updates requested by initializing sublayers', async () => {
  let checkedReady = false;
  await testLayerAsync({
    Layer: DeferredParentLayer,
    draw: false,
    testCases: [
      {
        title: 'initializing sublayer updates parent',
        props: {},
        onAfterUpdate: ({subLayer}) => {
          checkedReady = subLayer?.props.data[0];
        }
      }
    ]
  });
  expect(checkedReady).toBe(true);
});

test('testLayerAsync lets timers finish between requested updates', async () => {
  let started = false;
  let completed = false;
  await testLayerAsync({
    Layer: AsyncDataLayer,
    draw: false,
    testCases: [
      {
        title: 'timer completion',
        props: {},
        onAfterUpdate: ({layer}) => {
          if (!started) {
            started = true;
            setTimeout(() => {
              completed = true;
            }, 0);
          }
          if (!completed) layer.setNeedsUpdate();
        }
      }
    ]
  });
  expect(completed).toBe(true);
});

class FailingDataLayer extends AsyncDataLayer {
  static layerName = 'FailingDataLayer';
  static finalized = false;

  updateState(params: UpdateParameters<this>): void {
    if (Array.isArray(params.props.data) && params.props.data.length) {
      throw new Error('loaded data update failed');
    }
    super.updateState(params);
  }

  finalizeState(): void {
    super.finalizeState(this.context);
    FailingDataLayer.finalized = true;
  }
}

test('testLayerAsync finalizes and rejects when a deferred layer update fails', async () => {
  FailingDataLayer.finalized = false;
  await expect(
    testLayerAsync({
      Layer: FailingDataLayer,
      draw: false,
      testCases: [
        {
          title: 'deferred update failure',
          props: {data: new Promise(resolve => setTimeout(() => resolve([1]), 0))}
        }
      ]
    })
  ).rejects.toThrow('loaded data update failed');
  expect(FailingDataLayer.finalized).toBe(true);
});

class SpiedLayer extends Layer {
  static layerName = 'SpiedLayer';

  initializeState(): void {}
}

test('testLayer from the root entry runs without spy functions when no spies are used', () => {
  let updated = false;
  testLayer({
    Layer: SpiedLayer,
    draw: false,
    testCases: [{title: 'initialize', props: {}, onAfterUpdate: () => (updated = true)}]
  });
  expect(updated).toBe(true);
});

test('testLayer from the root entry requires spy functions when spies are used', () => {
  expect(() =>
    testLayer({
      Layer: SpiedLayer,
      draw: false,
      testCases: [{title: 'initialize', props: {}, spies: ['initializeState']}]
    })
  ).toThrow(/createSpy and resetSpy/);
});

test('testLayer from the root entry requires resetSpy along with createSpy', () => {
  expect(() =>
    testLayer({
      Layer: SpiedLayer,
      draw: false,
      createSpy: (obj, method) => vi.spyOn(obj, method as never),
      testCases: [{title: 'initialize', props: {}, spies: ['initializeState']}]
    })
  ).toThrow(/createSpy and resetSpy/);
});

test('testLayer from the root entry allows top-level spies that every test case clears', () => {
  let updated = false;
  testLayer({
    Layer: SpiedLayer,
    draw: false,
    spies: ['initializeState'],
    testCases: [{title: 'initialize', props: {}, spies: [], onAfterUpdate: () => (updated = true)}]
  });
  expect(updated).toBe(true);
});

test('testLayer from the root entry uses the given spy functions', () => {
  const restored: string[] = [];
  let called = false;
  testLayer({
    Layer: SpiedLayer,
    draw: false,
    createSpy: (obj, method) => vi.spyOn(obj, method as never),
    resetSpy: spy => {
      restored.push('spy');
      spy.mockRestore?.();
    },
    testCases: [
      {
        title: 'initialize',
        props: {},
        spies: ['initializeState'],
        onAfterUpdate: ({spies}) => {
          called = spies.initializeState.mock!.calls.length > 0;
        }
      }
    ]
  });
  expect(called).toBe(true);
  expect(restored).toEqual(['spy']);
});
