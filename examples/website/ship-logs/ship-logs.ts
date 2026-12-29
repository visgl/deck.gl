// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {useEffect, useRef, useState} from 'react';

import type {AsyncDuckDB, AsyncDuckDBConnection} from '@duckdb/duckdb-wasm';

/** One position for each ship and day. See the README for the columns and the source. */
const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/97350d5c0584522e466be4dfdbe9f815567396fb/examples/ship-logs/ship-logs.parquet';

/** Width of a grid cell on the map, in pixels at a whole zoom level. */
export const CELL_PIXELS = 3;

/** Size of a selected place, as a radius in degrees of longitude. Ships often sail 2 degrees a day. */
export const PLACE_RADIUS = 2.5;

/** First and last year of a selection. */
export type YearRange = [first: number, last: number];

/** A place on the map, in degrees. */
export type Place = {longitude: number; latitude: number};

/** The part of the map on screen, in degrees. `west` and `east` can pass the 180th meridian. */
export type MapArea = {west: number; south: number; east: number; north: number; zoom: number};

/**
 * What the queries select: every ship without a place, the voyages that passed one place, or the
 * voyages that passed the first place and later the second.
 */
export type Selection = {area: MapArea; places: Place[]; years: YearRange | null};

/** Result of a DuckDB query, as an Arrow table. */
export type Table = Awaited<ReturnType<AsyncDuckDBConnection['query']>>;

/** What the map and the chart draw, and the selection that it answers. */
export type ShipLogs = {
  selection: Selection;
  cells: Table;
  years: Table;
  /** Voyages that passed the places. */
  voyageCount: number;
  queryTime: number;
};

/** Converts a latitude to the map's scale, where a degree is as long as a degree of longitude. */
function toMercator(latitude: number): number {
  return (Math.asinh(Math.tan((latitude * Math.PI) / 180)) * 180) / Math.PI;
}

/**
 * Loads the file into memory. The window finds the next position of the same voyage, and
 * `eastward` is 1 for a ship that sails due east to it and -1 for due west.
 */
const LOAD_SQL = `
  CREATE TABLE logs AS
  WITH moves AS (
    SELECT *,
      degrees(asinh(tan(radians(latitude)))) AS mercator,
      (lead(longitude) OVER voyages - longitude + 540) % 360 - 180 AS east,
      lead(mercator) OVER voyages - mercator AS north
    FROM 'ship-logs.parquet'
    WINDOW voyages AS (PARTITION BY voyage ORDER BY date)
  )
  SELECT voyage, date, year(date)::SMALLINT AS year, longitude, latitude,
    mercator::FLOAT AS mercator,
    (east / nullif(sqrt(east ** 2 + north ** 2), 0))::FLOAT AS eastward
  FROM moves
`;

/** Selects the positions on screen. The remainders keep an area across the 180th meridian whole. */
function getAreaSQL({west, south, east, north}: MapArea): string {
  const latitudes = `latitude BETWEEN ${south} AND ${north}`;
  if (east - west >= 360) return latitudes;
  // The map repeats, so `west` can be any number of turns away. Bring it between -360 and 360
  return `${latitudes} AND (longitude - (${west % 360}) + 720) % 360 <= ${east - west}`;
}

/** Selects the positions inside the circle around a place. */
function getNearbySQL({longitude, latitude}: Place): string {
  const mercator = toMercator(latitude);
  return `
    SELECT voyage, date
    FROM (
      SELECT *,
        (longitude - (${longitude % 360}) + 900) % 360 - 180 AS x,
        mercator - (${mercator}) AS y
      FROM logs
      WHERE mercator BETWEEN ${mercator - PLACE_RADIUS} AND ${mercator + PLACE_RADIUS}
    )
    WHERE x * x + y * y <= ${PLACE_RADIUS ** 2}
  `;
}

/**
 * Finds the voyages that passed the first place and later the second, by joining the positions
 * near each of them. The next queries use this small table, with one row for each voyage. With
 * only one place, a voyage arrives on the day that it departs.
 */
function getPassagesSQL([first, second]: Place[]): string {
  const departures = `
    SELECT voyage, min(date) AS departure FROM (${getNearbySQL(first)}) GROUP BY voyage
  `;
  const passages = second
    ? `
      SELECT voyage, departure, min(date) AS arrival
      FROM (${departures}) JOIN (${getNearbySQL(second)}) USING (voyage)
      WHERE date > departure
      GROUP BY voyage, departure`
    : `SELECT voyage, departure, departure AS arrival FROM (${departures})`;
  return `
    CREATE OR REPLACE TEMP TABLE passages AS
    SELECT *, year(departure)::SMALLINT AS year FROM (${passages})
  `;
}

/** Selects the positions in a range of years. */
function getYearFilterSQL(years: YearRange | null): string {
  return years ? `year BETWEEN ${years[0]} AND ${years[1]}` : 'true';
}

/**
 * Selects all positions of the voyages that passed the places. `direction` is -1 before a ship
 * passes the first place, 1 after it passes the last one, and 0 between them.
 */
function getVoyagesSQL({area, years}: Selection): string {
  return `
    WITH positions AS (
      SELECT longitude, latitude, mercator,
        CASE WHEN date < departure THEN -1 WHEN date > arrival THEN 1 ELSE 0 END AS direction
      FROM logs JOIN (
        SELECT voyage, departure, arrival FROM passages WHERE ${getYearFilterSQL(years)}
      ) USING (voyage)
      WHERE ${getAreaSQL(area)}
    )`;
}

/** Selects the positions of every ship. `direction` is -1 for due west and 1 for due east. */
function getAllShipsSQL({area, years}: Selection): string {
  return `
    WITH positions AS (
      SELECT longitude, latitude, mercator, eastward AS direction
      FROM logs
      WHERE ${getAreaSQL(area)} AND ${getYearFilterSQL(years)}
    )`;
}

/** Groups the selected positions into cells, and computes the color of each circle. */
function getCellsSQL(selection: Selection): string {
  const {places, area} = selection;
  const hasPlace = places.length > 0;
  // Whole zoom levels keep the cells in place while the camera moves
  const cellSize = (CELL_PIXELS * 360) / (512 * 2 ** Math.floor(area.zoom));
  return `
    ${hasPlace ? getVoyagesSQL(selection) : getAllShipsSQL(selection)}, cells AS (
      SELECT
        avg(longitude) AS longitude,
        avg(latitude) AS latitude,
        count(*)::INTEGER AS total,
        count(*) FILTER (WHERE direction < 0)::INTEGER AS before,
        count(*) FILTER (WHERE direction > 0)::INTEGER AS after,
        coalesce(avg(direction), 0) AS direction
      FROM positions
      GROUP BY floor(longitude / ${cellSize}), floor(mercator / ${cellSize})
    ), shades AS (
      SELECT *,
        -- From white to orange for 1, and to blue for -1
        least(abs(direction) * 1.2, 1) AS strength,
        -- The window function compares each cell with the busiest 1% on screen
        least(ln(1 + total) / ln(1 + quantile_cont(total, 0.99) OVER ()), 1) AS density
      FROM cells
    )
    SELECT
      [longitude, latitude]::DOUBLE[2] AS position,
      [
        CASE WHEN direction > 0 THEN 217 + 38 * strength ELSE 217 - 179 * strength END,
        CASE WHEN direction > 0 THEN 204 - 64 * strength ELSE 204 - 38 * strength END,
        CASE WHEN direction > 0 THEN 217 - 179 * strength ELSE 217 + 38 * strength END,
        ${hasPlace ? 70 : 30} + ${hasPlace ? 185 : 225} * density
      ]::UTINYINT[4] AS color,
      total,
      before,
      after,
      direction
    FROM shades
  `;
}

/** Counts the voyages by the year they passed the first place, or the positions on screen. */
function getYearsSQL({area, places}: Selection): string {
  return places.length
    ? 'SELECT year, count(*)::INTEGER AS total FROM passages GROUP BY year'
    : `SELECT year, count(*)::INTEGER AS total FROM logs WHERE ${getAreaSQL(area)} GROUP BY year`;
}

/** Counts the voyages that passed the first place in the selected years. */
function getVoyageCountSQL(years: YearRange | null): string {
  return `SELECT count(*)::INTEGER AS total FROM passages WHERE ${getYearFilterSQL(years)}`;
}

/** Downloads a file. */
async function fetchFile(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} did not load (${response.status})`);
  return response.blob();
}

/** Starts DuckDB in a worker. */
async function startDuckDB(): Promise<AsyncDuckDB> {
  const duckdb = await import('@duckdb/duckdb-wasm');
  const {mainWorker, mainModule} = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  // Browsers only start workers from the same origin, so download the files and use local URLs.
  // DuckDB does not report a failed download of its own.
  const files = await Promise.all([fetchFile(mainWorker!), fetchFile(mainModule)]);
  const [workerUrl, moduleUrl] = files.map(file => URL.createObjectURL(file));
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
  try {
    await db.instantiate(moduleUrl);
  } catch (error) {
    await db.terminate();
    throw error;
  } finally {
    URL.revokeObjectURL(workerUrl);
    URL.revokeObjectURL(moduleUrl);
  }
  return db;
}

/** Loads the file into a DuckDB table and opens a connection to query it. */
async function createTable(db: AsyncDuckDB, file: Blob): Promise<AsyncDuckDBConnection> {
  await db.registerFileBuffer('ship-logs.parquet', new Uint8Array(await file.arrayBuffer()));
  const connection = await db.connect();
  await connection.query(LOAD_SQL);
  await db.dropFile('ship-logs.parquet');
  return connection;
}

/** Queries the ship logs whenever the selection changes. */
export function useShipLogs(selection: Selection | null): {
  logs: ShipLogs | null;
  error: Error | null;
} {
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
    Promise.all([starting, fetchFile(DATA_URL)])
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
    if (!connection || !selection) return;
    nextRequest.current = async () => {
      const startTime = performance.now();
      const {places, years} = selection;
      if (places.length) await connection.query(getPassagesSQL(places));
      const cells = await connection.query(getCellsSQL(selection));
      const totals = await connection.query(getYearsSQL(selection));
      const count = places.length ? await connection.query(getVoyageCountSQL(years)) : null;
      setLogs({
        selection,
        cells,
        years: totals,
        voyageCount: count ? count.get(0)!.total : 0,
        queryTime: performance.now() - startTime
      });
      setError(null);
    };
    if (isRunning.current) return;
    isRunning.current = true;
    /** Runs the newest request until there are none left. */
    const run = async () => {
      while (nextRequest.current) {
        const request = nextRequest.current;
        nextRequest.current = null;
        await request().catch(setError);
      }
      isRunning.current = false;
    };
    run();
  }, [connection, selection]);

  return {logs, error};
}
