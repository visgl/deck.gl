// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useRef} from 'react';
import {createRoot} from 'react-dom/client';

import ArcGISMap from '@arcgis/core/Map';
import MapView from '@arcgis/core/views/MapView';
import '@arcgis/core/assets/esri/themes/light/main.css';
import {DeckLayer} from '@deck.gl/arcgis';
import type {PickingInfo} from '@deck.gl/core';
import {GeoJsonLayer, ArcLayer} from '@deck.gl/layers';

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

const layers = [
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
      info.object &&
      // eslint-disable-next-line
      alert(`${info.object.properties.name} (${info.object.properties.abbrev})`)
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
];

function App() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = new DeckLayer({});
    layer.deck.set({
      layers,
      getTooltip: (info: PickingInfo<Airport>) => info.object && info.object.properties.name
    });
    const view = new MapView({
      container: container.current!,
      map: new ArcGISMap({basemap: 'dark-gray-vector', layers: [layer]}),
      center: [0.119167, 52.205276],
      zoom: 5
    });
    return () => view.destroy();
  }, []);

  return <div ref={container} style={{height: '100%'}} />;
}

/* global document */
createRoot(document.getElementById('root')!).render(<App />);
