// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {LayerManager, Viewport} from '@deck.gl/core';
import {SolidPolygonLayer} from '@deck.gl/layers';
import {NullDevice} from '@luma.gl/core/test-utils';

test('SolidPolygonLayer draws empty sides and wireframes with zero instances', () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const renderPass = device.beginRenderPass({});
  manager.context.renderPass = renderPass;
  const layer = new SolidPolygonLayer({data: [], extruded: true, wireframe: true});

  try {
    manager.setLayers([layer]);
    const {sideModel, wireframeModel} = layer.state;
    const sideCount = vi.spyOn(sideModel!, 'setInstanceCount');
    const wireframeCount = vi.spyOn(wireframeModel!, 'setInstanceCount');

    layer.draw({});

    expect(wireframeCount).toHaveBeenCalledExactlyOnceWith(0);
    expect(sideCount).toHaveBeenCalledExactlyOnceWith(0);
  } finally {
    vi.restoreAllMocks();
    manager.finalize();
    renderPass.end();
    device.destroy();
  }
});
