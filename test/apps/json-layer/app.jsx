// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL, createLayerComponent} from '@deck.gl/react';
import {MapView} from '@deck.gl/react/core';
import * as layers from '@deck.gl/layers';
import DeckJSONLayer from './json-layer/json-layer';

import LAYERS_JSON from './layers.json';

/** The starting camera. */
const INITIAL_VIEW_STATE = {
  latitude: 49.254,
  longitude: -123.13,
  zoom: 11,
  maxZoom: 16,
  pitch: 45,
  bearing: 0
};

/** JSX component for the app's `JSONLayer`. */
const JSONLayer = createLayerComponent(DeckJSONLayer);

/** The layer classes that the JSON can name. */
const CONFIGURATION = {classes: layers};

/**
 * Renders the layers described by a JSON array.
 * @param props.data The layer descriptions. Default: `layers.json`.
 */
export function App({data = LAYERS_JSON}) {
  return (
    <DeckGL width="100%" height="100%" initialViewState={INITIAL_VIEW_STATE} controller={true}>
      <MapView />
      <JSONLayer id="json-layer" data={data} configuration={CONFIGURATION} />
    </DeckGL>
  );
}

/* global document */
const container = document.body.appendChild(document.createElement('div'));
createRoot(container).render(<App />);
