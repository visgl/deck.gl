// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// deck.gl, MIT license

import {test, expect, vi} from 'vitest';
import {generateLayerTests, testInitializeLayer, testLayerAsync} from '@deck.gl/test-utils/vitest';
import {
  _CustomProjectionView as CustomProjectionView,
  WebMercatorViewport,
  log
} from '@deck.gl/core';
import type {Viewport} from '@deck.gl/core';
import {_WMSLayer as WMSLayer} from '@deck.gl/geo-layers';
import type {WMSLayerProps} from '@deck.gl/geo-layers';
import type {BitmapLayer} from '@deck.gl/layers';
import {WMSImageSource} from '@loaders.gl/ogc/wms/bundled';
import type {ImageSource} from '@loaders.gl/ogc/wms';
import type {
  GetImageParameters,
  ImageSourceMetadata,
  ImageType
} from '@loaders.gl/core/loader-utils';
import {projectionEngine} from '@math.gl/geospatial/projection';
import {WGS84ToPseudoMercator} from '@deck.gl/geo-layers/wms-layer/utils';
import {equals} from '@math.gl/core/matrix';

/** PROJ definition of the ETRS89 / LAEA Europe CRS. */
const LAEA_CRS = '+proj=laea +lat_0=52 +lon_0=10 +x_0=4321000 +y_0=3210000 +ellps=GRS80 +units=m';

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

/** Returns an image source that records each GetMap request instead of fetching. */
function createRecordingImageSource(
  getMetadata: ImageSource['getMetadata'] = async () => ({
    name: 'recording',
    keywords: [],
    layers: []
  }),
  acceptedCrs?: string
) {
  const requests: GetImageParameters[] = [];
  const imageSource: ImageSource = {
    getMetadata,
    async getImage(parameters: GetImageParameters): Promise<ImageType> {
      requests.push(parameters);
      if (acceptedCrs && parameters.crs !== acceptedCrs) {
        throw new Error('InvalidCRS');
      }
      // The layer only passes the image through to BitmapLayer.
      return {width: 10, height: 10} as unknown as ImageType;
    }
  };
  return {imageSource, requests};
}

/** Mount a WMS layer and let the test request images without waiting for the debounce. */
function initializeRecordingLayer(viewport: Viewport, srs?: WMSLayerProps['srs']) {
  const {imageSource, requests} = createRecordingImageSource();
  const layer = new WMSLayer({
    data: imageSource,
    layers: ['test-layer'],
    srs
  });
  const {finalize} = testInitializeLayer({
    layer,
    viewport,
    finalize: false,
    onError: error => expect(error).toBeFalsy()
  });
  clearTimeout(layer.state._timeoutId);
  return {layer, requests, finalize};
}

test.each(['EPSG:4326', 'auto'] as const)('WMSLayer in Web Mercator with srs %s', async srs => {
  const viewport = new WebMercatorViewport({
    width: 800,
    height: 600,
    longitude: -72,
    latitude: 40,
    zoom: 6
  });
  const {layer, requests, finalize} = initializeRecordingLayer(viewport, srs);
  try {
    await layer.loadImage(viewport, 'test');
    const bounds = viewport.getBounds();
    const min: [number, number] = [bounds[0], bounds[1]];
    const max: [number, number] = [bounds[2], bounds[3]];
    expect(requests).toEqual([
      {
        crs: srs === 'auto' ? 'EPSG:3857' : 'EPSG:4326',
        width: 800,
        height: 600,
        layers: ['test-layer'],
        boundingBox:
          srs === 'auto' ? [WGS84ToPseudoMercator(min), WGS84ToPseudoMercator(max)] : [min, max]
      }
    ]);
    expect(layer.renderLayers().props).toMatchObject({
      bounds,
      coordinateSystem: 'default',
      _imageCoordinateSystem: srs === 'auto' ? 'cartesian' : 'lnglat'
    });
  } finally {
    finalize();
  }
});

test.each([
  {
    crs: 'EPSG:32632',
    srs: 'EPSG:32632',
    center: [9, 45, 0],
    zoom: 8,
    // UTM zone 32N's central meridian at 45°N, with a 305.75 m/pixel view scale.
    bounds: [377701, 4891226, 622299, 5074675],
    width: 800,
    height: 600
  },
  {
    crs: 'EPSG:32648',
    srs: 'EPSG:32648',
    center: [105, 45, 0],
    zoom: 6,
    // UTM rendering bounds extend across zone edges, so the full view fits at 1223 m/pixel.
    bounds: [10803, 4616053, 989197, 5349848],
    width: 800,
    height: 600
  },
  {
    crs: LAEA_CRS,
    srs: 'EPSG:3035',
    center: [10, 52, 0],
    zoom: 5,
    // LAEA false origin at the center, with a 2446 m/pixel view scale.
    bounds: [3342606, 2476205, 5299394, 3943795],
    width: 800,
    height: 600
  },
  {
    crs: '+proj=eqc +R=6378137 +units=m',
    srs: 'EPSG:4087',
    center: [0, 0, 0],
    zoom: 0,
    // The viewport extends past the projection's global bounds on all four sides.
    bounds: [-20037508, -10018754, 20037508, 10018754],
    width: 512,
    height: 256
  }
])(
  'WMSLayer requests and places native imagery in $crs',
  async ({crs, srs, center, zoom, bounds, width, height}) => {
    const view = new CustomProjectionView({crs, resolution: 16});
    await view.initialize();
    const viewport = view.makeViewport({
      width: 800,
      height: 600,
      viewState: {center: center as [number, number, number], zoom}
    })!;
    const {layer, requests, finalize} = initializeRecordingLayer(viewport, srs);
    const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    try {
      await layer.loadImage(viewport, 'test');
      expect(warn).not.toHaveBeenCalled();
      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatchObject({
        crs: srs,
        width,
        height,
        layers: ['test-layer']
      });
      const requestedBounds = requests[0].boundingBox.flat();
      requestedBounds.forEach((value, axis) => expect(value).toBeCloseTo(bounds[axis], -1));
      if (zoom === 0) {
        expect(requestedBounds).toEqual(
          viewport.crs.renderingBounds.flatMap(point => point.slice(0, 2))
        );
      }
      const bitmap = layer.renderLayers() as BitmapLayer;
      expect(bitmap.props).toMatchObject({
        bounds: requestedBounds,
        coordinateSystem: viewport.crs.signature,
        _imageCoordinateSystem: 'default'
      });
      expect(viewport.getPreprojection(viewport.crs).preproject).toBeNull();
    } finally {
      warn.mockRestore();
      finalize();
    }
  }
);

/** Create a viewport in UTM zone 32N for the capabilities tests. */
async function createUtmViewport(width = 800, height = 600) {
  const view = new CustomProjectionView({crs: 'EPSG:32632', resolution: 16});
  await view.initialize();
  return view.makeViewport({
    width,
    height,
    viewState: {center: [9, 45, 0], zoom: 8}
  })!;
}

/** WMS 1.3.0 capabilities with repeated, singleton and inherited CRS entries. */
const WMS_CAPABILITIES_XML = `<?xml version="1.0" encoding="UTF-8"?>
<WMS_Capabilities version="1.3.0" xmlns="http://www.opengis.net/wms">
  <Service><Name>WMS</Name><Title>CRS test service</Title></Service>
  <Capability>
    <Layer>
      <Title>Test layers</Title>
      <Layer>
        <Name>multiple-crs</Name><Title>Multiple CRSs</Title>
        <CRS>EPSG:32632</CRS><CRS>EPSG:4326</CRS>
      </Layer>
      <Layer>
        <Name>single-crs</Name><Title>Single CRS</Title>
        <CRS>EPSG:32632</CRS>
      </Layer>
      <Layer>
        <Title>Parent layer</Title>
        <CRS>EPSG:32632</CRS><CRS>EPSG:4326</CRS>
        <Layer><Name>inherited-crs</Name><Title>Inherited CRS</Title></Layer>
      </Layer>
    </Layer>
  </Capability>
</WMS_Capabilities>`;

test.each([
  {name: 'multiple-crs', expectedCrs: 'EPSG:32632'},
  // Needs @loaders.gl/ogc 5.0.4 or later: earlier parsers drop a layer's only CRS.
  {name: 'single-crs', expectedCrs: 'EPSG:32632'},
  {name: 'inherited-crs', expectedCrs: 'EPSG:32632'}
])('WMSLayer selects the GetMap CRS from capabilities XML for $name', async testCase => {
  const {name, expectedCrs} = testCase;
  const viewport = await createUtmViewport(1, 1);
  const requests: URLSearchParams[] = [];
  const onMetadataLoad = vi.fn();
  const layer = new WMSLayer({
    data: 'https://example.com/maps',
    serviceType: 'wms',
    srs: 'auto',
    layers: [name],
    onMetadataLoad,
    loadOptions: {
      core: {
        async fetch(url: string) {
          const query = new URL(url).searchParams;
          if (query.get('REQUEST') === 'GetCapabilities') {
            return new Response(WMS_CAPABILITIES_XML, {headers: {'Content-Type': 'text/xml'}});
          }
          requests.push(query);
          // A transparent 1×1 PNG matching the requested viewport dimensions.
          const png =
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4AWMAAQAABQABNtCI3QAAAABJRU5ErkJggg==';
          return new Response(
            Uint8Array.from(atob(png), byte => byte.charCodeAt(0)),
            {
              headers: {'Content-Type': 'image/png'}
            }
          );
        }
      }
    }
  });
  const {finalize} = testInitializeLayer({layer, viewport, finalize: false});
  clearTimeout(layer.state._timeoutId);
  try {
    await vi.waitFor(() => expect(onMetadataLoad).toHaveBeenCalledOnce());
    await layer.loadImage(viewport, 'test');
    expect(requests).toHaveLength(1);
    expect(requests[0].get('REQUEST')).toBe('GetMap');
    expect(requests[0].get('CRS'), name).toBe(expectedCrs);
    expect(layer.state.image).toBeDefined();
  } finally {
    finalize();
  }
});

test.each([
  {
    title: 'a source that only accepts EPSG:4326',
    layers: ['geographic'],
    advertisedLayers: [{name: 'geographic', crs: ['EPSG:4326']}],
    acceptedCrs: 'EPSG:4326',
    expectedCrs: 'EPSG:4326'
  },
  {
    title: 'layers with mixed CRS support',
    layers: ['projected', 'geographic'],
    advertisedLayers: [
      {name: 'projected', crs: ['EPSG:4326', 'EPSG:32632']},
      {name: 'geographic', crs: ['EPSG:4326']}
    ],
    expectedCrs: 'EPSG:4326'
  },
  {
    title: 'layers with direct and inherited CRS support',
    layers: ['projected', 'child'],
    advertisedLayers: [
      {name: 'projected', crs: ['EPSG:32632']},
      {crs: ['EPSG:32632'], layers: [{layers: [{name: 'child', crs: ['EPSG:4326']}]}]}
    ],
    expectedCrs: 'EPSG:32632'
  },
  {
    title: 'a source with no capabilities',
    layers: ['test-layer'],
    advertisedLayers: [],
    expectedCrs: 'EPSG:4326'
  },
  {
    title: 'a failed capabilities request',
    layers: ['test-layer'],
    expectedCrs: 'EPSG:4326'
  },
  {
    title: 'an explicit view CRS and a failed capabilities request',
    layers: ['test-layer'],
    srs: 'EPSG:32632',
    expectedCrs: 'EPSG:32632'
  }
])('WMSLayer selects the request CRS for $title', async testCase => {
  const {layers, advertisedLayers, acceptedCrs, srs, expectedCrs} = testCase;
  const viewport = await createUtmViewport();
  const {imageSource, requests} = createRecordingImageSource(async () => {
    if (!advertisedLayers) {
      throw new Error('Capabilities unavailable');
    }
    return {name: 'recording', keywords: [], layers: advertisedLayers};
  }, acceptedCrs);
  const onError = vi.fn();
  const layer = new WMSLayer({
    data: imageSource,
    serviceType: 'wms',
    layers,
    ...(srs && {srs}),
    onMetadataLoadError: vi.fn(),
    onImageLoadError: vi.fn()
  });
  vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
  const {finalize} = testInitializeLayer({layer, viewport, finalize: false, onError});
  try {
    await vi.runAllTimersAsync();
    expect(requests).toEqual([expect.objectContaining({crs: expectedCrs, layers})]);
    expect(onError).not.toHaveBeenCalled();
    expect(layer.state.image).toBeDefined();
    const native = expectedCrs === 'EPSG:32632';
    expect(layer.renderLayers().props).toMatchObject({
      bounds: native ? requests[0].boundingBox.flat() : viewport.getBounds(),
      coordinateSystem: native ? viewport.crs.signature : 'default',
      _imageCoordinateSystem: native ? 'default' : 'lnglat'
    });
  } finally {
    finalize();
    vi.useRealTimers();
  }
});

test('WMSLayer reloads in the native CRS when capabilities arrive after the first request', async () => {
  const viewport = await createUtmViewport();
  let resolveMetadata!: (metadata: ImageSourceMetadata) => void;
  const metadata = new Promise<ImageSourceMetadata>(resolve => {
    resolveMetadata = resolve;
  });
  const {imageSource, requests} = createRecordingImageSource(() => metadata);
  const layer = new WMSLayer({data: imageSource, serviceType: 'wms', layers: ['test-layer']});
  vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
  const {finalize} = testInitializeLayer({layer, viewport, finalize: false});
  try {
    await vi.runAllTimersAsync();
    expect(requests.map(request => request.crs)).toEqual(['EPSG:4326']);
    expect(layer.renderLayers().props._imageCoordinateSystem).toBe('lnglat');

    resolveMetadata({
      name: 'recording',
      keywords: [],
      layers: [{name: 'test-layer', crs: ['EPSG:32632']}]
    });
    await vi.runAllTimersAsync();
    expect(requests.map(request => request.crs)).toEqual(['EPSG:4326', 'EPSG:32632']);
    expect(layer.renderLayers().props).toMatchObject({
      coordinateSystem: viewport.crs.signature,
      _imageCoordinateSystem: 'default'
    });
  } finally {
    finalize();
    vi.useRealTimers();
  }
});

test('WMSLayer covers visible ground below the horizon at high pitch', async () => {
  const crs = '+proj=eqc +R=6378137 +units=m';
  const view = new CustomProjectionView({crs});
  await view.initialize();
  const viewport = view.makeViewport({
    width: 800,
    height: 600,
    viewState: {center: [0, 0, 0], zoom: 8, pitch: 80}
  })!;
  const {layer, requests, finalize} = initializeRecordingLayer(viewport, 'EPSG:4087');
  try {
    await layer.loadImage(viewport, 'test');
    expect(requests).toHaveLength(1);
    const [[, minY], [, maxY]] = requests[0].boundingBox;
    const [, , nearDepth] = viewport.project([0, 20, 0]);
    const [, , farDepth] = viewport.project([0, 25, 0]);
    expect(nearDepth).toBeLessThan(1);
    expect(farDepth).toBeGreaterThan(1);
    expect(minY).toBeLessThan(0);
    expect(maxY).toBeGreaterThan(viewport.crs.converter.WGS84.from([0, 20, 0])[1]);
    expect(maxY).toBeLessThan(viewport.crs.converter.WGS84.from([0, 25, 0])[1]);
  } finally {
    finalize();
  }
});

test.each([
  {srs: 'auto', crs: LAEA_CRS, center: [10, 52, 0], warns: false},
  {srs: 'EPSG:4326', crs: 'EPSG:32632', center: [9, 45, 0], warns: false},
  {srs: 'EPSG:4326', crs: LAEA_CRS, center: [10, 52, 0], warns: false},
  {srs: 'EPSG:3857', crs: 'EPSG:32632', center: [9, 45, 0], warns: true},
  {srs: 'EPSG:3857', crs: LAEA_CRS, center: [10, 52, 0], warns: true},
  {srs: 'EPSG:3035', crs: 'EPSG:32632', center: [9, 45, 0], warns: true}
])(
  'WMSLayer requests EPSG:4326 with srs $srs in a $crs view',
  async ({srs, crs, center, warns}) => {
    const view = new CustomProjectionView({crs});
    await view.initialize();
    const viewport = view.makeViewport({
      width: 800,
      height: 600,
      viewState: {center: center as [number, number, number], zoom: 5}
    })!;
    const {layer, requests, finalize} = initializeRecordingLayer(viewport, srs);
    const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    try {
      await layer.loadImage(viewport, 'test');
      await layer.loadImage(viewport, 'test');
      expect(warn).toHaveBeenCalledTimes(warns ? 1 : 0);
      if (warns) {
        expect(warn).toHaveBeenCalledWith(expect.stringContaining(`srs ${srs}`));
      }
      const bounds = viewport.getBounds();
      expect(requests).toHaveLength(2);
      for (const request of requests) {
        expect(request).toMatchObject({
          crs: 'EPSG:4326',
          width: 800,
          height: 600,
          boundingBox: [bounds.slice(0, 2), bounds.slice(2)]
        });
      }
      expect(layer.renderLayers().props).toMatchObject({
        bounds,
        coordinateSystem: 'default',
        _imageCoordinateSystem: 'lnglat'
      });
    } finally {
      warn.mockRestore();
      finalize();
    }
  }
);

test('WMSLayer requests EPSG:4326 with a projected srs outside a custom projection view', async () => {
  const viewport = new WebMercatorViewport({
    width: 800,
    height: 600,
    longitude: 9,
    latitude: 45,
    zoom: 6
  });
  const {layer, requests, finalize} = initializeRecordingLayer(viewport, 'EPSG:32632');
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  try {
    await layer.loadImage(viewport, 'test');
    await layer.loadImage(viewport, 'test');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('srs EPSG:32632'));
    const bounds = viewport.getBounds();
    expect(requests).toHaveLength(2);
    for (const request of requests) {
      expect(request).toMatchObject({
        crs: 'EPSG:4326',
        boundingBox: [bounds.slice(0, 2), bounds.slice(2)]
      });
    }
    expect(layer.renderLayers().props).toMatchObject({_imageCoordinateSystem: 'lnglat'});
  } finally {
    warn.mockRestore();
    finalize();
  }
});
