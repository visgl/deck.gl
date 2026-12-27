// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import {Map as MapboxMap} from 'react-map-gl/mapbox';
import {DeckGL} from '@deck.gl/react/mapbox';
import type {Config} from '../../types';
import {getBaseMapViewState} from '../../config';

import 'mapbox-gl/dist/mapbox-gl.css';

// Set your Mapbox token here or via environment variable
// eslint-disable-next-line no-process-env
const MAPBOX_TOKEN = process.env.MapboxAccessToken;

type MapboxComponentProps = {
  config: Config;
};

export default function MapboxComponent({config}: MapboxComponentProps) {
  const {
    mapStyle,
    initialViewState,
    layers,
    interleaved,
    multiView,
    views,
    layerFilter,
    useDevicePixels,
    onViewStateChange
  } = config;

  // For multi-view, extract the mapbox view state for the base map
  const mapInitialViewState = getBaseMapViewState(initialViewState);
  // Multi-view props, untyped as in the pure-JS renderer: the overlay types leave out `views`
  // and `initialViewState`, but the map roots pass them on to deck.gl
  const multiViewProps: object = multiView ? {views, layerFilter, initialViewState} : {};

  return (
    <div style={{width: '100%', height: '100%'}}>
      <MapboxMap
        key={`mapbox-${interleaved}-${multiView}-${useDevicePixels}`}
        mapStyle={mapStyle}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={mapInitialViewState}
        onMove={e => {
          onViewStateChange?.({
            latitude: e.viewState.latitude,
            longitude: e.viewState.longitude,
            zoom: e.viewState.zoom,
            bearing: e.viewState.bearing,
            pitch: e.viewState.pitch
          });
        }}
      >
        <DeckGL
          layers={layers}
          interleaved={interleaved}
          useDevicePixels={useDevicePixels}
          {...multiViewProps}
        />
      </MapboxMap>
    </div>
  );
}
