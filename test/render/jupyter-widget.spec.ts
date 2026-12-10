// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Renders pydeck-style JSON through the jupyter-widget's createDeck and updateDeck.

import {describe, test, beforeAll, afterAll} from 'vitest';
import type {Deck} from '@deck.gl/core';
import {createDeck, updateDeck} from '@deck.gl/jupyter-widget';
import {captureAndDiffScreenshot, createContainer, removeContainer} from './deck-test-utils';
import {isRenderTestDeviceEnabled} from './render-test-suite';

/** A JSON input for the widget and the golden image it should render. */
type JupyterWidgetTestCase = {
  /** Test name. */
  name: string;
  /** Deck JSON, as pydeck serializes it. */
  json: {layers: unknown[]} & Record<string, unknown>;
  /** Path of the golden image. */
  goldenImage: string;
};

/** Latitude, longitude pairs of the points shared by the aggregation layer cases. */
const HEXAGON_LAT_LON = [
  0, 0, 0, 0, 0, 0, 0, 1, 0.1, 1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.2, 1.2, 0.2, 1.2, 0.2,
  1.2, 0.2, 1.2, 0.1, 0.1, 0.1, 0.1, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 0.1, 0.1, 1.2, 1.2, 1.2, 1.2,
  0.1, 0.1, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2
];

/** Points shared by the aggregation layer cases. */
const HEXAGON_DATA = Array.from({length: HEXAGON_LAT_LON.length / 2}, (_, i) => ({
  lat: HEXAGON_LAT_LON[i * 2],
  lon: HEXAGON_LAT_LON[i * 2 + 1]
}));

/** Color range shared by the aggregation layer cases. */
const COLOR_RANGE = [
  [1, 152, 189],
  [73, 227, 206],
  [216, 254, 181],
  [254, 237, 177],
  [254, 173, 84],
  [209, 55, 78]
];

/** Tilted view shared by the aggregation layer cases. */
const TILTED_VIEW = {
  viewState: {longitude: 0, latitude: 0, zoom: 6, pitch: 40.5, bearing: -27},
  views: [{'@@type': 'MapView', controller: true}]
};

/** Classic script that defines `window.CustomLayerLibrary` with a `DemoCompositeLayer`. */
const CUSTOM_LIBRARIES = [
  {
    libraryName: 'CustomLayerLibrary',
    resourceUri: '/test/render/jupyter-widget-custom-layer-bundle.js'
  }
];

const TEST_CASES: JupyterWidgetTestCase[] = [
  {
    name: 'ScatterplotLayer',
    // Golden: two red circles, one at the center and one up and to the right
    json: {
      viewState: {longitude: 0, latitude: 0, zoom: 13},
      layers: [
        {
          '@@type': 'ScatterplotLayer',
          data: [
            [0, 0],
            [0.01, 0.01]
          ],
          getPosition: '@@=-',
          getRadius: 500,
          getFillColor: [255, 0, 0]
        }
      ]
    },
    goldenImage: './test/render/golden-images/jupyter-widget-scatterplot.png'
  },
  {
    name: 'ScatterplotLayer and TextLayer',
    // Golden: four colored circles at the corners of a square, and blue "Test" and "Testing"
    // labels starting at the center
    json: {
      viewState: {maxZoom: 20, zoom: 15},
      layers: [
        {
          '@@type': 'ScatterplotLayer',
          data: [
            {position: [-0.002, 0.002], rgb: [136, 45, 97]},
            {position: [-0.002, -0.002], rgb: [170, 57, 57]},
            {position: [0.002, -0.002], rgb: [45, 136, 45]},
            {position: [0.002, 0.002], rgb: [123, 159, 53]}
          ],
          getFillColor: '@@=rgb',
          getPosition: '@@=position',
          getRadius: 100
        },
        {
          '@@type': 'TextLayer',
          data: [
            {position: [0, 0], text: 'Test'},
            {position: [0.002, 0], text: 'Testing'}
          ],
          fontSize: 144,
          getColor: [0, 0, 255],
          getPosition: '@@=position',
          getTextAnchor: 'start',
          fontFamily: 'Times'
        }
      ]
    },
    goldenImage: './test/render/golden-images/jupyter-widget-scatterplot-and-text.png'
  },
  {
    name: 'GeoJsonLayer',
    // Golden: a translucent yellow triangle with a red outline, between San Francisco, the
    // prime meridian and the equator
    json: {
      viewState: {longitude: -122.45, latitude: 37.8, zoom: 1},
      layers: [
        {
          '@@type': 'GeoJsonLayer',
          data: {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {},
                geometry: {
                  type: 'Polygon',
                  coordinates: [
                    [
                      [-122.42923736572264, 37.80544394934271],
                      [0, 37.80544394934271],
                      [-122.42923736572264, 0],
                      [-122.42923736572264, 37.80544394934271]
                    ]
                  ]
                }
              }
            ]
          },
          stroked: true,
          filled: true,
          lineWidthMinPixels: 2,
          opacity: 0.4,
          getLineColor: [255, 100, 100],
          getFillColor: [200, 160, 0, 180]
        }
      ]
    },
    goldenImage: './test/render/golden-images/jupyter-widget-geojsonlayer.png'
  },
  {
    name: 'HexagonLayer with Function',
    // Golden: tilted extruded hexagons, colored and raised by point count
    json: {
      ...TILTED_VIEW,
      layers: [
        {
          '@@type': 'HexagonLayer',
          id: 'heatmap',
          data: HEXAGON_DATA,
          elevationRange: [0, 150],
          elevationScale: 1800,
          extruded: true,
          getPosition: '@@=[lon, lat]',
          radius: 10000,
          upperPercentile: 100,
          colorRange: COLOR_RANGE
        }
      ]
    },
    goldenImage: './test/render/golden-images/jupyter-widget-hexagon-layer-function-syntax.png'
  },
  {
    name: 'Failed HexagonLayer, Successful Heatmap',
    // The HexagonLayer's getPosition is not an `@@=` function, so only the heatmap should draw
    // Golden: a tilted heatmap of the points and no hexagons
    json: {
      ...TILTED_VIEW,
      layers: [
        {
          '@@type': 'HexagonLayer',
          id: 'failed-heatmap',
          data: HEXAGON_DATA,
          elevationRange: [0, 15],
          elevationScale: 1800,
          getPosition: '[lon, lat]',
          radius: 10000,
          upperPercentile: 100,
          colorRange: COLOR_RANGE
        },
        {
          '@@type': 'HeatmapLayer',
          id: 'successful-heatmap',
          data: HEXAGON_DATA,
          getPosition: '@@=[lon, lat]',
          radiusPixels: 100,
          colorRange: COLOR_RANGE
        }
      ]
    },
    goldenImage: './test/render/golden-images/jupyter-widget-failed-function.png'
  },
  {
    name: 'CustomLayer',
    // A DemoCompositeLayer from CUSTOM_LIBRARIES
    // Golden: six large green circles with black outlines along a diagonal
    json: {
      viewState: {longitude: 0, latitude: 0, zoom: 4},
      layers: [
        {
          '@@type': 'DemoCompositeLayer',
          data: [
            [0, 0],
            [2, 0],
            [0, 2],
            [2, 2],
            [3, 3],
            [4, 4]
          ],
          getPosition: '@@=-',
          getLineColor: [0, 0, 0],
          getFillColor: [20, 160, 0, 180],
          getRadius: 1000000
        }
      ]
    },
    goldenImage: './test/render/golden-images/jupyter-widget-custom-layer.png'
  }
];

/**
 * Applies a test case's JSON to the widget's deck, creating the deck on the first call, and
 * resolves once the case's layers have loaded and drawn.
 */
function renderJson(
  deck: Deck | null,
  container: HTMLDivElement,
  testCase: JupyterWidgetTestCase
): Promise<Deck> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(
      () => reject(new Error(`${testCase.name}: render timeout`)),
      60000
    );

    const onAfterRender = () => {
      // @ts-expect-error Accessing protected layerManager
      const layerManager = deck!.layerManager;
      const layers = deck!.props.layers as {isLoaded: boolean}[];
      // Layers from a custom library are left out until the library loads
      if (
        layers.length === testCase.json.layers.length &&
        layers.every(layer => layer.isLoaded) &&
        !layerManager?.needsUpdate()
      ) {
        clearTimeout(timeoutId);
        resolve(deck!);
      }
    };

    if (deck) {
      updateDeck(testCase.json, deck);
    } else {
      deck = createDeck({
        container,
        jsonInput: testCase.json,
        customLibraries: CUSTOM_LIBRARIES
      }) as unknown as Deck;
    }
    deck.setProps({onAfterRender});
  });
}

describe('jupyter-widget', () => {
  // The widget creates its own WebGL device
  if (!isRenderTestDeviceEnabled('webgl')) {
    test.skip('webgl', () => {});
    return;
  }

  let container: HTMLDivElement;
  let deck: Deck | null = null;

  beforeAll(() => {
    container = createContainer('jupyter-widget-container');
    // The goldens were captured on a white notebook page
    container.style.background = 'white';
  });

  afterAll(() => {
    deck?.finalize();
    removeContainer(container);
  });

  for (const testCase of TEST_CASES) {
    // The cases share one deck, as a notebook cell does across updates
    test(testCase.name, async () => {
      deck = await renderJson(deck, container, testCase);
      await captureAndDiffScreenshot(testCase, {deck});
    });
  }
});
