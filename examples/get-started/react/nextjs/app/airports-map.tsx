// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// DeckGL creates a browser renderer, so the module that imports it is a client module.
'use client';

import {useEffect, useMemo, useState} from 'react';
import {DeckGL} from '@deck.gl/react';
import {GeoJsonLayer, ArcLayer} from '@deck.gl/react/layers';
import {CompassWidget} from '@deck.gl/react/widgets';

import type {Feature, FeatureCollection, Point} from 'geojson';

/** Airport labels and the scale rank used to size points and select routes. */
type AirportProperties = {name: string; abbrev: string; scalerank: number};
/** A point feature from the Natural Earth airport dataset. */
type Airport = Feature<Point, AirportProperties>;

// source: Natural Earth http://www.naturalearthdata.com/ via geojson.xyz
/** Country outlines drawn as the base map. */
const COUNTRIES =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_admin_0_scale_rank.geojson'; //eslint-disable-line
/** Airports, loaded once for both the point and route layers. */
const AIR_PORTS =
  'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_10m_airports.geojson';

/** The camera when the page loads, over London. */
const INITIAL_VIEW_STATE = {
  latitude: 51.47,
  longitude: 0.45,
  zoom: 4,
  bearing: 0,
  pitch: 30
};

/** Airports and the routes from London, with a compass widget. */
export function AirportsMap() {
  // Load the airports in the browser, after the page is hydrated.
  const [airports, setAirports] = useState<Airport[]>([]);
  useEffect(() => {
    fetch(AIR_PORTS)
      .then((response): Promise<FeatureCollection<Point, AirportProperties>> => response.json())
      .then(data => setAirports(data.features));
  }, []);
  /** Airports with a scale rank below four, for the route layer. */
  const majorAirports = useMemo(() => airports.filter(f => f.properties.scalerank < 4), [airports]);

  /** Shows the clicked airport's name and code. */
  const onClick = (info: {object?: {properties: AirportProperties} | null}) => {
    if (info.object) {
      // eslint-disable-next-line
      alert(`${info.object.properties.name} (${info.object.properties.abbrev})`);
    }
  };

  return (
    <DeckGL controller={true} initialViewState={INITIAL_VIEW_STATE}>
      <GeoJsonLayer
        id="base-map"
        data={COUNTRIES}
        stroked={true}
        filled={true}
        lineWidthMinPixels={2}
        opacity={0.4}
        getLineColor={[60, 60, 60]}
        getFillColor={[200, 200, 200]}
      />
      <GeoJsonLayer<AirportProperties>
        id="airports"
        data={airports}
        filled={true}
        pointRadiusMinPixels={2}
        pointRadiusScale={2000}
        getPointRadius={f => 11 - f.properties.scalerank}
        getFillColor={[200, 0, 80, 180]}
        pickable={true}
        autoHighlight={true}
        onClick={onClick}
      />
      <ArcLayer<Airport>
        id="arcs"
        data={majorAirports}
        getSourcePosition={() => [-0.4531566, 51.4709959]}
        getTargetPosition={f => [f.geometry.coordinates[0], f.geometry.coordinates[1]]}
        getSourceColor={[0, 128, 200]}
        getTargetColor={[200, 0, 80]}
        getWidth={1}
      />
      <CompassWidget />
    </DeckGL>
  );
}
