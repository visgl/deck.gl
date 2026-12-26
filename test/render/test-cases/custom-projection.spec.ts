// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe, expect} from 'vitest';
import {MapView, GlobeView, _CustomProjectionView as CustomProjectionView} from '@deck.gl/core';
import {GeoJsonLayer, PathLayer, PolygonLayer, ScatterplotLayer} from '@deck.gl/layers';
import type {Position} from '@deck.gl/core';
import {ContourLayer, HeatmapLayer, HexagonLayer} from '@deck.gl/aggregation-layers';
import {
  projectionGrid,
  projectionGridBounds,
  type ProjectionGridPoint
} from 'deck.gl-test/data/projection-grid';
import {projectionEngine} from '@math.gl/geospatial/projection';
import type {FeatureCollection, Polygon, MultiPolygon} from 'geojson';
import states from 'deck.gl-test/data/us-states.geo.json';
import capitals from 'deck.gl-test/data/us-state-capitals.geo.json';
import france from 'deck.gl-test/data/crs/france-regions.geo.json';
import switzerland from 'deck.gl-test/data/crs/switzerland-cantons.geo.json';
import antarctica from 'deck.gl-test/data/crs/antarctica-land.geo.json';
import {runRenderTestSuite} from '../render-test-suite';
import {defaultOnAfterRender} from '../deck-test-utils';
import type {TestCase} from '../deck-test-utils';
import {WIDTH, HEIGHT} from '../constants';

// EPSG:5070 (NAD83 / Conus Albers). Keep Alaska at its projected location, not an inset.
const converter = projectionEngine.createProjection({
  from: 'EPSG:4326',
  to: '+proj=aea +lat_0=23 +lon_0=-96 +lat_1=29.5 +lat_2=45.5 +x_0=0 +y_0=0 +datum=NAD83 +units=m +no_defs'
});
// Frame all 50 states, including Hawaii and the Aleutian Islands.
const view = new CustomProjectionView({
  crs: '+proj=aea +lat_0=23 +lon_0=-96 +lat_1=29.5 +lat_2=45.5 +x_0=0 +y_0=0 +datum=NAD83 +units=m +no_defs',
  resolution: 360
});
const data = states as FeatureCollection<
  Polygon | MultiPolygon,
  {STATE: string; NAME: string; STUSAB: string}
>;
const palette: [number, number, number][] = [
  [86, 158, 204],
  [145, 194, 219],
  [215, 229, 237],
  [246, 201, 137],
  [228, 145, 102]
];
const alaska = {position: [-150, 64], state: 'AK'};
const colorado = {position: [-105, 39], state: 'CO'};

function createLayers() {
  return [
    new GeoJsonLayer({
      id: 'us-states',
      data,
      filled: true,
      stroked: true,
      getFillColor: feature => palette[Number(feature.properties.STATE) % palette.length],
      getLineColor: [35, 48, 61],
      getLineWidth: 1,
      lineWidthUnits: 'pixels',
      pickable: true
    }),
    new GeoJsonLayer({
      id: 'us-capitals',
      data: capitals,
      pointType: 'circle',
      getFillColor: [165, 35, 45],
      getLineColor: [255, 255, 255],
      getPointRadius: 2.5,
      pointRadiusUnits: 'pixels',
      pointBillboard: true,
      getLineWidth: 1,
      lineWidthUnits: 'pixels'
    })
  ];
}

function checkPickedStates(probes: (typeof alaska)[]): TestCase['onAfterRender'] {
  return params => {
    defaultOnAfterRender({
      ...params,
      done: () => {
        const viewport = params.deck.getViewports()[0];
        for (const {position, state} of probes) {
          const [x, y] = viewport.project(position);
          expect(x).toBeGreaterThan(0);
          expect(x).toBeLessThan(WIDTH);
          expect(y).toBeGreaterThan(0);
          expect(y).toBeLessThan(HEIGHT);
          // Synchronous picking is WebGL-only. Both backends compare the rendered geometry.
          if (params.deck.device?.type === 'webgl') {
            const picked = params.deck.pickObject({x, y, radius: 1, layerIds: ['us-states']});
            expect(picked?.object.properties.STUSAB, `pick ${state} in EPSG:5070`).toBe(state);
          }
        }
        params.done();
      }
    });
  };
}

const testCases: TestCase[] = [
  {
    name: 'custom-projection-epsg5070-us-states',
    views: view,
    viewState: {
      center: converter.unproject([-2400000, 3250000, 0]),
      zoom: 0.15 + Math.log2(40075016.6855 / 10000000)
    },
    layers: createLayers(),
    onAfterRender: checkPickedStates([alaska, colorado]),
    goldenImage: './test/render/golden-images/custom-projection-epsg5070-us-states.png'
  },
  {
    name: 'custom-projection-epsg5070-us-states-pitched',
    views: view,
    viewState: {
      center: converter.unproject([-2400000, 3250000, 0]),
      zoom: 0.15 + Math.log2(40075016.6855 / 10000000),
      pitch: 35,
      bearing: 20
    },
    layers: createLayers(),
    onAfterRender: checkPickedStates([alaska, colorado]),
    goldenImage: './test/render/golden-images/custom-projection-epsg5070-us-states-pitched.png'
  }
];

// Albers equal-area conic, with standard parallels bracketing the test grid.
const aggregationConverter = projectionEngine.createProjection({
  from: 'EPSG:4326',
  to: '+proj=aea +lat_0=30 +lon_0=-90 +lat_1=35 +lat_2=65 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs'
});
const aggregationView = new CustomProjectionView({
  crs: '+proj=aea +lat_0=30 +lon_0=-90 +lat_1=35 +lat_2=65 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs',
  resolution: 360
});
const colorRange: [number, number, number][] = [
  [255, 255, 178],
  [254, 217, 118],
  [254, 178, 76],
  [253, 141, 60],
  [240, 59, 32],
  [189, 0, 38]
];
const commonProps = {
  data: projectionGrid,
  getPosition: (point: ProjectionGridPoint) => point.position
};
const getWeight = (point: ProjectionGridPoint) => point.value;

function createGridOutline() {
  const [west, south, east, north] = projectionGridBounds;
  return new PathLayer({
    id: 'grid-boundary',
    data: [
      [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south]
      ]
    ],
    getPath: path => path,
    getColor: [30, 40, 50],
    getWidth: 1,
    widthUnits: 'pixels'
  });
}

for (const gpuAggregation of [false, true]) {
  const backend = gpuAggregation ? 'gpu' : 'cpu';
  testCases.push(
    {
      name: `custom-projection-contour-${backend}`,
      views: aggregationView,
      viewState: {
        center: aggregationConverter.unproject([0, 2500000, 0]),
        zoom: 0.1 + Math.log2(40075016.6855 / 9000000)
      },
      layers: [
        new ContourLayer({
          ...commonProps,
          id: 'conic-contour',
          gpuAggregation,
          cellSize: 200000,
          aggregation: 'MEAN',
          getWeight,
          contours: [
            {threshold: [1, 3], color: colorRange[0]},
            {threshold: [3, 5], color: colorRange[2]},
            {threshold: [5, 10], color: colorRange[4]},
            {threshold: 3, color: [80, 30, 20], strokeWidth: 2},
            {threshold: 5, color: [80, 30, 20], strokeWidth: 2}
          ]
        }),
        createGridOutline()
      ],
      goldenImage: './test/render/golden-images/custom-projection-contour.png'
    },
    {
      name: `custom-projection-hexagon-${backend}`,
      views: aggregationView,
      viewState: {
        center: aggregationConverter.unproject([0, 2500000, 0]),
        zoom: 0.1 + Math.log2(40075016.6855 / 9000000)
      },
      layers: [
        new HexagonLayer({
          ...commonProps,
          id: 'conic-hexagon',
          gpuAggregation,
          radius: 150000,
          coverage: 0.9,
          colorAggregation: 'MEAN',
          getColorWeight: getWeight,
          colorDomain: [1, 9],
          colorRange,
          extruded: false,
          getElevationWeight: getWeight,
          elevationAggregation: 'MEAN',
          elevationDomain: [1, 9],
          elevationRange: [0, 300000]
        }),
        createGridOutline()
      ],
      goldenImage: './test/render/golden-images/custom-projection-hexagon.png'
    }
  );
}
testCases.push({
  name: 'custom-projection-heatmap',
  views: aggregationView,
  viewState: {
    center: aggregationConverter.unproject([0, 2500000, 0]),
    zoom: 0.1 + Math.log2(40075016.6855 / 9000000)
  },
  layers: [
    new HeatmapLayer({
      ...commonProps,
      id: 'conic-heatmap',
      getWeight,
      aggregation: 'MEAN',
      colorDomain: [0, 9],
      colorRange,
      radiusPixels: 20,
      weightsTextureSize: 512
    }),
    createGridOutline()
  ],
  goldenImage: './test/render/golden-images/custom-projection-heatmap.png'
});

const scaleProbePositions: [number, number][] = [];
for (let longitude = -150; longitude <= 150; longitude += 50) {
  for (let latitude = -75; latitude <= 75; latitude += 25) {
    scaleProbePositions.push([longitude, latitude]);
  }
}
const meterSizeView = new CustomProjectionView({crs: '+proj=eqc +R=6378137 +units=m'});
testCases.push({
  name: 'custom-projection-meter-sizes',
  views: meterSizeView,
  viewState: {center: [0, 0, 0], zoom: 0.5},
  layers: [
    new ScatterplotLayer({
      id: 'meter-size-probes',
      data: scaleProbePositions,
      getPosition: position => position,
      radiusUnits: 'meters',
      getRadius: 400000,
      getFillColor: [255, 80, 150],
      stroked: true,
      lineWidthUnits: 'pixels',
      getLineWidth: 1,
      getLineColor: [255, 255, 255]
    })
  ],
  goldenImage: './test/render/golden-images/custom-projection-meter-sizes.png'
});

testCases.push(
  {
    name: 'custom-projection-france-map',
    views: new MapView(),
    viewState: {longitude: 2.5, latitude: 46.5, zoom: 4.2},
    layers: [
      new GeoJsonLayer({
        id: 'france-regions',
        parameters: {depthCompare: 'always', depthWriteEnabled: false},
        data: france,
        coordinateSystem:
          '+proj=lcc +lat_1=49 +lat_2=44 +lat_0=46.5 +lon_0=3 +x_0=700000 +y_0=6600000 +ellps=GRS80 +towgs84=0,0,0 +units=m',
        getFillColor: [86, 158, 204],
        getLineColor: [35, 48, 61],
        getLineWidth: 1,
        lineWidthUnits: 'pixels'
      })
    ],
    goldenImage: './test/render/golden-images/custom-projection-france-map.png'
  },
  {
    name: 'custom-projection-switzerland-equal-earth',
    views: new CustomProjectionView({crs: '+proj=eqearth +datum=WGS84 +units=m'}),
    viewState: {center: [8.2, 46.8, 0], zoom: 6.7},
    layers: [
      new GeoJsonLayer({
        id: 'switzerland-cantons',
        // Keep map outlines visible above the fill, including elevated Swiss boundaries.
        parameters: {depthCompare: 'always', depthWriteEnabled: false},
        data: switzerland,
        coordinateSystem:
          '+proj=somerc +lat_0=46.9524055555556 +lon_0=7.43958333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346 +units=m',
        getFillColor: [246, 201, 137],
        getLineColor: [35, 48, 61],
        getLineWidth: 1,
        lineWidthUnits: 'pixels'
      })
    ],
    goldenImage: './test/render/golden-images/custom-projection-switzerland-equal-earth.png'
  },
  {
    name: 'custom-projection-antarctica-globe',
    views: new GlobeView(),
    viewState: {longitude: 0, latitude: -90, zoom: -1.1},
    layers: [
      new GeoJsonLayer({
        id: 'antarctica-land',
        parameters: {depthCompare: 'always', depthWriteEnabled: false},
        data: antarctica,
        coordinateSystem: '+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +datum=WGS84 +units=m',
        filled: true,
        stroked: true,
        getFillColor: [86, 158, 204],
        getLineColor: [0, 0, 0],
        getLineWidth: 1,
        lineWidthUnits: 'pixels'
      })
    ],
    goldenImage: './test/render/golden-images/custom-projection-antarctica-globe.png'
  }
);

testCases.push(
  {
    // Golden: A solid polar disk and a short Ross Sea wedge with source outlines.
    name: 'custom-projection-epsg3031-geographic-clip',
    views: new CustomProjectionView({
      crs: '+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs',
      resolution: 10
    }),
    viewState: {center: [0, -90, 0], zoom: 2.1},
    layers: [
      new PolygonLayer<{polygon: Position[]; rossSea?: boolean}>({
        id: 'antarctic-polygons',
        data: [
          {polygon: Array.from({length: 36}, (_, i) => [-180 + i * 10, -60])},
          {
            polygon: [
              [160, -72],
              [-150, -72],
              [-150, -80],
              [160, -80]
            ],
            rossSea: true
          }
        ],
        _geographicClip: {enclosedPole: 'south'},
        positionFormat: 'XY',
        filled: true,
        stroked: true,
        parameters: {depthCompare: 'always', depthWriteEnabled: false},
        getFillColor: feature => (feature.rossSea ? [86, 158, 204] : [215, 229, 237]),
        getLineColor: [35, 48, 61],
        getLineWidth: 2,
        lineWidthUnits: 'pixels'
      })
    ],
    goldenImage: './test/render/golden-images/custom-projection-epsg3031-geographic-clip.png'
  },
  {
    // Golden: The same image as PolygonLayer draws above.
    name: 'custom-projection-epsg3031-geographic-clip-geojson',
    views: new CustomProjectionView({
      crs: '+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs',
      resolution: 10
    }),
    viewState: {center: [0, -90, 0], zoom: 2.1},
    layers: [
      new GeoJsonLayer<{rossSea?: boolean}>({
        id: 'antarctic-geojson',
        data: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'Polygon',
              coordinates: [Array.from({length: 37}, (_, i) => [-180 + (i % 36) * 10, -60])]
            }
          },
          {
            type: 'Feature',
            properties: {rossSea: true},
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [160, -72],
                  [-150, -72],
                  [-150, -80],
                  [160, -80],
                  [160, -72]
                ]
              ]
            }
          }
        ],
        _geographicClip: {enclosedPole: 'south'},
        parameters: {depthCompare: 'always', depthWriteEnabled: false},
        getFillColor: feature => (feature.properties.rossSea ? [86, 158, 204] : [215, 229, 237]),
        getLineColor: [35, 48, 61],
        getLineWidth: 2,
        lineWidthUnits: 'pixels'
      })
    ],
    goldenImage: './test/render/golden-images/custom-projection-epsg3031-geographic-clip.png'
  },
  {
    // Golden: Both polygons and the path end at opposite chart edges with a clear center.
    name: 'custom-projection-equal-earth-antimeridian',
    views: new CustomProjectionView({crs: '+proj=eqearth +lon_0=0 +datum=WGS84 +units=m'}),
    viewState: {center: [0, -15, 0], zoom: 0.65},
    layers: [
      new PolygonLayer<{polygon: Position[]}>({
        id: 'antimeridian-polygons',
        data: [
          {
            polygon: [
              [170, 10],
              [-170, 10],
              [-170, 30],
              [170, 30]
            ]
          },
          {
            polygon: [
              [170, -70],
              [-170, -70],
              [-170, -80],
              [170, -80]
            ]
          }
        ],
        _geographicClip: {},
        positionFormat: 'XY',
        getFillColor: [86, 158, 204],
        getLineColor: [35, 48, 61],
        getLineWidth: 2,
        lineWidthUnits: 'pixels'
      }),
      new PathLayer<Position[]>({
        id: 'antimeridian-path',
        data: [
          [
            [165, -25],
            [-165, -25]
          ]
        ],
        _geographicClip: {},
        positionFormat: 'XY',
        getPath: path => path,
        getColor: [228, 100, 71],
        getWidth: 3,
        widthUnits: 'pixels'
      })
    ],
    goldenImage: './test/render/golden-images/custom-projection-equal-earth-antimeridian.png'
  }
);

describe.each(['webgl', 'webgpu'] as const)('CustomProjectionView / %s', deviceType => {
  runRenderTestSuite(testCases, deviceType, {
    beforeAll: () => {
      expect(projectionGrid).toHaveLength(91 * 46);
      expect(projectionGrid[0].position).toEqual([-135, 30]);
      expect(projectionGrid.at(-1)!.position).toEqual([-45, 75]);
      expect(projectionGrid.every(point => Number.isFinite(point.value) && point.value >= 1)).toBe(
        true
      );
      expect(data.features).toHaveLength(50);
      expect(new Set(data.features.map(feature => feature.properties.STATE)).size).toBe(50);
      expect(data.features.find(feature => feature.properties.STUSAB === 'AK')?.geometry.type).toBe(
        'MultiPolygon'
      );
      expect(data.features.some(feature => feature.properties.STUSAB === 'HI')).toBe(true);
    }
  });
});
