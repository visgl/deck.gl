// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, WebMercatorViewport} from '@deck.gl/core';
import {DataFilterExtension} from '@deck.gl/extensions';
import {GeoJsonLayer, ScatterplotLayer} from '@deck.gl/layers';
import * as duckdb from '@duckdb/duckdb-wasm';

// To draw your own data, change these three constants.

/** A CSV, JSON or Parquet file. Use a URL, or put the file in a `public` folder next to this one. */
const DATA_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.csv';
/** Any name with the extension of the file. The extension tells DuckDB how to read it. */
const FILE_NAME = 'data.csv';

/** Returns one row per point. Keep the column names and types, and change the expressions. */
const POINTS_SQL = `
  SELECT
    [longitude, latitude]::DOUBLE[2] AS position,
    pow(1.6, mag)::FLOAT AS radius, -- pixels
    [255, greatest(0, 200 - depth), 60, 180]::UTINYINT[4] AS color,
    mag::FLOAT AS filter_value, -- the slider hides points below its value
    place AS label
  FROM '${FILE_NAME}'
  WHERE longitude IS NOT NULL AND latitude IS NOT NULL AND mag IS NOT NULL AND depth IS NOT NULL
`;

// source: Natural Earth http://www.naturalearthdata.com/ via geojson.xyz
const LAND_URL = 'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_land.geojson'; //eslint-disable-line

const slider = document.getElementById('filter') as HTMLInputElement;
const status = document.getElementById('status')!;

/** Starts DuckDB in a worker and opens a connection. */
async function connectToDuckDB() {
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  // Browsers only start workers from the same origin, so wrap the CDN script in a local one
  const workerUrl = URL.createObjectURL(
    new Blob([`importScripts("${bundle.mainWorker}");`], {type: 'text/javascript'})
  );
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(workerUrl);
  return {db, connection: await db.connect()};
}

/** Loads the file, runs the query, and draws the result. */
async function main() {
  const [{db, connection}, response] = await Promise.all([connectToDuckDB(), fetch(DATA_URL)]);
  if (!response.ok) {
    throw new Error(`${DATA_URL} returned ${response.status}`);
  }
  await db.registerFileBuffer(FILE_NAME, new Uint8Array(await response.arrayBuffer()));
  await connection.query(`CREATE TABLE points AS ${POINTS_SQL}`);

  const table = await connection.query('SELECT * FROM points');
  if (table.numRows === 0) {
    throw new Error('The query returned no rows');
  }
  const extent = (
    await connection.query(`
      SELECT
        min(position[1]) AS west, min(position[2]) AS south,
        max(position[1]) AS east, max(position[2]) AS north,
        min(filter_value) AS low, max(filter_value) AS high
      FROM points
    `)
  )
    .get(0)!
    .toJSON();

  // deck.gl reads the columns as typed arrays, without an accessor call for each row.
  // Keep this object: a new one uploads everything again.
  const data = {
    length: table.numRows,
    attributes: {
      getPosition: {value: table.getChild('position')!.getChildAt(0)!.toArray(), size: 2},
      getRadius: {value: table.getChild('radius')!.toArray(), size: 1},
      getFillColor: {
        value: table.getChild('color')!.getChildAt(0)!.toArray(),
        size: 4,
        normalized: true
      },
      getFilterValue: {value: table.getChild('filter_value')!.toArray(), size: 1}
    }
  };
  const extensions = [new DataFilterExtension({filterSize: 1})];

  /** Creates the layers, with points hidden below a minimum filter value. */
  const getLayers = (minimum: number) => [
    new GeoJsonLayer({
      id: 'land',
      data: LAND_URL,
      stroked: false,
      getFillColor: [44, 56, 112]
    }),
    new ScatterplotLayer({
      id: 'points',
      data,
      radiusUnits: 'pixels',
      pickable: true,
      extensions,
      // Only this changes when the slider moves. The columns stay on the GPU
      filterRange: [minimum, extent.high]
    })
  ];

  const {longitude, latitude, zoom} = new WebMercatorViewport({
    width: window.innerWidth,
    height: window.innerHeight
  }).fitBounds(
    [
      [extent.west, extent.south],
      [extent.east, extent.north]
    ],
    {padding: 40, maxZoom: 14}
  );

  const deck = new Deck({
    initialViewState: {longitude, latitude, zoom},
    controller: true,
    layers: getLayers(extent.low),
    // Binary data has no row objects, so read the row from the table
    getTooltip: ({index, layer}) =>
      layer?.id === 'points' && index >= 0 ? String(table.get(index)!.label) : null
  });

  /** Applies the value of the slider. */
  const update = () => {
    const minimum = Number(slider.value);
    status.textContent = `${table.numRows.toLocaleString()} points, showing ${minimum.toFixed(1)} and up`;
    deck.setProps({layers: getLayers(minimum)});
  };
  slider.min = String(extent.low);
  slider.max = String(extent.high);
  slider.step = 'any';
  slider.value = slider.min;
  slider.disabled = false;
  slider.addEventListener('input', update);
  update();
}

main().catch(error => {
  status.textContent = `Could not draw the data: ${error.message}`;
  throw error;
});
