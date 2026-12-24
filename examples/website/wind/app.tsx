// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createLayerComponent, DeckGL} from '@deck.gl/react';
import {GlobeView} from '@deck.gl/react/core';
import {GeoJsonLayer} from '@deck.gl/react/layers';
import {SimpleMeshLayer} from '@deck.gl/react/mesh-layers';
import {_TimelineWidget as TimelineWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';
import './timeline.css';
import {SphereGeometry} from '@luma.gl/engine';
import type {GlobeViewState} from '@deck.gl/core';
import type {Device} from '@luma.gl/core';

import DeckWindLayer from './wind-layer';

/** Folder with the land and one wind image for every 3 hours. */
const DATA_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/df20ddcb9a6edd926a451fd8ae4f2f0f4db78173/examples/wind/hurricane-melissa'; // eslint-disable-line
/** 26 October 2025. */
const START_TIME = Date.UTC(2025, 9, 26);
/** Hours of weather from one image to the next. */
const HOURS_PER_IMAGE = 3;
/** Hours of weather from the first image to the last. */
const LAST_HOUR = 96;
/** Start 17 hours before the hurricane reaches Jamaica. */
const FIRST_HOUR = 48;

/** Opens on the Caribbean, with the hurricane near the middle. */
const INITIAL_VIEW_STATE: GlobeViewState = {
  longitude: -72,
  latitude: 22,
  zoom: 3,
  minZoom: 1,
  maxZoom: 6
};

/** Sphere just below sea level, which hides the far side of the globe. */
const OCEAN_MESH = new SphereGeometry({radius: 6.3e6, nlat: 72, nlong: 144});

/** Images named by date and hour, e.g. 2025102818.webp. */
const WIND_IMAGES = Array.from({length: LAST_HOUR / HOURS_PER_IMAGE + 1}, (_, index) => {
  const name = getDate(index * HOURS_PER_IMAGE)
    .toISOString()
    .slice(0, 13)
    .replace(/\D/g, '');
  return `${DATA_URL}/${name}.webp`;
});

/** Style of the message for browsers without WebGPU. */
const MESSAGE_STYLE: React.CSSProperties = {
  position: 'absolute',
  bottom: 24,
  left: '50%',
  transform: 'translateX(-50%)',
  boxSizing: 'border-box',
  width: 'min(420px, calc(100% - 24px))',
  margin: 0,
  padding: '12px 16px',
  background: '#161b34',
  color: '#e8ecf6',
  fontSize: 15,
  lineHeight: 1.5
};

/** JSX component for the example's custom layer. */
const WindLayer = createLayerComponent(DeckWindLayer);

/** The date and time after a number of hours of weather. */
function getDate(hours: number): Date {
  return new Date(START_TIME + hours * 3600e3);
}

/** Particles that suit the screen, so that phones draw fewer. */
function getParticleCount(): number {
  return Math.min(300000, Math.round((window.innerWidth * window.innerHeight) / 10));
}

/** Draws the globe, the wind and the timeline. */
export default function App({device}: {device?: Device}) {
  const [particleCount] = useState(getParticleCount);
  const [deviceType, setDeviceType] = useState<string | undefined>(device?.type);
  const [isLoaded, setLoaded] = useState(false);
  const [hours, setHours] = useState(FIRST_HOUR);

  return (
    <>
      <DeckGL
        device={device}
        initialViewState={INITIAL_VIEW_STATE}
        controller={true}
        onDeviceInitialized={({type}) => setDeviceType(type)}
      >
        {/* Subdivide large land polygons so that they follow the globe */}
        <GlobeView resolution={36} />
        <SimpleMeshLayer
          id="ocean"
          data={[0]}
          mesh={OCEAN_MESH}
          coordinateSystem="cartesian"
          getPosition={[0, 0, 0]}
          getColor={[18, 23, 46]}
          material={false}
        />
        <GeoJsonLayer
          id="land"
          data={`${DATA_URL}/land.geojson`}
          stroked={false}
          getFillColor={[28, 40, 90]}
          // The wind blows at the same height, so leave the depth of the ocean
          parameters={{depthWriteEnabled: false}}
        />
        {deviceType === 'webgpu' && (
          <WindLayer
            id="wind"
            images={WIND_IMAGES}
            windRange={64}
            opacity={0.8}
            time={hours / HOURS_PER_IMAGE}
            particleCount={particleCount}
            onImagesLoad={() => setLoaded(true)}
          />
        )}
        {isLoaded && (
          <TimelineWidget
            timeRange={[0, LAST_HOUR]}
            initialTime={FIRST_HOUR}
            // Three hours of weather per second
            step={0.05}
            playInterval={16}
            autoPlay
            loop
            formatLabel={formatDate}
            onTimeChange={setHours}
            className="wind-timeline"
          />
        )}
      </DeckGL>
      {deviceType === 'webgl' && (
        <p style={MESSAGE_STYLE}>
          The wind needs WebGPU, because a compute shader moves the particles. Switch to WebGPU, or
          open this page in a browser that supports it.
        </p>
      )}
    </>
  );
}

/** The day and hour for the timeline, e.g. "28 Oct, 18 UTC". Minutes pass too fast to read. */
function formatDate(hours: number): string {
  const date = getDate(hours);
  const day = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC'
  });
  return `${day}, ${date.toISOString().slice(11, 13)} UTC`;
}

/** Draws the example on a page of its own. */
export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
