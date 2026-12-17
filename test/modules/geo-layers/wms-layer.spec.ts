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

/** Parameters of a loaded image, in the loaders.gl `GetImageParameters` shape. */
const LAST_REQUEST_PARAMETERS = {
  layers: 'roads',
  boundingBox: [
    [-10, -20],
    [30, 40]
  ],
  width: 800,
  height: 600,
  crs: 'EPSG:3857'
};

/** URL parameters shared by GetMap and the GetFeatureInfo request that follows it. */
const MAP_PARAMETER_KEYS = [
  'VERSION',
  'LAYERS',
  'STYLES',
  'BBOX',
  'WIDTH',
  'HEIGHT',
  'FORMAT',
  'CQL_FILTER'
];

/**
 * Returns the GetMap URL for the stored image parameters, and the GetFeatureInfo URL that
 * `WMSLayer#getFeatureInfoText` fetches for a click at (5, 7).
 */
async function getRequestURLs(
  wmsParameters: Record<string, unknown>,
  imageParameters: Record<string, unknown> = {}
): Promise<{mapURL: URL; featureInfoURL: URL; text: string | null}> {
  const layer = new WMSLayer({
    data: 'https://example.com/maps',
    layers: ['roads'],
    loadOptions: {wms: {wmsParameters, vendorParameters: {cql_filter: 'type=1'}}}
  });
  const imageSource = layer._createImageSource(layer.props) as WMSImageSource;
  const fetchedURLs: string[] = [];
  imageSource.fetch = async url => {
    fetchedURLs.push(url);
    return new Response('feature info');
  };
  const lastRequestParameters = {...LAST_REQUEST_PARAMETERS, ...imageParameters};
  layer.state = {imageSource, lastRequestParameters} as unknown as WMSLayer['state'];

  const text = await layer.getFeatureInfoText(5, 7);
  // `getImage` converts `boundingBox` the same way before building its GetMap URL.
  const {boundingBox, ...mapParameters} = lastRequestParameters;
  const mapURL = imageSource.getMapURL({
    ...mapParameters,
    bbox: [...boundingBox[0], ...boundingBox[1]]
  } as Parameters<WMSImageSource['getMapURL']>[0]);
  return {mapURL: new URL(mapURL), featureInfoURL: new URL(fetchedURLs[0]), text};
}

test.each([
  ['1.1.1', 'SRS', 'X', 'Y'],
  ['1.3.0', 'CRS', 'I', 'J']
])(
  'WMSLayer#getFeatureInfoText repeats the GetMap request (WMS %s)',
  async (version, crsKey, xKey, yKey) => {
    const {mapURL, featureInfoURL, text} = await getRequestURLs({
      version,
      format: 'image/jpeg',
      styles: 'night'
    });

    expect(text).toBe('feature info');
    expect(featureInfoURL.searchParams.get('REQUEST')).toBe('GetFeatureInfo');
    for (const key of [...MAP_PARAMETER_KEYS, crsKey]) {
      expect(featureInfoURL.searchParams.get(key), key).toBe(mapURL.searchParams.get(key));
    }
    expect(featureInfoURL.searchParams.get('BBOX')).toBe('-10,-20,30,40');
    expect(featureInfoURL.searchParams.get('FORMAT')).toBe('image/jpeg');
    expect(featureInfoURL.searchParams.get('STYLES')).toBe('night');
    expect(featureInfoURL.searchParams.get('CQL_FILTER')).toBe('type=1');
    expect(featureInfoURL.searchParams.get('QUERY_LAYERS')).toBe('roads');
    expect(featureInfoURL.searchParams.get('INFO_FORMAT')).toBe('text/plain');
    expect(featureInfoURL.searchParams.get(xKey)).toBe('5');
    expect(featureInfoURL.searchParams.get(yKey)).toBe('7');
  }
);

test('WMSLayer#getFeatureInfoText uses the image request FORMAT override', async () => {
  const {mapURL, featureInfoURL} = await getRequestURLs(
    {version: '1.3.0', format: 'image/jpeg'},
    {format: 'image/png'}
  );

  expect(mapURL.searchParams.get('FORMAT')).toBe('image/png');
  expect(featureInfoURL.searchParams.get('FORMAT')).toBe('image/png');
});

test('WMSLayer#getFeatureInfoText resolves to null for other image sources', async () => {
  const layer = new WMSLayer({data: 'https://example.com/maps', layers: ['roads']});
  layer.state = {
    imageSource: {getFeatureInfoText: () => Promise.reject(new Error('called'))},
    lastRequestParameters: LAST_REQUEST_PARAMETERS
  } as unknown as WMSLayer['state'];

  expect(await layer.getFeatureInfoText(5, 7)).toBeNull();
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
