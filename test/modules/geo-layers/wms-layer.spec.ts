// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// deck.gl, MIT license

import {test, expect} from 'vitest';
import {generateLayerTests, testLayerAsync} from '@deck.gl/test-utils/vitest';
import {_WMSLayer as WMSLayer} from '@deck.gl/geo-layers';
import {WMSImageSource} from '@loaders.gl/ogc/wms/bundled';
import {projectionEngine} from '@math.gl/geospatial/projection';
import {WGS84ToPseudoMercator} from '@deck.gl/geo-layers/wms-layer/utils';
import {equals} from '@math.gl/core/matrix';

test.each([undefined, 'wms'] as const)('WMSLayer creates a URL source (%s)', serviceType => {
  const data = 'https://example.com/maps';
  const loadOptions = {wms: {wmsParameters: {version: '1.1.1'}}};
  const layer = new WMSLayer(serviceType ? {data, loadOptions, serviceType} : {data, loadOptions});

  const source = layer._createImageSource(layer.props);
  expect(source).toBeInstanceOf(WMSImageSource);
  expect(source).toMatchObject({wmsParameters: {version: '1.1.1'}});
});

test('WMSLayer#getFeatureInfoText sends the last image request as a WMS bbox', async () => {
  const requests: Record<string, unknown>[] = [];
  const imageSource = {
    getFeatureInfoText: async (parameters: Record<string, unknown>) => {
      requests.push(parameters);
      return 'feature info';
    }
  };
  const layer = new WMSLayer({data: 'https://example.com/maps', layers: ['roads']});
  layer.state = {
    imageSource,
    lastRequestParameters: {
      layers: ['roads'],
      boundingBox: [
        [-10, -20],
        [30, 40]
      ],
      width: 800,
      height: 600,
      crs: 'EPSG:3857'
    }
  } as unknown as WMSLayer['state'];

  expect(await layer.getFeatureInfoText(5, 7)).toBe('feature info');
  expect(requests).toEqual([
    {
      layers: ['roads'],
      bbox: [-10, -20, 30, 40],
      width: 800,
      height: 600,
      crs: 'EPSG:3857',
      query_layers: ['roads'],
      x: 5,
      y: 7,
      info_format: 'application/vnd.ogc.gml'
    }
  ]);
});

test.skip('WMSLayer', async () => {
  const testCases = generateLayerTests({
    Layer: WMSLayer,
    sampleProps: {
      data: 'https://ows.terrestris.de/osm/service',
      serviceType: 'wms',
      layers: ['OSM-WMS']
    },
    assert: (cond, msg) => expect(cond, msg).toBeTruthy(),
    onBeforeUpdate: ({testCase}) => console.log(testCase.title)
  });
  await testLayerAsync({Layer: WMSLayer, testCases, onError: err => expect(err).toBeFalsy()});
});

test('EPSG:4326 -> EPSG:3857', () => {
  const projConverter = projectionEngine.createProjection({from: 'EPSG:4326', to: 'EPSG:3857'});

  const testCases = [
    [-180, -85.06], // bound min
    [180, 85.06], // bound max
    [-122.45, 37.78], // SF
    [-0.122, 51.51], // London
    [-58.59, -34.62], // Buenos Aires
    [174.57, -36.86] // Aukland
  ];

  for (const coord of testCases) {
    const actual = WGS84ToPseudoMercator(coord);
    const expected = projConverter.project(coord);
    // console.log(actual);
    // console.log(expected);
    expect(equals(actual, expected), 'matches projection output').toBeTruthy();
  }
});
