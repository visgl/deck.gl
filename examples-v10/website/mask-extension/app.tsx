// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';

import {createLayerComponent} from '@deck.gl/react';
import {DeckGL} from '@deck.gl/react/maplibre';
import type {Device} from '@luma.gl/core';
import {GeoJsonLayer} from '@deck.gl/react/layers';
import {MaskExtension} from '@deck.gl/extensions';

import {load} from '@loaders.gl/core';
import {CSVLoader} from '@loaders.gl/tables/csv';

import DeckAnimatedArcLayer from './animated-arc-group-layer';
import RangeInput from './range-input';
import type {MapViewState} from '@deck.gl/core';
import type {AnimatedArcLayerProps} from './animated-arc-layer';

// Data source
const DATA_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/globe/2020-01-14.csv';
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/dark';

/** JSX component for the example's custom layer. */
const AnimatedArcLayer = createLayerComponent(DeckAnimatedArcLayer);

/** Created once so the masked city layer keeps the same extension instance. */
const MASK_EXTENSIONS = [new MaskExtension()];

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -40,
  latitude: 40,
  zoom: 2,
  pitch: 0,
  bearing: 0
};

type Flight = {
  // Departure
  time1: number;
  lon1: number;
  lat1: number;
  alt1: number;

  // Arrival
  time2: number;
  lon2: number;
  lat2: number;
  alt2: number;
};

/* eslint-disable react/no-deprecated */
export default function App({
  device,
  data,
  mapStyle = MAP_STYLE,
  showFlights = true,
  timeWindow = 30,
  animationSpeed = 3
}: {
  device?: Device;
  data?: Flight[];
  mapStyle?: string;
  showFlights?: boolean;
  timeWindow?: number;
  animationSpeed?: number;
}) {
  const [map, setMap] = useState<MapRef | null>(null);
  const [currentTime, setCurrentTime] = useState(0);

  const flightLayerProps: Partial<AnimatedArcLayerProps<Flight>> = {
    data,
    greatCircle: true,
    getSourcePosition: d => [d.lon1, d.lat1],
    getTargetPosition: d => [d.lon2, d.lat2],
    getSourceTimestamp: d => d.time1,
    getTargetTimestamp: d => d.time2,
    getHeight: 0
  };

  return (
    <>
      <Map
        ref={setMap}
        reuseMaps
        mapStyle={mapStyle}
        initialViewState={INITIAL_VIEW_STATE}
        maxZoom={6}
        style={MAP_CONTAINER_STYLE}
      >
        <DeckGL map={map} device={device}>
          {showFlights && (
            <AnimatedArcLayer<Flight>
              {...flightLayerProps}
              id="flight-paths"
              timeRange={[currentTime - 600, currentTime]} // 10 minutes
              getWidth={0.2}
              widthMinPixels={1}
              widthMaxPixels={4}
              widthUnits="common"
              getSourceColor={[180, 232, 255]}
              getTargetColor={[180, 232, 255]}
              parameters={{depthCompare: 'always'}}
            />
          )}
          <AnimatedArcLayer<Flight>
            {...flightLayerProps}
            id="flight-mask"
            timeRange={[currentTime - timeWindow * 60, currentTime]}
            operation="mask"
            getWidth={5000}
            widthUnits="meters"
          />
          <GeoJsonLayer
            id="cities"
            data="https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_10m_populated_places_simple.geojson"
            pointType="circle"
            pointRadiusUnits="pixels"
            getFillColor={[255, 232, 180]}
          />
          <GeoJsonLayer
            id="cities-highlight"
            data="https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_10m_populated_places_simple.geojson"
            pointType="circle"
            pointRadiusUnits="common"
            pointRadiusScale={0.3}
            pointRadiusMinPixels={2}
            pointRadiusMaxPixels={30}
            getLineColor={[255, 232, 180, 90]}
            getLineWidth={3}
            lineWidthUnits="pixels"
            filled={false}
            stroked={true}
            extensions={MASK_EXTENSIONS}
            maskId="flight-mask"
          />
        </DeckGL>
      </Map>
      {data && (
        <RangeInput
          min={0}
          max={86400}
          value={currentTime}
          animationSpeed={animationSpeed}
          formatLabel={formatTimeLabel}
          onChange={setCurrentTime}
        />
      )}
    </>
  );
}

function formatTimeLabel(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const s = seconds % 60;
  return [h, m, s].map(x => x.toString().padStart(2, '0')).join(':');
}

export async function renderToDOM(container: HTMLDivElement) {
  const root = createRoot(container);
  root.render(<App />);

  const flights = (await load(DATA_URL, CSVLoader, {csv: {shape: 'object-row-table'}})).data;
  root.render(<App data={flights} showFlights />);
}
