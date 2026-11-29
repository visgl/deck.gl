// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import {ParquetLoader} from '@loaders.gl/tables/parquet';
import parquetWorkerUrl from '@loaders.gl/tables/parquet/parquet-worker.js?url';
import {isArrowTable} from '@math.gl/core/arrow';
import type {Device} from '@luma.gl/core';
import {HeatmapLayer} from '@deck.gl/react/aggregation-layers';

import type {MapViewState} from '@deck.gl/core';

const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/ea4a0a0a3fa71ee94ed381ce2691431cca864f88/website/uber-pickups-nyc.parquet';

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -73.75,
  latitude: 40.73,
  zoom: 9,
  pitch: 0,
  bearing: 0
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/dark';

export default function App({
  device,
  data = DATA_URL,
  onDataLoad,
  intensity = 1,
  threshold = 0.03,
  radiusPixels = 30,
  mapStyle = MAP_STYLE
}: {
  device?: Device;
  data?: string;
  /** Called with the number of rows after the Arrow table loads. */
  onDataLoad?: (count: number) => void;
  intensity?: number;
  threshold?: number;
  radiusPixels?: number;
  mapStyle?: string;
}) {
  const [map, setMap] = useState<MapRef | null>(null);

  return (
    <Map
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      maxZoom={16}
      style={MAP_CONTAINER_STYLE}
    >
      <DeckGL map={map} device={device}>
        <HeatmapLayer
          // Sample row: {longitude: -72.0666, latitude: 42.1166, count: 1}
          data={data}
          loaders={[ParquetLoader]}
          loadOptions={{parquet: {workerUrl: parquetWorkerUrl}}}
          onDataLoad={table => {
            if (isArrowTable(table)) {
              onDataLoad?.(table.numRows);
            }
          }}
          id="heatmap-layer"
          pickable={false}
          getPosition={{sql: 'ARRAY[longitude, latitude]'}}
          getWeight={{sql: 'count'}}
          radiusPixels={radiusPixels}
          intensity={intensity}
          threshold={threshold}
        />
      </DeckGL>
    </Map>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
