// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {DeckGL, Html} from '@deck.gl/react';
import type {Device} from '@luma.gl/core';
import React, {useCallback, useState} from 'react';
import {createRoot} from 'react-dom/client';

import type {MapViewState} from '@deck.gl/core';
import {GlobeView, MapView} from '@deck.gl/react/core';
import {TerrainLayer} from '@deck.gl/react/geo-layers';
import type {TerrainLayerProps} from '@deck.gl/geo-layers';

const INITIAL_VIEW_STATE: MapViewState = {
  latitude: 46.24,
  longitude: -122.18,
  zoom: 11.5,
  bearing: 140,
  pitch: 60,
  maxPitch: 89
};

const TERRAIN_IMAGE = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp';
const SURFACE_IMAGE = 'https://tiles.versatiles.org/tiles/satellite/{z}/{x}/{y}.webp';

// Mapterhorn serves Terrarium-encoded elevation tiles.
const ELEVATION_DECODER: TerrainLayerProps['elevationDecoder'] = {
  rScaler: 256,
  gScaler: 1,
  bScaler: 1 / 256,
  offset: -32768
};

export default function App({
  device,
  texture = SURFACE_IMAGE,
  wireframe = false,
  globeView = false,
  zoomOffset = 0,
  minZoom = 0,
  maxZoom = 12,
  visibleMinZoom = 0,
  visibleMaxZoom = 16,
  initialViewState = INITIAL_VIEW_STATE,
  onZoomChange
}: {
  device?: Device;
  texture?: string;
  wireframe?: boolean;
  globeView?: boolean;
  zoomOffset?: number;
  minZoom?: number;
  maxZoom?: number;
  visibleMinZoom?: number;
  visibleMaxZoom?: number;
  initialViewState?: MapViewState;
  onZoomChange?: (zoom: number) => void;
}) {
  const [viewState, setViewState] = useState(initialViewState);
  const onViewStateChange = useCallback(
    ({viewState: vs}) => {
      setViewState(vs);
      onZoomChange?.(vs.zoom);
    },
    [onZoomChange]
  );

  return (
    <DeckGL
      device={device}
      viewState={viewState}
      onViewStateChange={onViewStateChange}
      controller={true}
      parameters={{cullMode: 'back'}}
      getTooltip={info => {
        if (info.picked && info.coordinate && info.coordinate.length === 3) {
          const elevation = info.coordinate[2];
          return `Elevation: ${elevation.toFixed(0)} m`;
        }
        return null;
      }}
    >
      {globeView ? <GlobeView /> : <MapView />}
      <TerrainLayer
        id="terrain"
        minZoom={minZoom}
        // Use the global coverage level; higher-resolution coverage varies by region.
        maxZoom={Math.min(maxZoom, 12)}
        visibleMinZoom={visibleMinZoom}
        visibleMaxZoom={visibleMaxZoom}
        tileSize={512}
        refinementStrategy="best-available"
        elevationDecoder={ELEVATION_DECODER}
        elevationData={TERRAIN_IMAGE}
        texture={texture}
        wireframe={wireframe}
        zoomOffset={zoomOffset}
        color={[255, 255, 255]}
        pickable="3d"
      />
      <Html>
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            right: 0,
            background: 'white',
            padding: '2px 6px',
            // <Html> lets input through to the canvas; the links take clicks
            pointerEvents: 'auto'
          }}
        >
          <a href="https://mapterhorn.com/attribution" target="_blank" rel="noreferrer">
            © Mapterhorn
          </a>
          {' | '}
          <a href="https://versatiles.org/sources/" target="_blank" rel="noreferrer">
            VersaTiles sources
          </a>
        </div>
      </Html>
    </DeckGL>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
