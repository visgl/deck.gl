// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {MapView, LayerManager, GlobeView, GlobeViewport} from '@deck.gl/core';
import type {Layer} from '@deck.gl/core';
import {ScatterplotLayer, SolidPolygonLayer} from '@deck.gl/layers';
import {GridLayer} from '@deck.gl/aggregation-layers';
import MaskEffect from '@deck.gl/extensions/mask/mask-effect';
import {lngLatToMercatorCommon} from '@deck.gl/extensions/utils/projection-utils';
import * as FIXTURES from 'deck.gl-test/data';
import {resolveCRS} from '@deck.gl/core/utils/crs';
import {device} from '@deck.gl/test-utils/vitest';

const testViewport = new MapView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: -122, latitude: 37, zoom: 13}
});

// GlobeView hands off to WebMercatorViewport above zoom 12; zoom 10 exercises GlobeViewport
const globeViewport = new GlobeView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: -122, latitude: 37, zoom: 10}
});

const TEST_MASK_LAYER = new SolidPolygonLayer({
  id: 'test-mask-layer',
  data: {polygon: FIXTURES.polygons[0]},
  operation: 'mask'
});

const TEST_LAYER = new SolidPolygonLayer({
  data: FIXTURES.polygons.slice(0, 3),
  getPolygon: f => f
});

test('MaskEffect#constructor', () => {
  const maskEffect = new MaskEffect();
  expect(maskEffect, 'Mask effect created').toBeTruthy();
  expect(maskEffect.useInPicking, 'Mask effect enabled for picking render').toBeTruthy();
  expect(maskEffect.masks).not.toBe('Mask effect disabled by default');
  maskEffect.cleanup();
});

test('MaskEffect#setup, cleanup', () => {
  const maskEffect = new MaskEffect();

  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([TEST_MASK_LAYER, TEST_LAYER]);
  layerManager.updateLayers();

  maskEffect.setup({device});
  maskEffect.preRender({
    pass: 'screen',
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport,
    viewports: [testViewport]
  });

  expect(maskEffect.masks, 'Masking is enabled').toBeTruthy();
  expect(maskEffect.dummyMaskMap, 'Dummy mask map is created').toBeTruthy();
  expect(maskEffect.maskPass, 'Mask pass is created').toBeTruthy();
  expect(maskEffect.maskMap, 'Mask map is created').toBeTruthy();

  maskEffect.cleanup();

  expect(maskEffect.masks, 'Masking is disabled').toBeFalsy();
  expect(maskEffect.dummyMaskMap, 'Dummy mask map is deleted').toBeFalsy();
  expect(maskEffect.maskPass, 'Mask pass is deleted').toBeFalsy();
  expect(maskEffect.maskMap, 'Mask map is deleted').toBeFalsy();

  layerManager.finalize();
});

/* eslint-disable max-statements */
test('MaskEffect#update', () => {
  const maskEffect = new MaskEffect();
  maskEffect.setup({device});

  const TEST_MASK_LAYER2 = TEST_MASK_LAYER.clone({id: 'test-mask-layer-2'});
  const TEST_MASK_LAYER2_ALT = TEST_MASK_LAYER.clone({
    id: 'test-mask-layer-2',
    data: [{polygon: FIXTURES.polygons[1]}]
  });
  const TEST_MASK_LAYER3 = TEST_MASK_LAYER.clone({id: 'test-mask-layer-3'});

  const layerManager = new LayerManager(device, {viewport: testViewport});

  const preRenderWithLayers = (layers, description) => {
    console.log(description);
    layerManager.setLayers(layers);
    layerManager.updateLayers();
    maskEffect.preRender({
      pass: 'screen',
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      viewports: [testViewport]
    });
  };

  preRenderWithLayers([TEST_MASK_LAYER, TEST_LAYER], 'Initial render');

  let parameters = maskEffect.getShaderModuleProps(TEST_LAYER).mask;
  expect(parameters.maskMap, 'Mask map is in parameters').toBe(maskEffect.maskMap);
  let mask = parameters.maskChannels['test-mask-layer'];
  expect(mask?.index, 'Mask is rendered in channel 0').toBe(0);
  expect(mask?.bounds, 'Mask has bounds').toBeTruthy();
  let bounds = mask.bounds;

  preRenderWithLayers([TEST_MASK_LAYER, TEST_LAYER, TEST_MASK_LAYER2], 'Add second mask');

  parameters = maskEffect.getShaderModuleProps(TEST_LAYER).mask;
  mask = parameters.maskChannels['test-mask-layer'];
  expect(mask?.index, 'Mask is rendered in channel 0').toBe(0);
  expect(mask?.bounds, 'Using cached mask bounds').toBe(bounds);
  mask = parameters.maskChannels['test-mask-layer-2'];
  expect(mask?.bounds, 'Second mask has bounds').toBeTruthy();
  expect(mask?.index, 'Second mask is rendered in channel 1').toBe(1);
  bounds = mask.bounds;

  preRenderWithLayers([TEST_LAYER, TEST_MASK_LAYER2], 'Remove first mask');

  parameters = maskEffect.getShaderModuleProps(TEST_LAYER).mask;
  mask = parameters.maskChannels['test-mask-layer'];
  expect(mask, 'Mask is removed').toBeFalsy();
  mask = parameters.maskChannels['test-mask-layer-2'];
  expect(mask?.index, 'Second mask is rendered in channel 1').toBe(1);
  expect(mask?.bounds, 'Using cached mask bounds').toBe(bounds);

  preRenderWithLayers(
    [TEST_LAYER, TEST_MASK_LAYER2_ALT, TEST_MASK_LAYER3],
    'Update second mask, add third'
  );

  parameters = maskEffect.getShaderModuleProps(TEST_LAYER).mask;
  mask = parameters.maskChannels['test-mask-layer-2'];
  expect(mask?.index, 'Second mask is rendered in channel 1').toBe(1);
  expect(mask?.bounds, 'Second mask is updated').not.toBe(bounds);
  mask = parameters.maskChannels['test-mask-layer-3'];
  expect(mask?.index, 'New mask is rendered in channel 0').toBe(0);

  maskEffect.cleanup();
  layerManager.finalize();
});

test('MaskEffect#globe', () => {
  expect(globeViewport, 'Test viewport is a GlobeViewport').toBeInstanceOf(GlobeViewport);

  const maskEffect = new MaskEffect();
  maskEffect.setup({device});

  const polygon = FIXTURES.polygons[0];
  const GLOBE_MASK_LAYER = new SolidPolygonLayer({
    id: 'globe-mask-layer',
    data: [polygon],
    getPolygon: f => f,
    operation: 'mask'
  });

  const layerManager = new LayerManager(device, {viewport: globeViewport});
  layerManager.setLayers([GLOBE_MASK_LAYER, TEST_LAYER]);
  layerManager.updateLayers();
  maskEffect.preRender({
    pass: 'screen',
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport,
    viewports: [globeViewport]
  });

  const mask = maskEffect.getShaderModuleProps().mask.maskChannels?.['globe-mask-layer'];
  expect(mask, 'Mask is rendered under GlobeViewport').toBeTruthy();
  const bounds = mask.bounds;
  expect(bounds.every(Number.isFinite), 'Mask bounds are finite').toBe(true);
  expect(bounds[0] < bounds[2] && bounds[1] < bounds[3], 'Mask bounds are ordered').toBe(true);

  // The mask texture is rendered in a flat Mercator viewport fitted to the polygon (border of
  // 1px in 2048), so its lng/lat bounds must contain the polygon and hug it in one dimension
  const positions: number[][] = [];
  const collect = c => (typeof c[0] === 'number' ? positions.push(c) : c.forEach(collect));
  collect(polygon);
  const lngs = positions.map(p => p[0]);
  const lats = positions.map(p => p[1]);
  const polygonBounds = [
    Math.min(...lngs),
    Math.min(...lats),
    Math.max(...lngs),
    Math.max(...lats)
  ];
  expect(bounds[0] <= polygonBounds[0], 'Mask bounds contain polygon (min lng)').toBe(true);
  expect(bounds[1] <= polygonBounds[1], 'Mask bounds contain polygon (min lat)').toBe(true);
  expect(bounds[2] >= polygonBounds[2], 'Mask bounds contain polygon (max lng)').toBe(true);
  expect(bounds[3] >= polygonBounds[3], 'Mask bounds contain polygon (max lat)').toBe(true);

  const [bx0, by0] = lngLatToMercatorCommon([bounds[0], bounds[1]]);
  const [bx1, by1] = lngLatToMercatorCommon([bounds[2], bounds[3]]);
  const [px0, py0] = lngLatToMercatorCommon([polygonBounds[0], polygonBounds[1]]);
  const [px1, py1] = lngLatToMercatorCommon([polygonBounds[2], polygonBounds[3]]);
  const fit = Math.min((bx1 - bx0) / (px1 - px0), (by1 - by0) / (py1 - py0));
  expect(fit, 'Mask viewport is fitted to the polygon in Mercator space').toBeCloseTo(1, 2);

  maskEffect.cleanup();
  layerManager.finalize();
});

test('MaskEffect publishes the mask viewport bounds regardless of source coordinates', () => {
  const maskEffect = new MaskEffect();
  maskEffect.setup({device});
  const render = vi.spyOn(maskEffect.maskPass, 'render');
  const layerManager = new LayerManager(device, {viewport: testViewport});
  const masks = [
    TEST_MASK_LAYER.clone({
      data: [
        {
          polygon: [
            [-122, 37],
            [-121.999, 37],
            [-121.999, 37.001],
            [-122, 37.001]
          ]
        }
      ]
    }),
    TEST_MASK_LAYER.clone({
      coordinateSystem: 'meter-offsets',
      coordinateOrigin: [-122, 37, 0],
      data: [
        {
          polygon: [
            [0, 0],
            [100, 0],
            [100, 100],
            [0, 100]
          ]
        }
      ]
    })
  ];
  try {
    for (const layer of masks) {
      layerManager.setLayers([layer]);
      maskEffect.preRender({
        pass: 'screen',
        layers: layerManager.getLayers(),
        onViewportActive: layerManager.activateViewport,
        viewports: [testViewport]
      });
      const mask = maskEffect.getShaderModuleProps().mask.maskChannels!['test-mask-layer'];
      const maskViewport = render.mock.lastCall![0].viewports[0];
      expect(maskViewport).toBeTruthy();
      expect(mask.bounds).toEqual(maskViewport.getBounds());
    }
  } finally {
    maskEffect.cleanup();
    layerManager.finalize();
  }
});

test('MaskEffect#preRender ignores the layerFilter of one draw', () => {
  const deckLayerFilter = vi.fn(() => true);
  const maskEffect = new MaskEffect();
  maskEffect.setup({device, deck: {props: {layerFilter: deckLayerFilter}}} as any);

  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([TEST_MASK_LAYER, TEST_LAYER]);
  layerManager.updateLayers();

  const spy = vi.spyOn((maskEffect as any).maskPass, 'render');

  // An interleaved overlay draws one map slot with a filter for that slot only
  const slotLayerFilter = vi.fn(() => false);
  maskEffect.preRender({
    pass: 'screen',
    layers: layerManager.getLayers(),
    layerFilter: slotLayerFilter,
    onViewportActive: layerManager.activateViewport,
    viewports: [testViewport]
  } as any);

  expect(spy, 'Mask renders').toHaveBeenCalledTimes(1);
  expect(spy.mock.calls[0][0].layerFilter, 'Mask uses the deck layerFilter').toBe(deckLayerFilter);

  maskEffect.cleanup();
  layerManager.finalize();
});

/** Converts longitude and latitude to EPSG:3857 meters. */
function toWebMercatorMeters(lng: number, lat: number): [number, number] {
  const radius = 6378137;
  return [
    (lng * Math.PI * radius) / 180,
    radius * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
  ];
}

for (const testCase of [
  {
    title: 'lnglat-offsets',
    props: {coordinateSystem: 'lnglat-offsets', coordinateOrigin: [-122, 37, 0]},
    toPosition: (dx: number, dy: number) => [dx, dy]
  },
  {
    title: 'modelMatrix',
    props: {modelMatrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.002, 0.001, 0, 1]},
    toPosition: (dx: number, dy: number) => [-122 + dx, 37 + dy]
  },
  {
    title: 'EPSG:3857 with dataBounds',
    // Web Mercator meters are preprojected to longitude and latitude
    props: {coordinateSystem: 'EPSG:3857'},
    toPosition: (dx: number, dy: number) => toWebMercatorMeters(-122 + dx, 37 + dy),
    gridProps: {
      dataBounds: [
        [...toWebMercatorMeters(-122, 37), 0],
        [...toWebMercatorMeters(-121.998, 37.002), 0]
      ]
    }
  }
]) {
  test(`MaskEffect bounds an aggregation layer like its points: ${testCase.title}`, async () => {
    const {coordinateSystem} = testCase.props as {coordinateSystem?: string};
    // Layers wait for a projected CRS to load before they initialize
    if (coordinateSystem) await resolveCRS(coordinateSystem);
    const data: number[][] = [];
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 10; j++) data.push(testCase.toPosition(i * 0.0002, j * 0.0002));
    }
    const layerProps = {
      id: 'aggregation-mask',
      data,
      getPosition: (d: number[]) => d,
      operation: 'mask',
      ...testCase.props
    } as const;

    /** Pre-renders one mask layer; returns its mask bounds and how often the mask redrew after warm-up. */
    const renderMask = (layer: Layer) => {
      const maskEffect = new MaskEffect();
      maskEffect.setup({device});
      const render = vi.spyOn(maskEffect.maskPass, 'render');
      const layerManager = new LayerManager(device, {viewport: testViewport});
      layerManager.setProps({
        onError: error => {
          throw error;
        }
      });
      try {
        layerManager.setLayers([layer]);
        // The first frames add the aggregation layer's sublayers, which changes the mask
        for (let frame = 0; frame < 4; frame++) {
          if (frame === 2) render.mockClear();
          layerManager.updateLayers();
          maskEffect.preRender({
            pass: 'screen',
            layers: layerManager.getLayers(),
            onViewportActive: layerManager.activateViewport,
            viewports: [testViewport]
          });
        }
        const mask = maskEffect.getShaderModuleProps().mask.maskChannels!['aggregation-mask'];
        return {bounds: mask.bounds, redrawCount: render.mock.calls.length};
      } finally {
        maskEffect.cleanup();
        layerManager.finalize();
      }
    };

    const expected = renderMask(new ScatterplotLayer(layerProps as any));
    const actual = renderMask(
      new GridLayer({...layerProps, ...testCase.gridProps, cellSize: 50} as any)
    );
    expect(actual.redrawCount, 'Mask is not redrawn for unchanged data').toBe(0);
    for (let i = 0; i < 4; i++) {
      expect(actual.bounds[i], `Mask bounds[${i}] match the points`).toBeCloseTo(
        expected.bounds[i],
        6
      );
    }
  });
}
