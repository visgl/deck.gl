// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {MapLibreOverlay as DeckOverlay} from '@deck.gl/maplibre';
import {GeoJsonLayer, ArcLayer} from '@deck.gl/layers';
import {Map, NavigationControl, setWorkerUrl} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(maplibreWorkerUrl);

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

const map = new Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/positron',
  center: [0.45, 51.47],
  zoom: 4,
  bearing: 0,
  pitch: 30
});

const deckOverlay = new DeckOverlay({
  interleaved: true,
  layers: [
    new GeoJsonLayer<AirportProperties>({
      id: 'airports',
      data: airports,
      // Styles
      filled: true,
      pointRadiusMinPixels: 2,
      pointRadiusScale: 2000,
      getPointRadius: f => 11 - f.properties.scalerank,
      getFillColor: [200, 0, 80, 180],
      // Interactive props
      pickable: true,
      autoHighlight: true,
      onClick: info =>
        // eslint-disable-next-line
        info.object && alert(`${info.object.properties.name} (${info.object.properties.abbrev})`)
      // beforeId: 'waterway_line_label' // In interleaved mode, render the layer under map labels
    }),
    new ArcLayer<Airport>({
      id: 'arcs',
      data: majorAirports,
      // Styles
      getSourcePosition: f => [-0.4531566, 51.4709959], // London
      getTargetPosition: f => [f.geometry.coordinates[0], f.geometry.coordinates[1]],
      getSourceColor: [0, 128, 200],
      getTargetColor: [200, 0, 80],
      getWidth: 1
    })
  ]
});

map.addControl(deckOverlay);
map.addControl(new NavigationControl());
