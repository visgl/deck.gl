// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import {ParquetLoader} from '@loaders.gl/tables/parquet';
import parquetWorkerUrl from '@loaders.gl/tables/parquet/parquet-worker.js?url';
import type {Device} from '@luma.gl/core';
import {ContourLayer} from '@deck.gl/react/aggregation-layers';

import type {ContourLayerProps} from '@deck.gl/aggregation-layers';
import type {PickingInfo, MapViewState} from '@deck.gl/core';

const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/ea4a0a0a3fa71ee94ed381ce2691431cca864f88/website/covid-by-county.parquet';

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -100,
  latitude: 40,
  zoom: 3,
  pitch: 0,
  bearing: 0
};

export const BANDS: ContourLayerProps['contours'] = [
  {threshold: [0.1, 1], color: [255, 255, 178]},
  {threshold: [1, 10], color: [254, 204, 92]},
  {threshold: [10, 100], color: [253, 141, 60]},
  {threshold: [100, 500], color: [240, 59, 32]},
  {threshold: [500, 2000], color: [189, 0, 38]},
  {threshold: [2000, 10000], color: [159, 0, 80]}
];

export const LINES: ContourLayerProps['contours'] = [
  {threshold: 1, color: [255, 255, 178], strokeWidth: 2},
  {threshold: 10, color: [254, 204, 92], strokeWidth: 2},
  {threshold: 100, color: [253, 141, 60], strokeWidth: 2},
  {threshold: 500, color: [240, 59, 32], strokeWidth: 2},
  {threshold: 2000, color: [189, 0, 38], strokeWidth: 2},
  {threshold: 10000, color: [159, 0, 80], strokeWidth: 2}
];

const MS_PER_WEEK = 1000 * 60 * 60 * 24 * 7;

export default function App({
  device,
  data = DATA_URL,
  week = 35,
  contours = BANDS,
  cellSize = 60000,
  mapStyle = 'https://tiles.openfreemap.org/styles/dark'
}: {
  device?: Device;
  data?: string;
  week?: number;
  contours?: ContourLayerProps['contours'];
  cellSize?: number;
  mapStyle?: string;
}) {
  const [map, setMap] = useState<MapRef | null>(null);
  const getTooltip = (info: PickingInfo) => {
    if (!info.object) {
      return null;
    }
    const date = new Date(Date.UTC(2020, 0, 20) + week * MS_PER_WEEK);
    const {threshold} = info.object.contour;
    let str;
    if (threshold[1] === 1) {
      str = '<1 new case';
    } else if (threshold[0] === 2000) {
      str = '>2,000 new cases';
    } else {
      str = `${threshold[0]}-${threshold[1]} new cases`;
    }

    return `\
      Week of ${date.toJSON().slice(0, 10)}
      ${str} per 100K residents`;
  };

  return (
    <Map
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      maxZoom={10}
      style={MAP_CONTAINER_STYLE}
    >
      <DeckGL map={map} device={device} getTooltip={getTooltip} style={{mixBlendMode: 'lighten'}}>
        <ContourLayer
          // Sample row: {longitude: -75.5024, latitude: 39.084, population: 180786, casesByWeek: [0, 0, ...]}
          data={data}
          loaders={[ParquetLoader]}
          loadOptions={{parquet: {workerUrl: parquetWorkerUrl}}}
          id="contour-layer"
          getPosition={{sql: 'ARRAY[longitude, latitude]'}}
          getWeight={{
            sql: `CAST(COALESCE(casesByWeek[${week + 1}], 0) AS DOUBLE PRECISION) *
          CAST(100000 AS DOUBLE PRECISION) / CAST(population AS DOUBLE PRECISION)`
          }}
          pickable={true}
          aggregation="MAX"
          contours={contours}
          cellSize={cellSize}
        />
      </DeckGL>
    </Map>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
