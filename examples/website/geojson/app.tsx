// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import type {Device} from '@luma.gl/core';
import {GeoJsonLayer, PolygonLayer} from '@deck.gl/react/layers';
import {_TimelineWidget as TimelineWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';
import './timeline.css';
import {LightingEffect, AmbientLight, _SunLight as SunLight} from '@deck.gl/core';
import {scaleThreshold} from 'd3-scale';

import type {Color, Position, PickingInfo, MapViewState} from '@deck.gl/core';
import type {Feature, Geometry} from 'geojson';

// Source data GeoJSON
const DATA_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/geojson/vancouver-blocks.json'; // eslint-disable-line

export const COLOR_SCALE = scaleThreshold<number, Color>()
  .domain([-0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2])
  .range([
    [65, 182, 196],
    [127, 205, 187],
    [199, 233, 180],
    [237, 248, 177],
    // zero
    [255, 255, 204],
    [255, 237, 160],
    [254, 217, 118],
    [254, 178, 76],
    [253, 141, 60],
    [252, 78, 42],
    [227, 26, 28],
    [189, 0, 38],
    [128, 0, 38]
  ]);

const INITIAL_VIEW_STATE: MapViewState = {
  latitude: 49.254,
  longitude: -123.13,
  zoom: 11,
  pitch: 45,
  bearing: 0
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';

const ambientLight = new AmbientLight({
  color: [255, 255, 255],
  intensity: 1.6
});

/** 9:00 AM, when the morning sun casts long shadows over the bay. */
const INITIAL_TIME = 9 * 60;

/**
 * The slider's range, in minutes since midnight in Vancouver. `SunLight` does not dim at night, so
 * the range keeps the sun at least 10 degrees above the horizon: on 1 August it rises at 5:42 AM
 * and sets at 8:53 PM.
 */
const TIME_RANGE: [number, number] = [7 * 60, 19.5 * 60];

/** Returns the UTC timestamp of a time on 1 August 2019, when Vancouver is 7 hours behind UTC. */
function getTimestamp(minutes: number): number {
  return Date.UTC(2019, 7, 1, 7) + minutes * 60 * 1000;
}

/** Formats a time of day as a clock in Vancouver shows it, in any viewer's time zone. */
function formatTime(minutes: number): string {
  return new Date(getTimestamp(minutes)).toLocaleTimeString('en-US', {
    timeZone: 'America/Vancouver',
    hour: 'numeric',
    minute: '2-digit'
  });
}

const landCover: Position[][] = [
  [
    [-122.7, 49.1],
    [-122.7, 49.4],
    [-123.6, 49.4],
    [-123.6, 49.1]
  ]
];

type BlockProperties = {
  valuePerParcel: number;
  valuePerSqm: number;
  growth: number;
};

function getTooltip({object}: PickingInfo<Feature<Geometry, BlockProperties>>) {
  return (
    object && {
      html: `\
  <div><b>Average Property Value</b></div>
  <div>${object.properties.valuePerParcel} / parcel</div>
  <div>${object.properties.valuePerSqm} / m<sup>2</sup></div>
  <div><b>Growth</b></div>
  <div>${Math.round(object.properties.growth * 100)}%</div>
  `
    }
  );
}

export default function App({
  device,
  data = DATA_URL,
  mapStyle = MAP_STYLE
}: {
  device?: Device;
  data?: string | Feature<Geometry, BlockProperties>[];
  mapStyle?: string;
}) {
  const [time, setTime] = useState(INITIAL_TIME);

  // Deck matches effects by id, so a new instance only updates the lights of the first one.
  const effects = useMemo(() => {
    const sunLight = new SunLight({
      timestamp: getTimestamp(time),
      color: [255, 255, 255],
      intensity: 1.2,
      castShadows: true
    });
    const lightingEffect = new LightingEffect({ambientLight, sunLight});
    lightingEffect.shadowColor = [0, 0.03, 0.12, 0.45];
    return [lightingEffect];
  }, [time]);

  return (
    <Map reuseMaps mapStyle={mapStyle} initialViewState={INITIAL_VIEW_STATE} maxZoom={16}>
      <DeckGL
        device={device}
        // The effect's shadowColor is a field, not a prop, so the instance goes in the prop.
        effects={effects}
        getTooltip={getTooltip}
      >
        {/* only needed when using shadows - a plane for shadows to drop on */}
        <PolygonLayer<Position[]>
          id="ground"
          data={landCover}
          stroked={false}
          getPolygon={f => f}
          getFillColor={[0, 0, 0, 0]}
          shadowEnabled={false}
        />
        <GeoJsonLayer<BlockProperties>
          id="geojson"
          data={data}
          opacity={0.8}
          stroked={false}
          filled={true}
          extruded={true}
          getElevation={f => Math.sqrt(f.properties.valuePerSqm) * 10}
          getFillColor={f => COLOR_SCALE(f.properties.growth)}
          pickable={true}
        />
        <TimelineWidget
          timeRange={TIME_RANGE}
          initialTime={INITIAL_TIME}
          // One hour of daylight per second
          step={1}
          playInterval={16}
          loop
          formatLabel={formatTime}
          onTimeChange={setTime}
          className="sun-timeline"
        />
      </DeckGL>
    </Map>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
