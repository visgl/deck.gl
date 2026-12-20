// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {MapViewState} from '@deck.gl/core';
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map} from 'react-map-gl/maplibre';
import {createLayerComponent} from '@deck.gl/react';
import {DeckGL} from '@deck.gl/react/maplibre';

import DeckH3GridLayer from './h3-grid-layer';
import {getMinZoom} from './h3-utils';

/** JSX component for the example's custom layer. */
const H3GridLayer = createLayerComponent(DeckH3GridLayer);

const CONTROL_PANEL_STYLE: React.CSSProperties = {
  position: 'fixed',
  // The deck.gl overlay canvas inside the map has z-index 1.
  zIndex: 1,
  top: 20,
  left: 20,
  padding: 20,
  fontSize: 13,
  background: '#fff'
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';
// hexagon per tile at minZoom
const MAX_HEX_COUNT = 1000;

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: 0,
  latitude: 0,
  zoom: 2
};

export default function App() {
  const [map, setMap] = useState(null);
  const [resolution, setResolution] = useState(1);
  // The map zooms in to a new minimum zoom by itself, so the camera needs no other update.
  const [minZoom, setMinZoom] = useState(0);

  const onResolutionChange = (evt: React.FormEvent<HTMLInputElement>) => {
    const newResolution = Number(evt.currentTarget.value);
    setResolution(newResolution);
    setMinZoom(getMinZoom(newResolution, MAX_HEX_COUNT));
  };

  return (
    <>
      <Map
        ref={setMap}
        mapStyle={MAP_STYLE}
        initialViewState={INITIAL_VIEW_STATE}
        minZoom={minZoom}
      >
        <DeckGL map={map} getTooltip={info => info.object}>
          <H3GridLayer
            resolution={resolution}
            maxHexCount={MAX_HEX_COUNT}
            filled={true}
            extruded={false}
            stroked={true}
            lineWidthUnits="pixels"
            getLineWidth={2}
            getFillColor={[0, 0, 0, 1]}
            pickable={true}
            autoHighlight={true}
          />
        </DeckGL>
      </Map>
      <div style={CONTROL_PANEL_STYLE}>
        <div>Resolution: {resolution}</div>
        <input
          type="range"
          min="0"
          max="15"
          step="1"
          value={resolution}
          onInput={onResolutionChange}
        />
      </div>
    </>
  );
}

/* global document */
createRoot(document.getElementById('app')).render(<App />);
