// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState, useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {AmbientLight, PointLight, LightingEffect} from '@deck.gl/core';
import {DeckGL} from '@deck.gl/react/maplibre';
import type {Device} from '@luma.gl/core';
import {PolygonLayer} from '@deck.gl/react/layers';
import {TripsLayer} from '@deck.gl/react/geo-layers';
import {animate} from 'popmotion';

import type {Position, Color, Material, MapViewState} from '@deck.gl/core';

// Source data CSV
const DATA_URL = {
  BUILDINGS:
    'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/trips/buildings.json', // eslint-disable-line
  TRIPS: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/trips/trips-v7.json' // eslint-disable-line
};

const ambientLight = new AmbientLight({
  color: [255, 255, 255],
  intensity: 1.0
});

const pointLight = new PointLight({
  color: [255, 255, 255],
  intensity: 2.0,
  position: [-74.05, 40.7, 8000]
});

const lightingEffect = new LightingEffect({ambientLight, pointLight});

type Theme = {
  buildingColor: Color;
  trailColor0: Color;
  trailColor1: Color;
  material: Material;
  effects: [LightingEffect];
};

const DEFAULT_THEME: Theme = {
  buildingColor: [74, 80, 87],
  trailColor0: [253, 128, 93],
  trailColor1: [23, 184, 190],
  material: {
    ambient: 0.1,
    diffuse: 0.6,
    shininess: 32,
    specularColor: [60, 64, 70]
  },
  effects: [lightingEffect]
};

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -74,
  latitude: 40.72,
  zoom: 13,
  pitch: 45,
  bearing: 0
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/dark';

const landCover: Position[][] = [
  [
    [-74.0, 40.7],
    [-74.02, 40.7],
    [-74.02, 40.72],
    [-74.0, 40.72]
  ]
];

type Building = {
  polygon: Position[];
  height: number;
};

type Trip = {
  vendor: number;
  path: Position[];
  timestamps: number[];
};

export default function App({
  device,
  buildings = DATA_URL.BUILDINGS,
  trips = DATA_URL.TRIPS,
  trailLength = 180,
  initialViewState = INITIAL_VIEW_STATE,
  mapStyle = MAP_STYLE,
  theme = DEFAULT_THEME,
  loopLength = 1800, // unit corresponds to the timestamp in source data
  animationSpeed = 1
}: {
  device?: Device;
  buildings?: string | Building[];
  trips?: string | Trip[];
  trailLength?: number;
  loopLength?: number;
  animationSpeed?: number;
  initialViewState?: MapViewState;
  mapStyle?: string;
  theme?: Theme;
}) {
  const [map, setMap] = useState<MapRef | null>(null);
  const [time, setTime] = useState(0);

  useEffect(() => {
    const animation = animate({
      from: 0,
      to: loopLength,
      duration: (loopLength * 60) / animationSpeed,
      repeat: Infinity,
      onUpdate: setTime
    });
    return () => animation.stop();
  }, [loopLength, animationSpeed]);

  return (
    <Map
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={initialViewState}
      style={MAP_CONTAINER_STYLE}
    >
      <DeckGL map={map} device={device} effects={theme.effects}>
        {/* This is only needed when using shadow effects */}
        <PolygonLayer<Position[]>
          id="ground"
          data={landCover}
          getPolygon={f => f}
          stroked={false}
          getFillColor={[0, 0, 0, 0]}
        />
        <TripsLayer<Trip>
          id="trips"
          data={trips}
          getPath={d => d.path}
          getTimestamps={d => d.timestamps}
          getColor={d => (d.vendor === 0 ? theme.trailColor0 : theme.trailColor1)}
          opacity={0.3}
          widthMinPixels={2}
          rounded={true}
          trailLength={trailLength}
          currentTime={time}
          shadowEnabled={false}
        />
        <PolygonLayer<Building>
          id="buildings"
          data={buildings}
          extruded={true}
          wireframe={false}
          opacity={0.5}
          getPolygon={f => f.polygon}
          getElevation={f => f.height}
          getFillColor={theme.buildingColor}
          material={theme.material}
        />
      </DeckGL>
    </Map>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
