// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {getLayerUniforms, testLayer} from '@deck.gl/test-utils/vitest';
import {MVTLayer} from '@deck.gl/geo-layers';
import {ClipExtension} from '@deck.gl/extensions';
import {transform} from '@deck.gl/geo-layers/mvt-layer/coordinate-transform';
import findIndexBinary from '@deck.gl/geo-layers/mvt-layer/find-index-binary';
import {GeoJsonLayer} from '@deck.gl/layers';
import {load} from '@loaders.gl/core';
import {convertGeojsonToBinaryFeatureCollection} from '@loaders.gl/core/geoarrow';
import {MLTLoader} from '@loaders.gl/tiles/mlt';
import {MVTLoader} from '@loaders.gl/tiles/mvt';

import {ScatterplotLayer} from '@deck.gl/layers';
import {WebMercatorViewport, GlobeViewport, log} from '@deck.gl/core';
import {testLayerAsync} from '@deck.gl/test-utils/vitest';

import {testPickingLayer} from '../layers/test-picking-layer';

import * as FIXTURES from 'deck.gl-test/data';

const geoJSONData = [
  {
    id: 1,
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [0.80908203125, 0.8935546875],
          [0.8095703125, 0.89404296875],
          [0.80908203125, 0.89404296875],
          [0.80908203125, 0.8935546875]
        ]
      ]
    },
    properties: {
      cartodb_id: 148
    }
  }
];

const geoJSONDataWGS84 = [
  {
    ...geoJSONData[0],
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [111.26953125, -80.35699541661765],
          [111.44531250000001, -80.38639582973977],
          [111.26953125, -80.38639582973977],
          [111.26953125, -80.35699541661765]
        ]
      ]
    }
  }
];

const geoJSONBinaryData = convertGeojsonToBinaryFeatureCollection(
  JSON.parse(JSON.stringify(geoJSONData))
);

const TRANSFORM_COORDS_DATA = [
  {
    result: {type: 'Point', coordinates: [-135, 79.17133464081945]},
    geom: {
      type: 'Point',
      coordinates: [0.25, 0.25] // local coords
    }
  },
  {
    result: {
      type: 'MultiPoint',
      coordinates: [
        [-135, 79.17133464081945],
        [-90, 66.51326044311185]
      ]
    },
    geom: {
      type: 'MultiPoint',
      coordinates: [
        [0.25, 0.25],
        [0.5, 0.5]
      ] // local coords
    }
  },
  {
    result: {
      type: 'Polygon',
      coordinates: [
        [
          [-180, 0],
          [0, 0],
          [0, 66.51326044311185],
          [-180, 0]
        ]
      ]
    },
    geom: {
      type: 'Polygon',
      coordinates: [
        [
          [0, 1],
          [1, 1],
          [1, 0.5],
          [0, 1]
        ]
      ] // local coords
    }
  },
  {
    result: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [-180, 0],
            [0, 0],
            [0, 66.51326044311185],
            [-180, 0]
          ],
          [
            [-180, 0],
            [0, -66.51326044311185],
            [0, -40.97989806962013],
            [-180, 0]
          ]
        ]
      ]
    },
    geom: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [0, 1],
            [1, 1],
            [1, 0.5],
            [0, 1]
          ],
          [
            [0, 1],
            [1, 1.5],
            [1, 1.25],
            [0, 1]
          ]
        ]
      ] // local coords
    }
  },
  {
    result: {
      type: 'LineString',
      coordinates: [
        [-180, 85.0511287798066],
        [-180, 0]
      ]
    },
    geom: {
      type: 'LineString',
      coordinates: [
        [0, 0],
        [0, 1]
      ] // local coords
    }
  },
  {
    result: {
      type: 'MultiLineString',
      coordinates: [
        [
          [-180, 85.0511287798066],
          [-180, 0]
        ],
        [
          [-90, 66.51326044311185],
          [-180, 0]
        ]
      ]
    },
    geom: {
      type: 'MultiLineString',
      coordinates: [
        [
          [0, 0],
          [0, 1]
        ],
        [
          [0.5, 0.5],
          [0, 1]
        ]
      ] // local coords
    }
  }
];

test('ClipExtension', () => {
  const testCases = [
    {
      props: {
        id: 'clip-extension-test',
        data: FIXTURES.geojson,
        stroked: true,
        filled: true,
        extensions: [new ClipExtension()],
        clipBounds: [0, -30, 90, 30]
      },
      onAfterUpdate: ({subLayers}) => {
        for (const layer of subLayers) {
          const uniforms = getLayerUniforms(layer);
          if (layer.id.includes('-points-')) {
            expect(uniforms.bounds && uniforms.bounds[0] === 0, 'has bounds uniform').toBeTruthy();
          } else {
            expect(
              uniforms.bounds && uniforms.bounds[0] === 256,
              'has bounds uniform'
            ).toBeTruthy();
          }
        }
      }
    }
  ];

  testLayer({Layer: GeoJsonLayer, testCases, onError: err => expect(err).toBeFalsy()});
});

test('MVTLayer#transformCoordsToWGS84', () => {
  const bbox = {west: -180, north: 85.0511287798066, east: 0, south: 0};

  for (const tc of TRANSFORM_COORDS_DATA) {
    const func = transform(tc.geom, bbox);
    expect(func, `transform ${tc.geom.type} returned expected WGS84 coordinates`).toEqual(
      tc.result
    );
  }
});

for (const ViewportType of [WebMercatorViewport, GlobeViewport]) {
  test(`MVTLayer#OSMTile512 ${ViewportType.name}`, async () => {
    const viewport = new ViewportType({
      width: 100,
      height: 100,
      longitude: 0,
      latitude: 0,
      zoom: 1
    });
    let requests = 0;
    let checked = false;
    await testLayerAsync({
      Layer: MVTLayer,
      viewport,
      testCases: [
        {
          props: {
            data: ['https://server.com/{z}/{x}/{y}.mvt'],
            binary: false,
            stroked: false,
            fetch: (url, {loadOptions}) => {
              requests++;
              expect(loadOptions.mvt.coordinates).toBe('local');
              return Promise.resolve(geoJSONData);
            }
          },
          onAfterUpdate: ({layer, subLayers}) => {
            if (!layer.isLoaded) return;
            for (const subLayer of subLayers) {
              const {x, y, z} = subLayer.props.tile.index;
              const scale = 512 / 2 ** z;
              expect(subLayer.props.coordinateSystem).toBe('OSMTile512');
              expect(subLayer.props.coordinateOrigin).toEqual([x * scale, y * scale, 0]);
              expect(subLayer.props.modelMatrix[0]).toBe(scale);
              expect(subLayer.props.modelMatrix[5]).toBe(scale);
              // Public tile/picking data stays geographic even on a non-Mercator view.
              const tile = subLayer.props.tile;
              expect(tile.dataInWGS84[0].geometry.coordinates).toEqual(
                transform(geoJSONData[0].geometry, tile.bbox).coordinates
              );
              checked = true;
            }
          }
        }
      ],
      onError: err => expect(err).toBeFalsy()
    });
    expect(requests).toBeGreaterThan(0);
    expect(checked).toBe(true);
  });
}

test('MVTLayer#autoHighlight', async () => {
  class TestMVTLayer extends MVTLayer {
    getTileData() {
      return this.state.binary ? geoJSONBinaryData : geoJSONData;
    }
  }

  TestMVTLayer.layerName = 'TestMVTLayer';

  const onAfterUpdate = ({subLayers}) => {
    for (const layer of subLayers) {
      expect(layer.props.pickable, 'MVT Sublayer is pickable').toBeTruthy();
      expect(!layer.props.autoHighlight, 'AutoHighlight should be disabled').toBeTruthy();
      expect(layer.props.highlightedObjectIndex, 'Feature highlighted has index 0').toBe(0);
    }
  };

  const testCases = [
    // Highlight using id field
    {
      props: {
        data: ['https://json/{z}/{x}/{y}.mvt'],
        id: 'mvt-highlight-test',
        filled: true,
        pickable: true,
        autoHighlight: true,
        highlightedFeatureId: 1,
        binary: false
      },
      onAfterUpdate
    },
    // highlight using a property
    {
      updateProps: {
        data: ['https://json_2/{z}/{x}/{y}.mvt'],
        uniqueIdProperty: 'cartodb_id',
        highlightedFeatureId: 148
      },
      onAfterUpdate
    },
    // highlight binary data
    {
      updateProps: {
        binary: true,
        data: ['https://binary/{z}/{x}/{y}.mvt'],
        uniqueIdProperty: 'cartodb_id',
        highlightedFeatureId: 148
      },
      onAfterUpdate
    }
  ];

  await testLayerAsync({Layer: TestMVTLayer, testCases, onError: err => expect(err).toBeFalsy()});
});

for (const binary of [true, false]) {
  test(`MVTLayer#picking binary:${binary}`, async () => {
    class TestMVTLayer extends MVTLayer {
      getTileData() {
        return this.state.binary ? geoJSONBinaryData : geoJSONData;
      }
    }

    TestMVTLayer.layerName = 'TestMVTLayer';

    await testPickingLayer({
      layer: new TestMVTLayer({
        id: 'mvt',
        binary,
        data: ['https://json_2/{z}/{x}/{y}.mvt'],
        uniqueIdProperty: 'cartodb_id',
        autoHighlight: true
      }),
      viewport: new WebMercatorViewport({
        latitude: 0,
        longitude: 0,
        zoom: 1
      }),
      testCases: [
        {
          pickedColor: new Uint8Array([1, 0, 0, 0]),
          pickedLayerId: 'mvt-0-0-1-polygons-fill',
          mode: 'hover',
          onAfterUpdate: ({layer, subLayers, info}) => {
            expect(info.object, 'info.object is populated').toBeTruthy();
            expect(info.object.properties, 'info.object.properties is populated').toBeTruthy();
            expect(info.object.geometry, 'info.object.geometry is populated').toBeTruthy();
            expect(
              subLayers.every(l => l.props.highlightedObjectIndex === 0),
              'set sub layers highlightedObjectIndex'
            ).toBeTruthy();
          }
        },
        {
          pickedColor: new Uint8Array([0, 0, 0, 0]),
          pickedLayerId: '',
          mode: 'hover',
          onAfterUpdate: ({layer, subLayers, info}) => {
            expect(info.object, 'info.object is not populated').toBeFalsy();
            expect(
              subLayers.every(l => l.props.highlightedObjectIndex === -1),
              'cleared sub layers highlightedObjectIndex'
            ).toBeTruthy();
          }
        }
      ]
    });
  });
}

test('MVTLayer#TileJSON', async () => {
  class TestMVTLayer extends MVTLayer {
    getTileData() {
      return [];
    }
    renderSubLayers(props) {
      return new ScatterplotLayer(props, {id: `${props.id}-fill`});
    }
  }
  const testViewport = new WebMercatorViewport({
    width: 100,
    height: 100,
    longitude: 0,
    latitude: 60,
    zoom: 3
  });

  const tileJSON = {
    tilejson: '2.2.0',
    tiles: [
      'https://a.server/{z}/{x}/{y}.mvt',
      'https://b.server/{z}/{x}/{y}.mvt',
      'https://c.server/{z}/{x}/{y}.mvt'
    ],
    minzoom: 3,
    maxzoom: 10
  };

  // polyfill/hijack fetch
  const fetch = globalThis.fetch;

  globalThis.fetch = url => {
    return Promise.resolve(JSON.stringify(tileJSON));
  };

  const onAfterUpdate = ({layer, subLayers}) => {
    if (layer.isLoaded) {
      expect(subLayers.length, 'Rendered sublayers').toBe(2);
      expect(layer.state.data.length, 'Data is loaded').toBe(3);
      if (!Array.isArray(layer.props.data)) {
        expect(layer.state.tileset.minZoom, 'Min zoom layer is correct').toBe(tileJSON.minzoom);
        expect(layer.state.tileset.maxZoom, 'Max zoom layer is correct').toBe(tileJSON.maxzoom);
      }
    }
  };

  const testCases = [
    {
      props: {
        data: tileJSON.tiles,
        binary: false
      },
      onAfterUpdate
    },
    {
      props: {
        data: tileJSON,
        binary: false
      },
      onAfterUpdate
    }
  ];
  try {
    await testLayerAsync({
      Layer: TestMVTLayer,
      viewport: testViewport,
      testCases,
      onError: err => expect(err).toBeFalsy()
    });
  } finally {
    globalThis.fetch = fetch;
  }
});

// MVTWriter and MLTWriter encoded the same point at [0.25, 0.5] in the "place" layer.
// The data URLs omit the format so loaders.gl must select the loader by MIME type.
for (const {id, mimeType, bytes} of [
  {id: 'mvt', mimeType: 'application/x-protobuf', bytes: 'Ghl4AQoFcGxhY2UogCASCxIAGAEiBQmAEIAg'},
  {
    id: 'mlt',
    mimeType: 'application/vnd.maplibre-tile',
    bytes: 'GQEFcGxhY2WAIAEEAhACAQEAE0ICBIAQgCA='
  }
]) {
  test.each([true, false])(`MVTLayer#getTileData ${id} binary=%s`, async binary => {
    const data = `data:application/octet-stream;base64,${bytes}`;
    const index = {x: 1, y: 2, z: 3};
    const layer = new MVTLayer({
      data,
      binary,
      ...(id === 'mlt' && {loaders: [MLTLoader]}),
      loadOptions: {
        core: {worker: false},
        [id]: {layerProperty: 'source', coordinates: 'wgs84', shape: 'arrow'}
      },
      fetch: (url, {loadOptions}) => {
        expect(loadOptions.core).toMatchObject({worker: false, mimeType});
        expect(loadOptions[id]).toEqual({
          layerProperty: 'source',
          shape: binary ? 'binary-geometry' : 'geojson-table',
          coordinates: 'local',
          tileIndex: index
        });
        return load(url, layer.props.loaders, loadOptions);
      }
    });
    layer.state = {...layer.state, data, binary};
    const result = await layer.getTileData({
      index,
      id: '1-2-3',
      bbox: {west: -135, east: -90, north: 66.51, south: 40.98}
    });
    if (binary) {
      expect(result).toMatchObject({
        shape: 'binary-feature-collection',
        points: {
          positions: {value: new Float32Array([0.25, 0.5])},
          properties: [{source: 'place'}]
        }
      });
    } else {
      expect(result).toEqual([
        {
          type: 'Feature',
          geometry: {type: 'Point', coordinates: [0.25, 0.5]},
          properties: {source: 'place'}
        }
      ]);
    }
  });
}

test('MVTLayer#core.worker false disables workers', async () => {
  class TestMVTLayer extends MVTLayer {
    renderSubLayers(props) {
      return new ScatterplotLayer(props, {id: `${props.id}-fill`});
    }
  }

  const viewport = new WebMercatorViewport({
    width: 100,
    height: 100,
    longitude: 0,
    latitude: 60,
    zoom: 3
  });

  let capturedLoadOptions;
  const testCases = [
    {
      props: {
        data: ['https://server.com/{z}/{x}/{y}.mvt'],
        binary: false,
        loaders: [MVTLoader],
        fetch: (url, {loadOptions}) => {
          capturedLoadOptions = loadOptions;
          return Promise.resolve([]);
        },
        loadOptions: {
          core: {
            worker: false
          }
        }
      },
      onAfterUpdate: ({layer}) => {
        if (layer.isLoaded) {
          expect(capturedLoadOptions.core.worker, 'worker is disabled').toBe(false);
        }
      }
    }
  ];

  await testLayerAsync({
    Layer: TestMVTLayer,
    viewport,
    testCases,
    onError: err => expect(err).toBeFalsy()
  });
});

test('MVTLayer#dataInWGS84', async () => {
  class TestMVTLayer extends MVTLayer {
    getTileData() {
      return this.state.binary ? geoJSONBinaryData : geoJSONData;
    }
  }

  TestMVTLayer.layerName = 'TestMVTLayer';

  const viewport = new WebMercatorViewport({
    longitude: 0,
    latitude: 0,
    zoom: 0
  });

  const onAfterUpdate = ({layer}) => {
    if (layer.isLoaded) {
      const tile = layer.state.tileset.selectedTiles[0];

      const contentWGS84 = tile.dataInWGS84;

      expect(contentWGS84[0].geometry.coordinates, 'should transform to WGS84').toEqual(
        geoJSONDataWGS84[0].geometry.coordinates
      );
      expect(tile._contentWGS84, 'should set cache for further requests').not.toBe(undefined);
      expect(tile.dataInWGS84, 'should use the cache').toBe(contentWGS84);

      tile.content = null;
      tile._contentWGS84 = null;
      expect(tile.dataInWGS84, 'should return null if content is null').toBe(null);
    }
  };

  const testCases = [
    {
      props: {
        data: ['https://server.com/{z}/{x}/{y}.mvt'],
        binary: false
      },
      onAfterUpdate
    }
    // TODO: comment out when https://github.com/visgl/loaders.gl/pull/1137 is merged
    // {
    //   updateProps: {
    //     data: ['https://binary.com/{z}/{x}/{y}.mvt'],
    //     binary: true
    //   },
    //   onAfterUpdate
    // }
  ];

  await testLayerAsync({
    Layer: TestMVTLayer,
    viewport,
    testCases,
    onError: err => expect(err).toBeFalsy()
  });
});

for (const ViewportType of [WebMercatorViewport, GlobeViewport]) {
  test(`MVTLayer#tile clipping ${ViewportType.name}`, async () => {
    // Sub layer data is tile local under every view, so each tile clips to the unit square
    class TestMVTLayer extends MVTLayer {
      getTileData() {
        return geoJSONData;
      }
    }
    TestMVTLayer.layerName = 'TestMVTLayer';

    expect.hasAssertions();
    await testLayerAsync({
      Layer: TestMVTLayer,
      viewport: new ViewportType({
        width: 400,
        height: 300,
        longitude: 0,
        latitude: 0,
        zoom: 2
      }),
      testCases: [
        {
          props: {data: ['https://server.com/{z}/{x}/{y}.mvt'], binary: false},
          onAfterUpdate: ({layer, subLayers}) => {
            if (!layer.isLoaded) return;
            const tileCount = layer.state.tileset.selectedTiles.length;
            expect(tileCount, 'more than one tile is loaded').toBeGreaterThan(1);
            expect(subLayers.length, 'one sub layer per tile').toBe(tileCount);
            for (const subLayer of subLayers) {
              const clipExtensions = subLayer.props.extensions.filter(
                extension => extension instanceof ClipExtension
              );
              expect(clipExtensions.length, 'exactly one ClipExtension per sub layer').toBe(1);
              expect(subLayer.props.clipBounds, 'clips to the tile local unit square').toEqual([
                0, 0, 1, 1
              ]);
              expect(subLayer.props.coordinateSystem, 'tile local coordinate system').toBe(
                'OSMTile512'
              );
            }
          }
        }
      ],
      onError: err => expect(err).toBeFalsy()
    });
  });
}

test('MVTLayer#tile clipping overrides user clip props', async () => {
  class TestMVTLayer extends MVTLayer {
    getTileData() {
      return geoJSONData;
    }
  }
  TestMVTLayer.layerName = 'TestMVTLayer';

  const warnSpy = vi.spyOn(log, 'warn');
  expect.hasAssertions();
  await testLayerAsync({
    Layer: TestMVTLayer,
    viewport: new WebMercatorViewport({
      width: 400,
      height: 300,
      longitude: 0,
      latitude: 0,
      zoom: 0
    }),
    testCases: [
      {
        props: {
          data: ['https://server.com/{z}/{x}/{y}.mvt'],
          binary: false,
          // A user supplied clip would break the per tile clip, so the layer takes it over
          clipBounds: [-10, -10, 10, 10],
          extensions: [new ClipExtension()]
        },
        onAfterUpdate: ({layer, subLayers}) => {
          if (!layer.isLoaded) return;
          for (const subLayer of subLayers) {
            const clipExtensions = subLayer.props.extensions.filter(
              extension => extension instanceof ClipExtension
            );
            expect(clipExtensions.length, 'does not duplicate the ClipExtension').toBe(1);
            expect(subLayer.props.clipBounds, 'overrides the user clipBounds').toEqual([
              0, 0, 1, 1
            ]);
          }
        }
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
  expect(
    warnSpy.mock.calls.some(([message]) => String(message).includes('clipBounds is reserved')),
    'warns that the user clipBounds is ignored'
  ).toBe(true);
  warnSpy.mockRestore();
});

test('MVTLayer#tile clipping does not warn about the default ClipExtension bounds', async () => {
  class TestMVTLayer extends MVTLayer {
    getTileData() {
      return geoJSONData;
    }
  }
  TestMVTLayer.layerName = 'TestMVTLayer';

  const warnSpy = vi.spyOn(log, 'warn');
  expect.hasAssertions();
  await testLayerAsync({
    Layer: TestMVTLayer,
    viewport: new WebMercatorViewport({
      width: 400,
      height: 300,
      longitude: 0,
      latitude: 0,
      zoom: 0
    }),
    testCases: [
      {
        // ClipExtension adds its default clipBounds to the props; the caller set none
        props: {
          data: ['https://server.com/{z}/{x}/{y}.mvt'],
          binary: false,
          extensions: [new ClipExtension()]
        },
        onAfterUpdate: ({layer, subLayers}) => {
          if (!layer.isLoaded) return;
          expect(subLayers.length, 'renders sub layers').toBeGreaterThan(0);
        }
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
  expect(
    warnSpy.mock.calls.some(([message]) => String(message).includes('clipBounds is reserved')),
    'does not warn when the caller set no clipBounds'
  ).toBe(false);
  warnSpy.mockRestore();
});

test('MVTLayer#triangulation', async () => {
  const viewport = new WebMercatorViewport({
    longitude: -100,
    latitude: 40,
    zoom: 3,
    pitch: 0,
    bearing: 0
  });

  const onAfterUpdate = ({layer}) => {
    if (!layer.isLoaded) {
      return;
    }
    const geoJsonLayer = layer.internalState.subLayers[0];
    const data = geoJsonLayer.props.data;
    if (layer.state.binary) {
      // Triangulated binary data should be passed
      expect(data.polygons.triangles, 'should triangulate').toBeTruthy();
    } else {
      // GeoJSON should be passed (3 Features)
      expect(!data.polygons, 'should not triangulate').toBeTruthy();
      expect(data.length, 'should pass GeoJson').toBe(3);
    }
  };

  const props = {
    data: ['./test/data/mvt-with-hole/{z}/{x}/{y}.mvt'],
    binary: true,
    onTileError: error => {
      if (!(error.message && error.message.includes('404'))) {
        throw error;
      }
    },
    loaders: [MVTLoader]
  };
  const testCases = [{props, onAfterUpdate}];

  // Run as separate test runs otherwise data is cached
  testLayerAsync({Layer: MVTLayer, viewport, testCases, onError: err => expect(err).toBeFalsy()});
  testCases[0].props.binary = false;
  await testLayerAsync({
    Layer: MVTLayer,
    viewport,
    testCases,
    onError: err => expect(err).toBeFalsy()
  });
});

for (const tileset of ['mvt-tiles', 'mvt-with-hole']) {
  test(`MVTLayer#data.length ${tileset}`, async () => {
    const viewport = new WebMercatorViewport({
      longitude: -100,
      latitude: 40,
      zoom: 3,
      pitch: 0,
      bearing: 0
    });

    let binaryDataLength;
    let geoJsonDataLength;
    let requests = 0;
    const onAfterUpdate = ({layer}) => {
      if (!layer.isLoaded) {
        return;
      }
      const geoJsonLayer = layer.internalState.subLayers[0];
      const polygons = geoJsonLayer.state.layerProps.polygons;
      if (layer.props.binary) {
        binaryDataLength = polygons.data.length;
        requests++;
      } else {
        geoJsonDataLength = polygons.data.length;
        requests++;
      }

      if (requests === 2) {
        expect(geoJsonDataLength, 'should have equal length').toBe(binaryDataLength);
      }
    };

    // To avoid caching use different URLs
    const url1 = [`./test/data/${tileset}/{z}/{x}/{y}.mvt?test1`];
    const url2 = [`./test/data/${tileset}/{z}/{x}/{y}.mvt?test2`];
    const props = {
      onTileError: error => {
        if (!(error.message && error.message.includes('404'))) {
          throw error;
        }
      },
      loaders: [MVTLoader]
    };
    const testCases = [
      {props: {binary: false, data: url1, ...props}, onAfterUpdate},
      {props: {binary: true, data: url2, ...props}, onAfterUpdate}
    ];

    await testLayerAsync({
      Layer: MVTLayer,
      viewport,
      testCases,
      onError: err => expect(err).toBeFalsy()
    });
  });
}

test('findIndexBinary', () => {
  const testData = convertGeojsonToBinaryFeatureCollection([
    {
      // For testing id collision
      id: 1,
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [0, 0]
      },
      properties: {
        numericalId: 300,
        stringId: 'B',
        layerName: 'label'
      }
    },
    {
      id: 1,
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 1],
            [2, 2]
          ]
        ]
      },
      properties: {
        numericalId: 100,
        stringId: 'A',
        layerName: 'water'
      }
    },
    {
      id: 2,
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [0, 0],
          [1, 1]
        ]
      },
      properties: {
        numericalId: 200,
        stringId: 'B',
        layerName: 'road'
      }
    },
    {
      id: 3,
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [0, 0]
      },
      properties: {
        numericalId: 300,
        stringId: 'C',
        layerName: 'poi'
      }
    },
    {
      id: 3,
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [1, 1]
      },
      properties: {
        numericalId: 400,
        stringId: 'D',
        layerName: 'poi'
      }
    }
  ]);

  // @loaders.gl/core/geoarrow does not populate fields as of 3.0.8
  testData.polygons.fields = [{id: 1}];
  testData.lines.fields = [{id: 2}];
  testData.points.fields = [{id: 1}, {id: 3}, {id: 4}];

  expect(findIndexBinary(testData, '', 3), 'Find by default id').toBe(3);
  expect(findIndexBinary(testData, '', 1), 'Find by default id').toBe(0);
  expect(findIndexBinary(testData, '', 1, 'water'), 'Find by default id with layer name').toBe(1);
  expect(findIndexBinary(testData, 'numericalId', 200), 'Find by numerical id').toBe(2);
  expect(findIndexBinary(testData, 'numericalId', 300), 'Find by numerical id').toBe(0);
  expect(
    findIndexBinary(testData, 'numericalId', 300, 'poi'),
    'Find by numerical id with layer name'
  ).toBe(3);
  expect(findIndexBinary(testData, 'stringId', 'A'), 'Find by string id').toBe(1);
  expect(findIndexBinary(testData, 'stringId', 'B'), 'Find by string id').toBe(0);
  expect(
    findIndexBinary(testData, 'stringId', 'B', 'road'),
    'Find by string id with layer name'
  ).toBe(2);
});

test('MVTLayer#GeoJsonLayer.defaultProps', () => {
  let didDraw = false;
  class TestMVTLayer extends MVTLayer {
    initializeState() {}

    renderLayers() {
      didDraw = true;
    }
  }

  const onBeforeUpdate = () => (didDraw = false);
  const testCases = [
    {
      title: 'GeoJsonLayer#shallow update',
      props: {
        id: 'testLayer',
        data: [],
        getTileData: () => {}, // TileLayer prop
        getFillColor: () => [128, 0, 0, 255] // GeoJsonLayer prop
      },
      onBeforeUpdate,
      onAfterUpdate: ({layer, subLayers}) => {
        expect(didDraw, 'should draw layer').toBeTruthy();
      }
    },
    {
      updateProps: {
        getTileData: () => {}
      },
      onBeforeUpdate,
      onAfterUpdate: ({layer, subLayers}) => {
        expect(didDraw, 'should not update after shallow TileLayer accessor update').toBeFalsy();
      }
    },
    {
      updateProps: {
        getFillColor: () => [128, 0, 0, 255]
      },
      onBeforeUpdate,
      onAfterUpdate: ({layer, subLayers}) => {
        expect(didDraw, 'should not update after shallow GeoJsonLayer accessor update').toBeFalsy();
      }
    }
  ];

  testLayer({Layer: TestMVTLayer, testCases, onError: err => expect(err).toBeFalsy()});
});

test('MVTLayer rendered features use the viewport and deduplicate picks on both paths', async () => {
  const layer = new MVTLayer({id: 'roads', data: '/{z}/{x}/{y}.pbf', uniqueIdProperty: 'roadId'});
  const first = {id: 1, properties: {roadId: 0}};
  const duplicate = {id: 2, properties: {roadId: 0}};
  const unidentified = {properties: {}};
  const picks = [first, duplicate, unidentified, unidentified].map(object => ({object}));
  const pickObjects = vi.fn().mockReturnValue(picks);
  const pickObjectsAsync = vi.fn().mockResolvedValue(picks);
  const viewport = {x: 5, y: 10, width: 100, height: 80};
  Object.assign(layer, {context: {deck: {pickObjects, pickObjectsAsync}, viewport}});

  const expected = [first, unidentified, unidentified];
  await expect(layer.getRenderedFeaturesAsync(4)).resolves.toEqual(expected);
  expect(pickObjectsAsync).toHaveBeenCalledWith({...viewport, layerIds: ['roads'], maxObjects: 4});
  expect(pickObjects).not.toHaveBeenCalled();
  expect(layer.getRenderedFeatures()).toEqual(expected);
  expect(pickObjects).toHaveBeenCalledWith({...viewport, layerIds: ['roads'], maxObjects: null});
});

test('MVTLayer distinguishes a missing unique property from an unset uniqueIdProperty', async () => {
  const first = {id: 1, properties: {}};
  const second = {id: 1, properties: {name: 'Main'}};
  const noProperties = {id: 2, properties: null};
  const picks = [first, second, noProperties, noProperties].map(object => ({object}));
  const deck = {
    pickObjects: vi.fn().mockReturnValue(picks),
    pickObjectsAsync: vi.fn().mockResolvedValue(picks)
  };
  for (const uniqueIdProperty of ['', 'roadId']) {
    const layer = new MVTLayer({data: '/{z}/{x}/{y}.pbf', uniqueIdProperty});
    Object.assign(layer, {context: {deck, viewport: {x: 0, y: 0, width: 100, height: 80}}});
    const expected = uniqueIdProperty ? [first, second, noProperties] : [first, noProperties];
    expect(layer.getRenderedFeatures()).toEqual(expected);
    await expect(layer.getRenderedFeaturesAsync()).resolves.toEqual(expected);
  }
});
