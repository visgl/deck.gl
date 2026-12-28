// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, test, expect, vi} from 'vitest';
import {ScatterplotLayer} from '@deck.gl/layers';
import {LoadingWidget} from '@deck.gl/widgets';
import {WidgetTester} from './common';

let testInstance: WidgetTester<any> | undefined;

afterEach(() => {
  testInstance?.destroy();
  testInstance = undefined;
});

test('LoadingWidget', async () => {
  let resolveDataLoader: (result: any[]) => void = () => {};
  const dataLoader = new Promise<any[]>(res => {
    resolveDataLoader = res;
  });
  const layer = new ScatterplotLayer({
    data: dataLoader
  });
  testInstance = new WidgetTester({
    layers: [layer],
    widgets: [new LoadingWidget()]
  });

  await testInstance.idle();
  // Spinner is shown
  const tester = testInstance;
  const getSpinners = () => tester.findElements('.deck-widget-spinner');
  expect(getSpinners()).toHaveLength(1);

  resolveDataLoader([]);
  await vi.waitUntil(() => layer.isLoaded);
  // The layer can be loaded before the next redraw updates the widget.
  await vi.waitFor(() => expect(getSpinners()).toHaveLength(0), {timeout: 5000});
});

test('LoadingWidget - onRedraw calls onLoadingChange when loading state changes', () => {
  const onLoadingChange = vi.fn();
  const widget = new LoadingWidget({onLoadingChange});
  widget.loading = true;

  widget.onRedraw({layers: [{isLoaded: false} as any]});
  expect(onLoadingChange).not.toHaveBeenCalled();

  widget.onRedraw({layers: [{isLoaded: true} as any]});
  expect(onLoadingChange).toHaveBeenCalledWith(false);
  expect(widget.loading).toBe(false);

  onLoadingChange.mockClear();

  widget.onRedraw({layers: [{isLoaded: false} as any]});
  expect(onLoadingChange).toHaveBeenCalledWith(true);
  expect(widget.loading).toBe(true);
});
