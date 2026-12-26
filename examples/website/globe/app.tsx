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
import {_TimelineWidget as TimelineWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';
import './timeline.css';
import type {Device} from '@luma.gl/core';
import {AmbientLight, _SunLight as SunLight} from '@deck.gl/core';

import {SphereGeometry} from '@luma.gl/engine';
import {load} from '@loaders.gl/core';
import {CSVLoader} from '@loaders.gl/tables/csv';

import DeckAnimatedArcGroupLayer from './animated-arc-group-layer';
import DeckGlobeGlowLayer from './globe-glow-layer';
import type {GlobeViewState} from '@deck.gl/core';

// Data source
const DATA_URL = 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/globe';

const INITIAL_VIEW_STATE: GlobeViewState = {
  longitude: 0,
  latitude: 20,
  // Fit the globe in the window, with room for the flights above it
  zoom:
    typeof window !== 'undefined'
      ? Math.log2(Math.min(window.innerWidth, window.innerHeight * 0.6) / 160)
      : 1.3
};

const TIME_WINDOW = 900; // 15 minutes
const EARTH_RADIUS_METERS = 6.3e6;
const SEC_PER_DAY = 60 * 60 * 24;
/** Start at noon UTC, when it is day in Africa and Europe. */
const INITIAL_TIME = SEC_PER_DAY / 2;

const ambientLight = new AmbientLight({
  color: [255, 255, 255],
  intensity: 1
});
const sunLight = new SunLight({
  color: [255, 255, 255],
  intensity: 2.0,
  timestamp: 0
});

/** Sphere that the land and flights are drawn on. */
const EARTH_MESH = new SphereGeometry({radius: EARTH_RADIUS_METERS, nlat: 90, nlong: 180});

/** Shades the ocean from day to night, without a highlight below the sun. */
const OCEAN_MATERIAL = {
  ambient: 0.35,
  diffuse: 0.6,
  specularColor: [0, 0, 0] as [number, number, number]
};

/** JSX components for the example's custom layers. */
const AnimatedArcGroupLayer = createLayerComponent(DeckAnimatedArcGroupLayer);
const GlobeGlowLayer = createLayerComponent(DeckGlobeGlowLayer);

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

type DailyFlights = {
  date: string;
  flights: Flight[];
};

export default function App({device, data}: {device?: Device; data?: DailyFlights[]}) {
  const [currentTime, setCurrentTime] = useState(INITIAL_TIME);

  const timeRange: [number, number] = [currentTime, currentTime + TIME_WINDOW];

  const formatLabel = useCallback((t: number) => formatTime(getDate(data, t)), [data]);

  if (data) {
    sunLight.timestamp = getDate(data, currentTime);
  }

  return (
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
        getColor={[36, 46, 92]}
        material={OCEAN_MATERIAL}
      />
      <GeoJsonLayer
        id="earth-land"
        data="https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_land.geojson"
        // Styles
        stroked={false}
        filled={true}
        opacity={0.5}
        getFillColor={[58, 84, 170]}
      />
      <GlobeGlowLayer id="globe-glow" />
      {data?.map(({date, flights}) => (
        <AnimatedArcGroupLayer<Flight>
          key={date}
          id={`flights-${date}`}
          data={flights}
          getSourcePosition={d => [d.lon1, d.lat1, d.alt1]}
          getTargetPosition={d => [d.lon2, d.lat2, d.alt2]}
          getSourceTimestamp={d => d.time1}
          getTargetTimestamp={d => d.time2}
          getHeight={0.5}
          getWidth={1}
          timeRange={timeRange}
          getSourceColor={[255, 40, 140]}
          getTargetColor={[70, 222, 214]}
          parameters={{cullMode: 'none'}}
        />
      ))}
      {data && (
        <TimelineWidget
          timeRange={[0, data.length * SEC_PER_DAY]}
          initialTime={INITIAL_TIME}
          step={TIME_WINDOW * 0.2}
          playInterval={16}
          loop
          formatLabel={formatLabel}
          onTimeChange={setCurrentTime}
          className="globe-timeline"
        />
      )}
    </DeckGL>
  );
}

function getDate(data: DailyFlights[], t: number) {
  const index = Math.min(data.length - 1, Math.floor(t / SEC_PER_DAY));
  const date = data[index].date;
  const timestamp = new Date(`${date}T00:00:00Z`).getTime() + (t - index * SEC_PER_DAY) * 1000;
  return new Date(timestamp);
}

/** Formats a date for the timeline, e.g. "11 Feb, 12:00 UTC". */
function formatTime(date: Date): string {
  const day = date.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'});
  return `${day}, ${date.toISOString().slice(11, 16)} UTC`;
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
    const flights: Flight[] = (
      await load(url, CSVLoader, {csv: {shape: 'object-row-table', skipEmptyLines: true}})
    ).data;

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
