// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe} from 'vitest';
import {runRenderTestSuite} from '../render-test-suite';
import type {TestCase} from '../deck-test-utils';

import {MapView, OrthographicView, GlobeView} from '@deck.gl/core';
import {PolygonLayer} from '@deck.gl/layers';
import {Fp64Extension, PathStyleExtension} from '@deck.gl/extensions';

import {polygons} from 'deck.gl-test/data';

/* eslint-disable callback-return */
const testCases = [
  {
    name: 'polygon-lnglat',
    viewState: {
      latitude: 37.751537058389985,
      longitude: -122.42694203247012,
      zoom: 11.5,
      pitch: 0,
      bearing: 0
    },
    layers: [
      new PolygonLayer({
        id: 'polygon-lnglat',
        data: polygons,
        getPolygon: f => f,
        getFillColor: [200, 0, 0],
        getLineColor: [0, 0, 0],
        opacity: 0.8,
        lineWidthMinPixels: 1
      })
    ],
    goldenImage: './test/render/golden-images/polygon-lnglat.png'
  },
  {
    // Golden: Red polygons with black outlines match the default Mercator projection.
    name: 'polygon-lnglat-64',
    // WebGPU fp64 polygon rendering times out on software adapters.
    skip: ['webgpu'],
    viewState: {
      latitude: 37.751537058389985,
      longitude: -122.42694203247012,
      zoom: 11.5,
      pitch: 0,
      bearing: 0
    },
    layers: [
      new PolygonLayer({
        id: 'polygon-lnglat-64',
        data: polygons,
        coordinateSystem: 'lnglat',
        getPolygon: f => f,
        getFillColor: [200, 0, 0],
        getLineColor: [0, 0, 0],
        opacity: 0.8,
        lineWidthMinPixels: 1,
        extensions: [new Fp64Extension()]
      })
    ],
    goldenImage: './test/render/golden-images/polygon-lnglat.png'
  },
  {
    name: 'polygon-dash',
    skip: ['webgpu'],
    views: new OrthographicView(),
    viewState: {
      target: [0, 0, 0],
      zoom: 0
    },
    layers: [
      new PolygonLayer({
        id: 'polygon-lnglat',
        coordinateSystem: 'cartesian',
        data: [
          [
            [-100, -100],
            [-100, 100],
            [100, 100],
            [100, -100]
          ]
        ],
        getPolygon: f => f,
        filled: false,
        stroked: true,
        getLineColor: [0, 0, 0],
        getDashArray: [6, 3],
        getLineWidth: 10,
        opacity: 1,
        dashJustified: true,
        extensions: [new PathStyleExtension({dash: true})]
      })
    ],
    goldenImage: './test/render/golden-images/polygon-dash.png'
  },
  {
    // Golden: Half of a hexagon at each side of the map, with a hole. Outlines stop at the 180th
    // meridian and none cross the middle of the map.
    name: 'polygon-wrap-longitude',
    views: new MapView({repeat: false}),
    viewState: {
      latitude: 0,
      longitude: 0,
      zoom: 0.5
    },
    layers: [
      new PolygonLayer({
        id: 'polygon-wrap-longitude',
        data: [
          [
            [
              [150, 0],
              [165, 30],
              [-165, 30],
              [-150, 0],
              [-165, -30],
              [165, -30]
            ],
            [
              [170, 10],
              [170, -10],
              [-170, -10],
              [-170, 10]
            ]
          ]
        ],
        getPolygon: d => d,
        wrapLongitude: true,
        getLineColor: [0, 0, 0],
        getFillColor: [160, 160, 0],
        lineWidthMinPixels: 4
      })
    ],
    goldenImage: './test/render/golden-images/polygon-wrap-longitude.png'
  },
  {
    name: 'polygon-globe',
    views: [new GlobeView({resolution: 36})],
    viewState: {
      latitude: 0,
      longitude: 50,
      zoom: 1.5
    },
    layers: [
      new PolygonLayer({
        id: 'polygon-globe',
        data: [
          [
            [
              [60, 40],
              [30, -30],
              [-60, -40],
              [-30, 30]
            ],
            [
              [10, 10],
              [20, -20],
              [-10, -10],
              [-20, 20]
            ]
          ]
        ],
        getPolygon: d => d,
        getLineColor: [0, 0, 0],
        getFillColor: [160, 160, 0],
        widthMinPixels: 4
      })
    ],
    goldenImage: './test/render/golden-images/polygon-globe.png'
  },
  {
    name: 'polygon-globe-extruded',
    views: [new GlobeView({resolution: 36})],
    viewState: {
      latitude: 0,
      longitude: 50,
      zoom: 1.5
    },
    layers: [
      new PolygonLayer({
        id: 'polygon-globe',
        data: [
          [
            [
              [60, 40],
              [30, -30],
              [-60, -40],
              [-30, 30]
            ],
            [
              [10, 10],
              [20, -20],
              [-10, -10],
              [-20, 20]
            ]
          ]
        ],
        getPolygon: d => d,
        extruded: true,
        wireframe: true,
        getElevation: 1e6,
        getLineColor: [0, 0, 0],
        getFillColor: [160, 160, 0],
        widthMinPixels: 4
      })
    ],
    imageDiffOptions: {
      threshold: 0.985
    },
    goldenImage: './test/render/golden-images/polygon-globe-extruded.png'
  }
];

describe.each(['webgl', 'webgpu'] as const)('%s', deviceType => {
  runRenderTestSuite(testCases as TestCase[], deviceType);
});
