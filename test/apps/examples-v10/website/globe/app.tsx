// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import {useState, useCallback} from 'react';

import {createRoot} from 'react-dom/client';

import {createLayerComponent, DeckGL} from '@deck.gl/react';
import {GlobeView, LightingEffect} from '@deck.gl/react/core';
import {GeoJsonLayer} from '@deck.gl/react/layers';
import {SimpleMeshLayer} from '@deck.gl/react/mesh-layers';
import type {Device} from '@luma.gl/core';
import {AmbientLight, _SunLight as SunLight} from '@deck.gl/core';

import {SphereGeometry} from '@luma.gl/engine';
import {load} from '@loaders.gl/core';
import {CSVLoader} from '@loaders.gl/tables/csv';

import DeckAnimatedArcGroupLayer from './animated-arc-group-layer';
import RangeInput from './range-input';
import type {GlobeViewState} from '@deck.gl/core';

// Data source
const DATA_URL = 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/globe';

const INITIAL_VIEW_STATE: GlobeViewState = {
  longitude: 0,
  latitude: 20,
  zoom: 0
};

const TIME_WINDOW = 900; // 15 minutes
const EARTH_RADIUS_METERS = 6.3e6;
const SEC_PER_DAY = 60 * 60 * 24;

const ambientLight = new AmbientLight({
  color: [255, 255, 255],
  intensity: 0.5
});
const sunLight = new SunLight({
  color: [255, 255, 255],
  intensity: 2.0,
  timestamp: 0
});

/** Sphere that the land and flights are drawn on. */
const EARTH_MESH = new SphereGeometry({radius: EARTH_RADIUS_METERS, nlat: 18, nlong: 36});

/** JSX component for the example's custom layer. */
const AnimatedArcGroupLayer = createLayerComponent(DeckAnimatedArcGroupLayer);

/** One flight with departure and arrival coordinates and timestamps. */
export type Flight = {
  /** Departure time in seconds on the animation timeline. */
  time1: number;
  /** Departure longitude in degrees. */
  lon1: number;
  /** Departure latitude in degrees. */
  lat1: number;
  /** Departure altitude in meters. */
  alt1: number;

  /** Arrival time in seconds on the animation timeline. */
  time2: number;
  /** Arrival longitude in degrees. */
  lon2: number;
  /** Arrival latitude in degrees. */
  lat2: number;
  /** Arrival altitude in meters. */
  alt2: number;
};

type DailyFlights = {
  date: string;
  flights: Flight[];
};

export default function App({device, data}: {device?: Device; data?: DailyFlights[]}) {
  const [currentTime, setCurrentTime] = useState(0);

  const timeRange: [number, number] = [currentTime, currentTime + TIME_WINDOW];

  const formatLabel = useCallback((t: number) => getDate(data, t).toUTCString(), [data]);

  if (data) {
    sunLight.timestamp = getDate(data, currentTime);
  }

  return (
    <>
      <DeckGL device={device} initialViewState={INITIAL_VIEW_STATE} controller={true}>
        {/* Subdivide large land polygons so that they follow the globe */}
        <GlobeView resolution={36} />
        <LightingEffect ambientLight={ambientLight} sunLight={sunLight} />
        <SimpleMeshLayer
          id="earth-sphere"
          data={[0]}
          mesh={EARTH_MESH}
          coordinateSystem="cartesian"
          getPosition={[0, 0, 0]}
          getColor={[255, 255, 255]}
        />
        <GeoJsonLayer
          id="earth-land"
          data="https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_land.geojson"
          // Styles
          stroked={false}
          filled={true}
          opacity={0.1}
          getFillColor={[30, 80, 120]}
        />
        {data?.map(({date, flights}) => (
          <AnimatedArcGroupLayer
            key={date}
            id={`flights-${date}`}
            data={flights}
            getHeight={0.5}
            getWidth={1}
            timeRange={timeRange}
            getSourceColor={[255, 0, 128]}
            getTargetColor={[0, 128, 255]}
            parameters={{cullMode: 'none'}}
          />
        ))}
      </DeckGL>
      {data && (
        <RangeInput
          min={0}
          max={data.length * SEC_PER_DAY}
          value={currentTime}
          animationSpeed={TIME_WINDOW * 0.2}
          formatLabel={formatLabel}
          onChange={setCurrentTime}
        />
      )}
    </>
  );
}

function getDate(data: DailyFlights[], t: number) {
  const index = Math.min(data.length - 1, Math.floor(t / SEC_PER_DAY));
  const date = data[index].date;
  const timestamp = new Date(`${date}T00:00:00Z`).getTime() + (t % SEC_PER_DAY) * 1000;
  return new Date(timestamp);
}

export async function renderToDOM(container: HTMLDivElement) {
  // See https://deck.gl/docs/developer-guide/tips-and-tricks#optimization-for-mobile
  // for browser UI guards that keep mobile controller gestures focused on the canvas.
  addCanvasInteractionGuards(container);

  const root = createRoot(container);
  root.render(<App />);

  const dates = [
    '2020-01-14',
    '2020-02-11',
    '2020-03-10',
    '2020-04-14',
    '2020-05-12',
    '2020-06-09',
    '2020-07-14',
    '2020-08-11',
    '2020-09-08',
    '2020-10-13',
    '2020-11-10',
    '2020-12-08'
  ];

  const data: DailyFlights[] = [];
  for (const date of dates) {
    const url = `${DATA_URL}/${date}.csv`;
    const flights: Flight[] = (await load(url, CSVLoader, {csv: {shape: 'object-row-table'}})).data;

    // Join flight data from multiple dates into one continuous animation
    const offset = SEC_PER_DAY * data.length;
    for (const f of flights) {
      f.time1 += offset;
      f.time2 += offset;
    }
    data.push({flights, date});
    root.render(<App data={data} />);
  }
}

function addCanvasInteractionGuards(container: HTMLDivElement): void {
  const preventCanvasBrowserUI = (event: Event) => {
    if (event.target instanceof HTMLCanvasElement) {
      event.preventDefault();
    }
  };
  const listenerOptions = {passive: false};

  for (const type of [
    'contextmenu',
    'selectstart',
    'gesturestart',
    'gesturechange',
    'gestureend'
  ]) {
    container.addEventListener(type, preventCanvasBrowserUI, listenerOptions);
  }
}
