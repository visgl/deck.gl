// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {useEffect, useRef, useState} from 'react';

import type {AsyncDuckDB, AsyncDuckDBConnection} from '@duckdb/duckdb-wasm';

/** One position for each ship and day. See the README for the columns and the source. */
const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/a361bb5b8d8a8482fa02a7c50b3bc21a94a4e522/examples/ship-logs/ship-logs.parquet';

/** Width of a grid cell on the map, in pixels at a whole zoom level. */
export const CELL_PIXELS = 3;

/** First and last year of a selection. */
export type YearRange = [first: number, last: number];

/** The part of the map on screen, in degrees. `west` and `east` can pass the 180th meridian. */
export type MapArea = {west: number; south: number; east: number; north: number; zoom: number};

/** Result of a DuckDB query, as an Arrow table. */
export type Table = Awaited<ReturnType<AsyncDuckDBConnection['query']>>;

/** What the map and the chart draw. */
export type ShipLogs = {cells: Table; years: Table; queryTime: number};

/**
 * Loads the file into memory. `eastward` is 1 for a ship that sails due east and -1 for due west.
 * `mercator` is the latitude on the map's scale, so that the grid cells are square on screen.
 */
const LOAD_SQL = `
  CREATE TABLE logs AS
  SELECT year, longitude, latitude, ship,
    sin(radians(heading))::FLOAT AS eastward,
    degrees(asinh(tan(radians(latitude))))::FLOAT AS mercator
  FROM 'ship-logs.parquet'
`;

/** Selects the positions on screen. The remainder keeps an area across the 180th meridian whole. */
function getAreaSQL({west, south, east, north}: MapArea): string {
  const latitudes = `latitude BETWEEN ${south} AND ${north}`;
  return east - west >= 360
    ? latitudes
    : `${latitudes} AND (longitude - (${west}) + 720) % 360 <= ${east - west}`;
}

/** Groups the positions into cells, and computes the color of each circle. */
function getCellsSQL(area: MapArea, years: YearRange | null): string {
  // Whole zoom levels keep the cells in place while the camera moves
  const cellSize = (CELL_PIXELS * 360) / (512 * 2 ** Math.floor(area.zoom));
  const yearFilter = years ? `AND year BETWEEN ${years[0]} AND ${years[1]}` : '';
  return `
    WITH cells AS (
      SELECT
        avg(longitude) AS longitude,
        avg(latitude) AS latitude,
        count(*)::INTEGER AS total,
        coalesce(avg(eastward), 0) AS eastward
      FROM logs
      WHERE ${getAreaSQL(area)} ${yearFilter}
      GROUP BY floor(longitude / ${cellSize}), floor(mercator / ${cellSize})
    ), shades AS (
      SELECT *,
        -- From white to orange for east, and to blue for west
        least(abs(eastward) * 1.2, 1) AS strength,
        -- The window function compares each cell with the busiest 1% on screen
        least(ln(1 + total) / ln(1 + quantile_cont(total, 0.99) OVER ()), 1) AS density
      FROM cells
    )
    SELECT
      [longitude, latitude]::DOUBLE[2] AS position,
      [
        CASE WHEN eastward > 0 THEN 217 + 38 * strength ELSE 217 - 179 * strength END,
        CASE WHEN eastward > 0 THEN 204 - 64 * strength ELSE 204 - 38 * strength END,
        CASE WHEN eastward > 0 THEN 217 - 179 * strength ELSE 217 + 38 * strength END,
        30 + 225 * density
      ]::UTINYINT[4] AS color,
      total,
      eastward
    FROM shades
  `;
}

/** Counts the positions on screen in each year. */
function getYearsSQL(area: MapArea): string {
  return `
    SELECT year::INTEGER AS year, count(*)::INTEGER AS total
    FROM logs WHERE ${getAreaSQL(area)} GROUP BY year
  `;
}

/** Starts DuckDB in a worker. */
async function startDuckDB(): Promise<AsyncDuckDB> {
  const duckdb = await import('@duckdb/duckdb-wasm');
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  // Browsers only start workers from the same origin, so wrap the CDN script in a local one
  const workerUrl = URL.createObjectURL(
    new Blob([`importScripts("${bundle.mainWorker}");`], {type: 'text/javascript'})
  );
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(workerUrl);
  return db;
}

/** Downloads the ship logs. */
async function fetchShipLogs(): Promise<Uint8Array> {
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`The ship logs did not load (${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
}

/** Loads the file into a DuckDB table and opens a connection to query it. */
async function createTable(db: AsyncDuckDB, file: Uint8Array): Promise<AsyncDuckDBConnection> {
  await db.registerFileBuffer('ship-logs.parquet', file);
  const connection = await db.connect();
  await connection.query(LOAD_SQL);
  await db.dropFile('ship-logs.parquet');
  return connection;
}

/** Queries the ship logs whenever the area on screen or the selected years change. */
export function useShipLogs(
  area: MapArea | null,
  years: YearRange | null
): {logs: ShipLogs | null; error: Error | null} {
  const [connection, setConnection] = useState<AsyncDuckDBConnection | null>(null);
  const [logs, setLogs] = useState<ShipLogs | null>(null);
  const [error, setError] = useState<Error | null>(null);
  /** The newest request that has not started. A newer one replaces it. */
  const nextRequest = useRef<(() => Promise<void>) | null>(null);
  const isRunning = useRef(false);

  useEffect(() => {
    let isMounted = true;
    let db: AsyncDuckDB | null = null;
    const starting = startDuckDB().then(result => {
      db = result;
      if (!isMounted) result.terminate();
      return result;
    });
    // Download the file while DuckDB starts
    Promise.all([starting, fetchShipLogs()])
      .then(([database, file]) => (isMounted ? createTable(database, file) : null))
      .then(result => isMounted && setConnection(result))
      .catch(reason => isMounted && setError(reason));
    return () => {
      isMounted = false;
      nextRequest.current = null;
      db?.terminate();
    };
  }, []);

  useEffect(() => {
    if (!connection || !area) return;
    nextRequest.current = async () => {
      const startTime = performance.now();
      const cells = await connection.query(getCellsSQL(area, years));
      const totals = await connection.query(getYearsSQL(area));
      setLogs({cells, years: totals, queryTime: performance.now() - startTime});
      setError(null);
    };
    if (isRunning.current) return;
    isRunning.current = true;
    const run = async () => {
      while (nextRequest.current) {
        const request = nextRequest.current;
        nextRequest.current = null;
        await request().catch(setError);
      }
      isRunning.current = false;
    };
    run();
  }, [connection, area, years]);

  return {logs, error};
}
