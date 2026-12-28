// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect} from 'react';
import {APIProvider, Map, useApiIsLoaded, useMap} from '@vis.gl/react-google-maps';
import {DeckGL} from '@deck.gl/react/google-maps';
import type {DeckProps} from '@deck.gl/core';

/** Fills the playground's right pane, which is positioned. */
const CONTAINER_STYLE: React.CSSProperties = {position: 'absolute', inset: 0};

/** Centers the loading message in the pane until the Maps JavaScript API has loaded. */
const LOADING_STYLE: React.CSSProperties = {
  ...CONTAINER_STYLE,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#666'
};

/** The map type shown when the JSON has no `mapTypeId`. */
const DEFAULT_MAP_TYPE_ID = 'satellite';

/** Props of the playground's Google Maps renderer: the JSON's props and the API key. */
export type DeckWithGoogleMapsProps = DeckProps & {
  /**
   * The JSON's view state. Its `latitude`, `longitude`, `zoom`, `bearing` and `pitch` place the
   * map.
   */
  initialViewState: Record<string, any>;
  /** The Google Maps API key. */
  googleMapsToken?: string;
  /** A Google Maps map type, such as `'roadmap'`. Default: `'satellite'`. */
  mapTypeId?: string;
  /** A Google Maps map ID. With one, the map is a vector map and deck.gl draws interleaved. */
  mapId?: string;
};

/**
 * Renders the JSON layers over a Google map. `APIProvider` loads the Maps JavaScript API, and the
 * map owns the camera.
 */
export default function DeckWithGoogleMaps(props: DeckWithGoogleMapsProps) {
  const {googleMapsToken = ''} = props;

  return (
    <APIProvider apiKey={googleMapsToken}>
      <GoogleMapWithDeck {...props} />
    </APIProvider>
  );
}

/**
 * The Google map with the deck.gl overlay. Rendered inside `APIProvider`, so `useMap` returns the
 * map that `<Map>` creates.
 */
function GoogleMapWithDeck(props: DeckWithGoogleMapsProps) {
  const {initialViewState, layers, mapTypeId = DEFAULT_MAP_TYPE_ID, mapId} = props;
  /** Where the JSON's view state places the map. The zoom is a Google Maps zoom level. */
  const {latitude = 0, longitude = 0, zoom = 1, bearing = 0, pitch = 0} = initialViewState || {};
  /** The map that `<Map>` creates, or `null` until it exists. */
  const map = useMap();
  /** Whether the Maps JavaScript API has loaded. */
  const apiIsLoaded = useApiIsLoaded();

  // The map owns the camera, so a new view state in the JSON moves the map
  useEffect(() => {
    map?.moveCamera({center: {lat: latitude, lng: longitude}, zoom, heading: bearing, tilt: pitch});
  }, [map, latitude, longitude, zoom, bearing, pitch]);

  return (
    <div style={CONTAINER_STYLE}>
      {!apiIsLoaded && <div style={LOADING_STYLE}>Loading Google Maps…</div>}
      <Map
        defaultCenter={{lat: latitude, lng: longitude}}
        defaultZoom={zoom}
        defaultHeading={bearing}
        defaultTilt={pitch}
        mapTypeId={mapTypeId}
        mapId={mapId}
      >
        {/* `<Map>` renders its children once the map exists */}
        <DeckGL map={map} layers={layers} />
      </Map>
    </div>
  );
}
