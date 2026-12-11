// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global window */
/* eslint-disable import/namespace */
import {log} from '@deck.gl/core';
import {GoogleMapsOverlay} from '@deck.gl/google-maps';

export function createGoogleMapsDeckOverlay({
  container,
  googleMapsKey,
  layers,
  mapStyle = 'satellite',
  initialViewState = {latitude: 0, longitude: 0, zoom: 1}
}: {
  container: HTMLElement;
  googleMapsKey?: string;
  layers?: import('@deck.gl/core').LayersList;
  mapStyle?: string;
  initialViewState?: import('@deck.gl/core').MapViewState;
}) {
  if (!googleMapsKey) {
    log.warn('No Google Maps API key set')();
    return null;
  }
  const deckOverlay = new GoogleMapsOverlay({layers});
  const view = {
    center: {lat: initialViewState.latitude, lng: initialViewState.longitude},
    mapTypeId: mapStyle,
    zoom: initialViewState.zoom
  };

  const map = new google.maps.Map(container, view);
  deckOverlay.setMap(map);
  return deckOverlay;
}
