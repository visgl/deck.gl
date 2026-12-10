// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {_CustomProjectionView as CustomProjectionView, LayerManager, log} from '@deck.gl/core';
import {_WMSLayer as WMSLayer} from '@deck.gl/geo-layers';
import {WMSImageSource} from '@loaders.gl/ogc/wms/bundled';
import type {ImageType} from '@loaders.gl/core/loader-utils';
import {NullDevice} from '@luma.gl/core/test-utils';

test.each(['auto', 'EPSG:3857'] as const)(
  'WMSLayer uses native EPSG:3857 bounds with srs %s',
  async srs => {
    const view = new CustomProjectionView({crs: 'EPSG:3857'});
    await view.initialize();
    const viewport = view.makeViewport({
      width: 800,
      height: 600,
      viewState: {center: [0, 0, 0], zoom: 0}
    })!;
    const source = new WMSImageSource('https://example.com/maps', {});
    vi.spyOn(source, 'getMetadata').mockResolvedValue({
      name: 'test',
      keywords: [],
      layers: [{name: 'roads', crs: ['EPSG:3857']}]
    });
    const getImage = vi
      .spyOn(source, 'getImage')
      .mockResolvedValue({width: 10, height: 10} as ImageType);
    const layer = new WMSLayer({data: source, serviceType: 'wms', layers: ['roads'], srs});
    const device = new NullDevice({});
    const manager = new LayerManager(device, {viewport});
    const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    try {
      manager.setLayers([layer]);
      await vi.runAllTimersAsync();

      const boundingBox = viewport.crs.renderingBounds.map(point => point.slice(0, 2));
      expect(getImage).toHaveBeenCalledExactlyOnceWith({
        crs: 'EPSG:3857',
        layers: ['roads'],
        boundingBox,
        width: 512,
        height: 512
      });
      expect(warn).not.toHaveBeenCalled();
      expect(layer.renderLayers().props).toMatchObject({
        bounds: boundingBox.flat(),
        coordinateSystem: 'EPSG:3857',
        _imageCoordinateSystem: 'default'
      });
    } finally {
      manager.finalize();
      device.destroy();
      vi.useRealTimers();
      warn.mockRestore();
    }
  }
);
