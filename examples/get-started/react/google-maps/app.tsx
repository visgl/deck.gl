// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useReducer} from 'react';
import {createRoot} from 'react-dom/client';
import {APIProvider, Map, useMap} from '@vis.gl/react-google-maps';
import {DeckGL} from '@deck.gl/react/google-maps';
import {GeoJsonLayer, ArcLayer} from '@deck.gl/react/layers';

import type {Feature, FeatureCollection, Point} from 'geojson';

/** Airport labels and the scale rank used to size points and select routes. */
type AirportProperties = {name: string; abbrev: string; scalerank: number};
/** A point feature from the Natural Earth airport dataset. */
type Airport = Feature<Point, AirportProperties>;

// source: Natural Earth http://www.naturalearthdata.com/ via geojson.xyz
const AIR_PORTS =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_10m_airports.geojson';
/** Loads the airport features shared by the point and route layers. */
const airports = fetch(AIR_PORTS).then(
  (response): Promise<FeatureCollection<Point, AirportProperties>> => response.json()
);
/** Selects airports with a scale rank below four for the route layer. */
const majorAirports = airports.then(({features}) =>
  features.filter(f => f.properties.scalerank < 4)
);

// Set your Google Maps API key here or via environment variable
const GOOGLE_MAPS_API_KEY = process.env.GoogleMapsAPIKey; // eslint-disable-line
const GOOGLE_MAP_ID = process.env.GoogleMapsMapId; // eslint-disable-line

/** Shows the clicked airport's name and code. */
function onClick(info: {object?: {properties: AirportProperties} | null}) {
  if (info.object) {
    // eslint-disable-next-line
    alert(`${info.object.properties.name} (${info.object.properties.abbrev})`);
  }
}

/** The airports and routes from London on a Google map. */
function Root() {
  // The map rendered by <Map> below; useMap works anywhere inside <APIProvider>
  const map = useMap();
  // The overlay replaces its deck.gl instance after a fallback to a raster map or a lost WebGL
  // context. Counting loads and keying the layers with the count gives each instance new layers.
  // See https://github.com/visgl/deck.gl/issues/11755
  const [loadCount, onLoad] = useReducer((count: number) => count + 1, 0);

  return (
    <Map defaultCenter={{lat: 51.47, lng: 0.45}} defaultZoom={4} mapId={GOOGLE_MAP_ID}>
      <DeckGL map={map} onLoad={onLoad}>
        <GeoJsonLayer<AirportProperties>
          key={`airports-${loadCount}`}
          id="airports"
          data={airports}
          // Styles
          filled={true}
          pointRadiusMinPixels={2}
          pointRadiusScale={2000}
          getPointRadius={f => 11 - f.properties.scalerank}
          getFillColor={[200, 0, 80, 180]}
          // Interactive props
          pickable={true}
          autoHighlight={true}
          onClick={onClick}
        />
        <ArcLayer<Airport>
          key={`arcs-${loadCount}`}
          id="arcs"
          data={majorAirports}
          // Styles
          getSourcePosition={f => [-0.4531566, 51.4709959]} // London
          getTargetPosition={f => [f.geometry.coordinates[0], f.geometry.coordinates[1]]}
          getSourceColor={[0, 128, 200]}
          getTargetColor={[200, 0, 80]}
          getWidth={1}
        />
      </DeckGL>
    </Map>
  );
}

/* global document */
const container = document.getElementById('app')!;
createRoot(container).render(
  <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
    <Root />
  </APIProvider>
);
