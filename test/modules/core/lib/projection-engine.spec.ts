// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Timeline} from '@luma.gl/engine';
import {test, expect, vi} from 'vitest';
import {
  _CameraLight as CameraLight,
  Deck,
  LayerManager,
  WebMercatorViewport,
  _CustomProjectionView as CustomProjectionView
} from '@deck.gl/core';
import {HeatmapLayer} from '@deck.gl/aggregation-layers';
import {MaskExtension, type MaskExtensionProps} from '@deck.gl/extensions';
import {ScatterplotLayer} from '@deck.gl/layers';
import ViewManager from '@deck.gl/core/lib/view-manager';
import {defaultProjectionEngine, resolveCRS} from '@deck.gl/core/utils/crs';
import type {CRSEngine, CRSDescriptor} from '@math.gl/geospatial/projection-core';
import {device} from '@deck.gl/test-utils/vitest';
import {createTestCRS} from '../viewports/test-crs';

function engine(getCRS: CRSEngine['getCRS']): CRSEngine {
  return {
    getCRS,
    createProjection: defaultProjectionEngine.createProjection.bind(defaultProjectionEngine),
    createProjectionAsync:
      defaultProjectionEngine.createProjectionAsync.bind(defaultProjectionEngine)
  };
}
function descriptor(factor: number) {
  const crs = createTestCRS({
    signature: 'same-crs',
    converter: {
      forward: ([x, y, z = 0]) => [x * factor, y, z],
      inverse: ([x, y, z = 0]) => [x / factor, y, z]
    }
  });
  return {...crs, executionIdentity: {...crs.executionIdentity!, revision: String(factor)}};
}
const viewState = {center: [0, 0, 0] as [number, number, number], zoom: 0};
const dimensions = {
  timeline: new Timeline(),
  eventManager: null,
  width: 400,
  height: 300,
  viewState
};

test('shared custom views remain isolated and engine replacement discards stale results', async () => {
  let complete!: (crs: CRSDescriptor) => void;
  const a = engine(
    vi.fn(
      () =>
        new Promise<CRSDescriptor>(resolve => {
          complete = resolve;
        })
    )
  );
  const b = engine(vi.fn(async () => descriptor(2)));
  const shared = new CustomProjectionView({id: 'map', crs: 'engine-view'});
  const first = new ViewManager({views: [shared], projectionEngine: a, ...dimensions});
  const second = new ViewManager({views: [shared], projectionEngine: b, ...dimensions});
  try {
    expect(first.getView('map')).toBe(shared);
    expect(second.getView('map')).toBe(shared);
    await shared.initialize({projectionEngine: b});
    second.updateViewports();
    const secondViewport = second.getViewports()[0];
    expect(secondViewport.crs!.converter.WGS84.from([3, 0])).toEqual([6, 0, 0]);
    expect(shared.makeViewport({...dimensions, projectionEngine: b})!.crs).toBe(secondViewport.crs);
    expect(first.getViewports()).toHaveLength(0);
    first.setProps({projectionEngine: b});
    expect(first.getViewports()).toHaveLength(1);
    complete(descriptor(1));
    await resolveCRS('engine-view', a);
    first.updateViewports();
    expect(first.getViewports()[0].crs).toBe(secondViewport.crs);
    expect(second.getViewports()[0]).toBe(secondViewport);
    first.setProps({projectionEngine: null, views: [new CustomProjectionView({crs: 'EPSG:3857'})]});
    await first.views[0].initialize();
    first.updateViewports();
    expect(first.getViewports()[0].crs!.projection).toBe('merc');
  } finally {
    first.finalize();
    second.finalize();
  }
});

test('Deck forwards the engine at creation and replacement without taking ownership', async () => {
  const a = {...engine(vi.fn(async () => descriptor(2))), dispose: vi.fn()};
  const b = {...engine(vi.fn(async () => descriptor(4))), dispose: vi.fn()};
  const errors = vi.fn();
  const layer = new ScatterplotLayer({
    id: 'deck-engine-source',
    data: [{position: [8, 3, 0]}],
    coordinateSystem: 'deck-source'
  });
  const deck = new Deck({
    device,
    width: 400,
    height: 300,
    views: new CustomProjectionView({crs: 'deck-target'}),
    initialViewState: viewState,
    projectionEngine: a,
    layers: [layer],
    onError: errors
  });
  try {
    await vi.waitFor(() => expect(layer.isLoaded && Boolean(layer.internalState)).toBe(true));
    expect(layer.context.projectionEngine).toBe(a);
    expect(deck.getViewports()[0].crs!.converter.WGS84.from([3, 0])).toEqual([6, 0, 0]);
    deck.setProps({projectionEngine: b});
    await vi.waitFor(() => {
      expect(deck.getViewports()[0]?.crs!.converter.WGS84.from([3, 0])).toEqual([12, 0, 0]);
      expect(layer.isLoaded).toBe(true);
      expect(layer.context.projectionEngine).toBe(b);
      expect(layer.internalState?.sourceCrs?.executionIdentity?.revision).toBe('4');
    });
    const light = new CameraLight().getProjectedLight({layer});
    expect(Array.from(light.position).every(Number.isFinite)).toBe(true);
    expect(a.getCRS).toHaveBeenCalledWith('deck-source');
    expect(b.getCRS).toHaveBeenCalledWith('deck-source');
    expect(errors).not.toHaveBeenCalled();
  } finally {
    deck.finalize();
  }
  expect(a.dispose).not.toHaveBeenCalled();
  expect(b.dispose).not.toHaveBeenCalled();
});

test('masked heatmaps project with the source resolved by the layer engine', async () => {
  const projectionEngine = engine(vi.fn(async () => descriptor(2)));
  await resolveCRS('heatmap-source', projectionEngine);
  const viewport = new WebMercatorViewport({width: 400, height: 300, zoom: 2});
  const manager = new LayerManager(device, {viewport, projectionEngine});
  const layer = new HeatmapLayer<{position: [number, number]}, MaskExtensionProps>({
    data: [{position: [1, 2]}],
    coordinateSystem: 'heatmap-source',
    weightsTextureSize: 32,
    extensions: [new MaskExtension()],
    maskId: 'mask'
  });
  try {
    manager.setLayers([layer]);
    layer._updateAggregationMask({maskChannels: {mask: {index: 0, bounds: [0, 0, 5, 5]}}}, true);
    expect(layer.state.isWeightMapDirty).toBe(false);
  } finally {
    manager.finalize();
  }
});

test('returning to a pending engine reports its rejection once', async () => {
  let reject!: (reason: Error) => void;
  const a = engine(
    () =>
      new Promise<CRSDescriptor>((_, fail) => {
        reject = fail;
      })
  );
  const b = engine(async () => descriptor(2));
  const view = new CustomProjectionView({crs: 'pending-target'});
  const onError = vi.fn();
  const manager = new ViewManager({...dimensions, views: [view], projectionEngine: a, onError});
  try {
    manager.setProps({projectionEngine: b});
    manager.setProps({projectionEngine: a});
    const error = new Error('target unavailable');
    reject(error);
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(error));
    expect(onError).toHaveBeenCalledOnce();
  } finally {
    manager.finalize();
  }
});
