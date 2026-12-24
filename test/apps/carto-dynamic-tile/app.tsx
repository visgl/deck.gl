// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global document */
/* eslint-disable no-console */
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  H3TileLayer,
  HeatmapTileLayer,
  RasterTileLayer,
  QuadbinTileLayer,
  VectorTileLayer
} from '@deck.gl/carto';

import {query} from '@carto/api-client';
import datasets from './datasets';
import {Layer} from '@deck.gl/core';

const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/positron-nolabels-gl-style/style.json';
/** The map's starting camera. */
const INITIAL_VIEW_STATE = {longitude: -87.65, latitude: 41.82, zoom: 10};

/** Fills the window. The map is the app's root element, so it needs its own size. */
const MAP_SIZE = {width: '100vw', height: '100vh'};

const apiBaseUrl = 'https://gcp-us-east1.api.carto.com';
const connectionName = 'bigquery';

const accessToken = 'XXX';

const globalOptions = {accessToken, apiBaseUrl, connectionName}; // apiBaseUrl not required

/** Renders the CARTO dataset picked in the select, over a base map. */
function Root() {
  /** The map, once it has mounted, for `DeckGL` to attach to. */
  const [map, setMap] = useState<MapRef | null>(null);
  const [dataset, setDataset] = useState(Object.keys(datasets)[0]);
  const datasource = datasets[dataset];
  let layers: Layer[] = [];

  if (dataset.includes('boundary')) {
    layers = [useBoundaryLayer(datasource)];
  } else if (dataset.includes('heatmap')) {
    layers = [useHeatmapLayer(datasource)];
  } else if (dataset.includes('h3')) {
    layers = [useH3Layer(datasource)];
  } else if (dataset.includes('raster')) {
    layers = [useRasterLayer(datasource)];
  } else if (dataset.includes('quadbin')) {
    layers = [useQuadbinLayer(datasource)];
  } else if (dataset.includes('vector')) {
    layers = [useVectorLayer(datasource)];
  } else {
    console.error('Unknown type of dataset', dataset);
  }

  return (
    <>
      <Map ref={setMap} mapStyle={MAP_STYLE} initialViewState={INITIAL_VIEW_STATE} style={MAP_SIZE}>
        <DeckGL
          map={map}
          getTooltip={({object}) => {
            const properties = object?.properties;
            if (!properties) return null;
            return Object.entries(properties)
              .map(([k, v]) => `${k}: ${v}\n`)
              .join('');
          }}
        >
          {layers.map(layer => (
            <deckLayer key={layer.id} layer={layer} />
          ))}
        </DeckGL>
      </Map>
      <ObjectSelect
        title="dataset"
        obj={Object.keys(datasets)}
        value={dataset}
        onSelect={setDataset}
      />
    </>
  );
}

function useBoundaryLayer(datasource) {
  const {getFillColor, source, tilesetTableName, columns, propertiesSqlQuery, propertiesTableName} =
    datasource;
  const tilejson = source({
    ...globalOptions,
    tilesetTableName,
    columns,
    propertiesTableName,
    propertiesSqlQuery
  });

  return new VectorTileLayer({
    id: 'carto',
    data: tilejson,
    pickable: true,
    pointRadiusMinPixels: 5,
    getFillColor
  });
}

function useHeatmapLayer(datasource) {
  const {getWeight, source, aggregationExp, columns, spatialDataColumn, sqlQuery, tableName} =
    datasource;
  const tilejson = source({
    ...globalOptions,
    aggregationExp,
    columns,
    spatialDataColumn,
    sqlQuery,
    tableName
  });

  return new HeatmapTileLayer({
    id: 'carto-heatmap',
    data: tilejson,
    getWeight,
    radiusPixels: 30,
    intensity: 2,
    colorRange: [
      [255, 255, 178],
      [254, 217, 118],
      [254, 178, 76],
      [253, 141, 60],
      [240, 59, 32],
      [189, 0, 38]
    ]
  });
}

function useH3Layer(datasource) {
  const {getFillColor, source, aggregationExp, columns, spatialDataColumn, sqlQuery, tableName} =
    datasource;
  const tilejson = source({
    ...globalOptions,
    aggregationExp,
    columns,
    spatialDataColumn,
    sqlQuery,
    tableName
  });

  return new H3TileLayer({
    id: 'carto',
    data: tilejson,
    pickable: true,
    stroked: false,
    getFillColor
  });
}

function useRasterLayer(datasource) {
  const {getFillColor, source, tableName} = datasource;
  const tilejson = source({...globalOptions, tableName});

  return new RasterTileLayer({
    id: 'carto',
    data: tilejson, // TODO how to correctly specify data type?
    pickable: true,
    getFillColor
  });
}

function useQuadbinLayer(datasource) {
  const {getFillColor, source, aggregationExp, columns, spatialDataColumn, sqlQuery, tableName} =
    datasource;
  const tilejson = source({
    ...globalOptions,
    aggregationExp,
    columns,
    spatialDataColumn,
    sqlQuery,
    tableName
  });

  return new QuadbinTileLayer({
    id: 'carto',
    data: tilejson,
    pickable: true,
    stroked: false,
    getFillColor
  });
}

function useVectorLayer(datasource) {
  const {getFillColor, source, columns, spatialDataColumn, sqlQuery, tableName} = datasource;
  const tilejson = source({...globalOptions, columns, spatialDataColumn, sqlQuery, tableName});

  return new VectorTileLayer({
    id: 'carto',
    data: tilejson,
    pickable: true,
    pointRadiusMinPixels: 5,
    getFillColor
  });
}

async function fetchLayerData() {
  const data = await query({
    ...globalOptions,
    sqlQuery: 'select * from carto-demo-data.demo_tables.chicago_crime_sample'
  });
  console.log(data.rows[0]);
}
fetchLayerData();

function ObjectSelect({title, obj, value, onSelect}) {
  const keys = Object.values(obj).sort() as string[];
  return (
    <>
      <select
        onChange={e => onSelect(e.target.value)}
        // `zIndex: 2` keeps the select above the deck.gl canvas in the map
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          zIndex: 2,
          padding: 4,
          margin: 2,
          width: 250
        }}
        value={value}
      >
        <option hidden>{title}</option>
        {keys.map(f => (
          <option key={f} value={f}>
            {`${title}: ${f}`}
          </option>
        ))}
      </select>
      <br></br>
    </>
  );
}

const container = document.body.appendChild(document.createElement('div'));
createRoot(container).render(<Root />);
