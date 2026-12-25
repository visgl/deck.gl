// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {MapView} from '@deck.gl/core';
import {GeoJsonLayer, ScatterplotLayer} from '@deck.gl/layers';
import {_LegendWidget as LegendWidget} from '@deck.gl/widgets';
import '@deck.gl/widgets/stylesheet.css';
import {load} from '@loaders.gl/core';
import {ParquetLoader} from '@loaders.gl/tables/parquet';
import parquetWorkerUrl from '@loaders.gl/tables/parquet/parquet-worker.js?url';
import {isArrowTable} from '@math.gl/core/arrow';
import {POWER} from '@math.gl/sql/math-functions';
import SQLPanel, {DEFAULT_SQL} from './sql-panel';
import {useLastGoodSQL} from './use-last-good-sql';

import type {MapViewState, PickingInfo} from '@deck.gl/core';
import type {Device, DeviceProps} from '@luma.gl/core';

/** Earthquakes of magnitude 4.5 and above, 1979-2019: longitude, latitude, depth_km and magnitude. */
const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/df20ddcb9a6edd926a451fd8ae4f2f0f4db78173/examples/sql-earthquakes/earthquakes.parquet'; // eslint-disable-line

/** Natural Earth land polygons. */
const LAND_URL = 'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_110m_land.geojson'; // eslint-disable-line

/** Opens on the Pacific, so that the Ring of Fire is in one piece. */
const INITIAL_VIEW_STATE: MapViewState = {longitude: 165, latitude: 8, zoom: 1.6, maxZoom: 5};

/** Repeats the world, so that the map can pan across the 180th meridian. */
const VIEW = new MapView({repeat: true});

/** `POWER` is not built into SQL accessors, so the layer registers it. */
const SQL_FUNCTIONS = [POWER];

/** Lists the columns of the row under the pointer. `object` is an Arrow row of the query's result. */
function getTooltip({object}: PickingInfo) {
  const columns: [string, unknown][] | undefined = object && Object.entries(object.toJSON());
  return columns && columns.map(([name, value]) => `${name} ${value}`).join('\n');
}

/** A world map of earthquakes, filtered, sized and colored by SQL that the reader can edit. */
export default function App({device, deviceProps}: {device?: Device; deviceProps?: DeviceProps}) {
  const {text, sql, errors, editSQL, onError} = useLastGoodSQL(DEFAULT_SQL);
  const [count, setCount] = useState<number>();
  const [legendElement, setLegendElement] = useState<HTMLDivElement | null>(null);

  // Load the table once. With a URL as the layer's `data`, every new query would load it again.
  const earthquakes = useMemo(
    () => load(DATA_URL, ParquetLoader, {parquet: {workerUrl: parquetWorkerUrl}}),
    []
  );

  // A prop, because JSX layers reach deck.gl one task later: see `useLastGoodSQL`
  const layers = [
    new GeoJsonLayer({id: 'land', data: LAND_URL, stroked: false, getFillColor: [40, 58, 120]}),
    new ScatterplotLayer({
      id: 'earthquakes',
      data: earthquakes,
      query: sql.query,
      getPosition: {sql: 'FLOAT64x2(longitude, latitude)'},
      getRadius: {sql: sql.getRadius},
      getFillColor: {sql: sql.getFillColor},
      sqlFunctions: SQL_FUNCTIONS,
      radiusUnits: 'pixels',
      radiusScale: 0.05,
      radiusMinPixels: 1,
      opacity: 0.5,
      pickable: true,
      onDataLoad: table => isArrowTable(table) && setCount(table.numRows),
      onError
    })
  ];

  // The legend finds the color scale in the layer. Its title is the scale's input, such as `depth_km`.
  const label = sql.getFillColor.match(/\((.+?),/)?.[1];
  const widgets = legendElement ? [new LegendWidget({label, _container: legendElement})] : [];

  return (
    <div className="sql-earthquakes">
      <DeckGL
        device={device}
        deviceProps={deviceProps}
        initialViewState={INITIAL_VIEW_STATE}
        controller={{dragRotate: false, touchRotate: false}}
        getTooltip={getTooltip}
        views={VIEW}
        widgets={widgets}
        layers={layers}
      />
      <SQLPanel
        text={text}
        errors={errors}
        count={count}
        legendRef={setLegendElement}
        onChange={editSQL}
      />
    </div>
  );
}

/** Mounts the standalone example. */
export function renderToDOM(container: HTMLDivElement, device?: Device, deviceProps?: DeviceProps) {
  createRoot(container).render(<App device={device} deviceProps={deviceProps} />);
}
