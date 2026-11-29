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
import {ScreenGridLayer} from '@deck.gl/react/aggregation-layers';

import type {Color, MapViewState} from '@deck.gl/core';
import type {Device} from '@luma.gl/core';

const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/ea4a0a0a3fa71ee94ed381ce2691431cca864f88/website/uber-pickups-nyc.parquet';

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -73.75,
  latitude: 40.73,
  zoom: 9.6,
  pitch: 0,
  bearing: 0
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/dark';

const colorRange: Color[] = [
  [255, 255, 178, 25],
  [254, 217, 118, 85],
  [254, 178, 76, 127],
  [253, 141, 60, 170],
  [240, 59, 32, 212],
  [189, 0, 38, 255]
];

export default function App({
  data = DATA_URL,
  onDataLoad,
  cellSize = 20,
  gpuAggregation = true,
  aggregation = 'SUM',
  mapStyle = MAP_STYLE,
  device
}: {
  data?: string;
  /** Called with the number of rows after the Arrow table loads. */
  onDataLoad?: (count: number) => void;
  cellSize?: number;
  gpuAggregation?: boolean;
  aggregation?: 'SUM' | 'MEAN' | 'MIN' | 'MAX';
  mapStyle?: string;
  device?: Device;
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
        <ScreenGridLayer
          id="grid"
          // Sample row: {longitude: -72.0666, latitude: 42.1166, count: 1}
          data={data}
          loaders={[ParquetLoader]}
          loadOptions={{parquet: {workerUrl: parquetWorkerUrl}}}
          onDataLoad={table => {
            if (isArrowTable(table)) {
              onDataLoad?.(table.numRows);
            }
          }}
          opacity={0.8}
          getPosition={{sql: 'ARRAY[longitude, latitude]'}}
          getWeight={{sql: 'count'}}
          cellSizePixels={cellSize}
          colorRange={colorRange}
          gpuAggregation={gpuAggregation}
          aggregation={aggregation}
        />
      </DeckGL>
    </Map>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
