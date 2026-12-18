// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {ScatterplotLayer} from '@deck.gl/layers';
import {BrushingExtension} from '@deck.gl/extensions';
import {points} from 'deck.gl-test/data';
import {describe} from 'vitest';
import {runRenderTestSuite} from '../render-test-suite';
import {expandViewMatrix} from '../view-presets';
import {WIDTH, HEIGHT} from '../constants';
import type {TestCase} from '../deck-test-utils';

// Brushing radius in meters; a ~3 km circle around the canvas centre at zoom 11.5
const BRUSHING_RADIUS = 3000;

/**
 * Places the pointer at the canvas centre. `context.mousePosition` is what BrushingExtension
 * reads in draw(); Deck only overwrites it on real pointer events, so the injected value
 * persists for the whole test.
 */
const setMousePosition: TestCase['onBeforeRender'] = ({deck}) => {
  // @ts-expect-error accessing protected layerManager
  deck.layerManager.context.mousePosition = {x: WIDTH / 2, y: HEIGHT / 2};
  // @ts-expect-error accessing protected layerManager
  deck.layerManager.setNeedsRedraw('brushing-test');
};

const getPointLayer = (id: string, props = {}) =>
  new ScatterplotLayer({
    id,
    data: points,
    getPosition: d => d.COORDINATES,
    getFillColor: [0, 160, 0],
    getRadius: 6,
    radiusUnits: 'pixels',
    brushingEnabled: true,
    brushingRadius: BRUSHING_RADIUS,
    extensions: [new BrushingExtension()],
    ...props
  });

/** Point grid at 60°N, where a degree of longitude is half the length of a degree of latitude */
const HIGH_LATITUDE_VIEW_STATE = {longitude: 10, latitude: 60, zoom: 11.5, pitch: 0, bearing: 0};
const highLatitudePoints: {position: [number, number]}[] = [];
for (let i = -15; i <= 15; i++) {
  for (let j = -15; j <= 15; j++) {
    highLatitudePoints.push({position: [10 + i * 0.006, 60 + j * 0.003]});
  }
}

/** A true 1.5 km radius at 60°N spans 111 px at zoom 11.5 and 222 px at zoom 12.5 */
// The dots cover few pixels, so the threshold is tight enough to catch a 750 m circle
const HIGH_LATITUDE_DIFF_OPTIONS = {threshold: 0.995};
const getHighLatitudeLayer = (id: string) =>
  getPointLayer(id, {
    data: highLatitudePoints,
    getPosition: d => d.position,
    brushingRadius: 1500
  });

const testCases: TestCase[] = [
  {
    // Golden: green 6 px dots only inside a ~3 km circle around the canvas centre, the same on
    // the map and on the globe
    name: 'brushing-source',
    layers: [getPointLayer('brushing-source')]
  },
  {
    // Golden: every green dot of the dataset, nothing filtered
    name: 'brushing-disabled',
    layers: [getPointLayer('brushing-disabled', {brushingEnabled: false})]
  }
]
  .flatMap(({name, layers}) =>
    expandViewMatrix(
      {
        name,
        layers,
        onBeforeRender: setMousePosition,
        overrides: {
          globe: {
            skip: ['webgpu'],
            imageDiffOptions: {threshold: 0.985}
          }
        }
      },
      ['map', 'globe']
    )
  )
  .concat([
    {
      // Below zoom 12 the radius was shrunk by cos(60°) to 750 m; now a 1.5 km circle
      // Golden: grid dots inside a 111 px radius circle around the canvas centre, 9 dots across
      name: 'brushing-high-latitude-below-zoom-12',
      goldenImage: './test/render/golden-images/brushing-high-latitude-below-zoom-12.png',
      viewState: HIGH_LATITUDE_VIEW_STATE,
      layers: [getHighLatitudeLayer('brushing-high-latitude-below-zoom-12')],
      onBeforeRender: setMousePosition,
      imageDiffOptions: HIGH_LATITUDE_DIFF_OPTIONS
    },
    {
      // Golden: the same 1.5 km circle at zoom 12.5, 222 px radius, 9 dots across
      name: 'brushing-high-latitude-above-zoom-12',
      goldenImage: './test/render/golden-images/brushing-high-latitude-above-zoom-12.png',
      viewState: {...HIGH_LATITUDE_VIEW_STATE, zoom: 12.5},
      layers: [getHighLatitudeLayer('brushing-high-latitude-above-zoom-12')],
      onBeforeRender: setMousePosition,
      imageDiffOptions: HIGH_LATITUDE_DIFF_OPTIONS
    }
  ]);

describe.each([
  'webgl'
  // 'webgpu'
] as const)('%s', deviceType => {
  runRenderTestSuite(testCases, deviceType);
});
