// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, describe} from 'vitest';
import '@luma.gl/core';

import {DeckGL} from 'deck.gl';
import * as deck from 'deck.gl';

import * as layers from '@deck.gl/layers';
import * as aggregationLayers from '@deck.gl/aggregation-layers';
import * as carto from '@deck.gl/carto';
import * as geoLayers from '@deck.gl/geo-layers';
import * as meshLayers from '@deck.gl/mesh-layers';

import * as core from '@deck.gl/core';
import * as json from '@deck.gl/json';
import * as googleMaps from '@deck.gl/google-maps';
import * as mapbox from '@deck.gl/mapbox';
import * as maplibre from '@deck.gl/maplibre';
import * as react from '@deck.gl/react';
import * as testUtils from '@deck.gl/test-utils';

describe('Top-level imports', () => {
  const hasEmptyExports = obj => {
    for (const key in obj) {
      if (obj[key] === undefined) {
        return key;
      }
    }
    return false;
  };

  test('import "deck.gl"', () => {
    expect(hasEmptyExports(deck), 'No empty top-level export in deck.gl').toBeFalsy();
    expect(hasEmptyExports(core), 'No empty top-level export in @deck.gl/core').toBeFalsy();
  });

  test('import layers', () => {
    expect(hasEmptyExports(layers), 'No empty top-level export in @deck.gl/layers').toBeFalsy();
    expect(
      hasEmptyExports(aggregationLayers),
      'No empty top-level export in @deck.gl/aggregation-layers'
    ).toBeFalsy();
    expect(hasEmptyExports(carto), 'No empty top-level export in @deck.gl/carto').toBeFalsy();
    expect(
      hasEmptyExports(geoLayers),
      'No empty top-level export in @deck.gl/geo-layers'
    ).toBeFalsy();
    expect(
      hasEmptyExports(meshLayers),
      'No empty top-level export in @deck.gl/mesh-layers'
    ).toBeFalsy();
  });

  test('import utilities', async () => {
    expect(hasEmptyExports(json), 'No empty top-level export in @deck.gl/json').toBeFalsy();
    const arcgis = await import('@deck.gl/arcgis').catch(() => null);
    if (arcgis) {
      expect(hasEmptyExports(arcgis), 'No empty top-level export in @deck.gl/arcgis').toBeFalsy();
    }
    expect(
      hasEmptyExports(googleMaps),
      'No empty top-level export in @deck.gl/google-maps'
    ).toBeFalsy();
    expect(hasEmptyExports(mapbox), 'No empty top-level export in @deck.gl/mapbox').toBeFalsy();
    expect(hasEmptyExports(maplibre), 'No empty top-level export in @deck.gl/maplibre').toBeFalsy();
    expect(hasEmptyExports(react), 'No empty top-level export in @deck.gl/react').toBeFalsy();
    expect(
      hasEmptyExports(testUtils),
      'No empty top-level export in @deck.gl/test-utils'
    ).toBeFalsy();
  });

  test('selected imports', () => {
    expect(deck.Layer, 'Layer symbol imported').toBeTruthy();
    expect(deck.ScatterplotLayer, 'ScatterplotLayer symbol imported').toBeTruthy();
    expect(deck.ScreenGridLayer, 'ScreenGridLayer symbol imported').toBeTruthy();
    expect(deck.ArcLayer, 'ArcLayer symbol imported').toBeTruthy();
    expect(deck.LineLayer, 'LineLayer symbol imported').toBeTruthy();
    expect(deck.MapLibreOverlay, 'MapLibreOverlay symbol imported').toBeTruthy();

    for (const exports of [core, deck]) {
      expect(exports).not.toHaveProperty('COORDINATE_SYSTEM');
      expect(exports).not.toHaveProperty('PROJECTION_MODE');
      expect(exports).not.toHaveProperty('_PROJECTION_MODE');
    }
  });

  test('GlobeView exports', () => {
    for (const exports of [core, deck]) {
      for (const name of ['GlobeView', 'GlobeViewport', 'GlobeController']) {
        expect(exports[name], `${name} is exported`).toBeTruthy();
        expect(exports[`_${name}`], `_${name} is a deprecated alias`).toBe(exports[name]);
      }
    }
  });

  test('deck.gl React exports', () => {
    expect(DeckGL, 'DeckGL is the @deck.gl/react renderer').toBe(react.DeckGL);
    for (const name of [
      'createDeckGL',
      'Html',
      'useAfterRender',
      'useDeck',
      'useProjection',
      'useViewState'
    ]) {
      expect(deck[name], `${name} is re-exported from @deck.gl/react`).toBe(react[name]);
    }
    expect('default' in deck, 'deck.gl has no default export').toBe(false);
  });
});

test('deck.gl re-exports experimental 2D tile layers', () => {
  for (const name of ['_Tile2DLayer', '_MVT2DLayer', '_Terrain2DLayer'] as const) {
    expect(geoLayers[name]).toBeTypeOf('function');
    expect(deck[name]).toBe(geoLayers[name]);
  }
});

test('deck.gl re-exports', () => {
  const findMissingExports = (source, target) => {
    const missingExports = [];
    for (const key in source) {
      // Exclude experimental exports
      if (key[0] !== '_' && key !== 'experimental' && target[key] !== source[key]) {
        missingExports.push(key);
      }
    }
    return missingExports.length ? missingExports : null;
  };

  expect(
    findMissingExports(core, deck),
    'deck.gl re-exports everything from @deck.gl/core'
  ).toBeFalsy();
  expect(
    findMissingExports(layers, deck),
    'deck.gl re-exports everything from @deck.gl/layers'
  ).toBeFalsy();
  expect(
    findMissingExports(aggregationLayers, deck),
    'deck.gl re-exports everything from @deck.gl/aggregation-layers'
  ).toBeFalsy();
  expect(
    findMissingExports(geoLayers, deck),
    'deck.gl re-exports everything from @deck.gl/geo-layers'
  ).toBeFalsy();
  expect(
    findMissingExports(meshLayers, deck),
    'deck.gl re-exports everything from @deck.gl/mesh-layers'
  ).toBeFalsy();
  expect(
    findMissingExports(maplibre, deck),
    'deck.gl re-exports everything from @deck.gl/maplibre'
  ).toBeFalsy();
});
