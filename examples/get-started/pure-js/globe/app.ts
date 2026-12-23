// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, GlobeView} from '@deck.gl/core';
import {SolidPolygonLayer, GeoJsonLayer, ArcLayer} from '@deck.gl/layers';

import type {Feature, FeatureCollection, Point} from 'geojson';

/** Airport labels and the scale rank used to size points and select routes. */
type AirportProperties = {name: string; abbrev: string; scalerank: number};
/** A point feature from the Natural Earth airport dataset. */
type Airport = Feature<Point, AirportProperties>;

// source: Natural Earth http://www.naturalearthdata.com/ via geojson.xyz
const COUNTRIES =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_admin_0_scale_rank.geojson'; //eslint-disable-line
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

const INITIAL_VIEW_STATE = {
  latitude: 20,
  longitude: 30,
  zoom: 0
};

new Deck({
  // Without a resolution, a polygon that covers the entire earth has no area on the globe
  views: new GlobeView({resolution: 36}),
  initialViewState: INITIAL_VIEW_STATE,
  controller: true,
  layers: [
    // A GeoJSON polygon that covers the entire earth
    // See /docs/api-reference/globe-view.md#remarks
    new SolidPolygonLayer({
      id: 'background',
      data: [
        // biome-ignore format: preserve layout
        [[-180, 90], [0, 90], [180, 90], [180, -90], [0, -90], [-180, -90]]
      ],
      opacity: 0.5,
      getPolygon: d => d,
      stroked: false,
      filled: true,
      getFillColor: [5, 10, 40]
    }),
    new GeoJsonLayer({
      id: 'base-map',
      data: COUNTRIES,
      // Styles
      stroked: true,
      filled: true,
      lineWidthMinPixels: 2,
      getLineColor: [5, 10, 40],
      getFillColor: [15, 40, 80]
    }),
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
    }),
    new ArcLayer<Airport>({
      id: 'arcs',
      data: majorAirports,
      // Styles
      getSourcePosition: f => [-0.4531566, 51.4709959], // London
      getTargetPosition: f => [f.geometry.coordinates[0], f.geometry.coordinates[1]],
      getSourceColor: [0, 128, 200],
      getTargetColor: [200, 0, 80],
      getWidth: 1,
      parameters: {cullMode: 'none'}
    })
  ]
});
