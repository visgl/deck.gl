// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, WebMercatorViewport} from '@deck.gl/core';
import {GeoJsonLayer, ScatterplotLayer} from '@deck.gl/layers';
import * as duckdb from '@duckdb/duckdb-wasm';

import type {MapViewState} from '@deck.gl/core';

/** 218,396 earthquakes of magnitude 4.5 and up, from 1979 to 2019. Source: USGS */
const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/ab67a55191af06cd65a9880930109d1a31d4ba4f/examples/data-filter/earthquakes.parquet'; //eslint-disable-line
/** Land polygons. Source: Natural Earth http://www.naturalearthdata.com/ via geojson.xyz */
const LAND_URL = 'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_land.geojson'; //eslint-disable-line

/** Loads the file into memory. DuckDB reads Parquet from a URL. */
const LOAD_SQL = `
  CREATE TABLE earthquakes AS
  SELECT longitude, latitude, depth, magnitude, year(epoch_ms(timestamp::BIGINT)) AS year
  FROM read_parquet('${DATA_URL}')
`;

/** Width of a grid cell on the map, in pixels at a whole zoom level. */
const CELL_PIXELS = 14;

/** What the controls and the camera select. */
const filters = {
  viewState: {longitude: 90, latitude: 15, zoom: 2} as MapViewState,
  minimumMagnitude: 4.5,
  /** First and last year, or null for every year. */
  years: null as [number, number] | null
};

/** Groups the earthquakes into cells: one circle each, with the size and color computed in SQL. */
const getCellsSQL = (where: string, cellSize: number) => `
  SELECT
    [avg(longitude), avg(latitude)]::DOUBLE[2] AS position,
    -- The window function compares each cell with the fullest cell in view
    (2 + 10 * sqrt(count(*) / max(count(*)) OVER ()))::FLOAT AS radius,
    [255, 220 - 190 * least(median(depth) / 300, 1), 80, 210]::UTINYINT[4] AS color,
    count(*)::INTEGER AS total,
    max(magnitude) AS strongest,
    arg_max(year, magnitude)::INTEGER AS strongest_year,
    median(depth) AS depth
  FROM earthquakes
  WHERE ${where}
  GROUP BY floor(longitude / ${cellSize}), floor(latitude / ${cellSize})
`;

/** Counts the earthquakes in each year. */
const getYearsSQL = (where: string) => `
  SELECT year::INTEGER AS year, count(*)::INTEGER AS total
  FROM earthquakes
  WHERE ${where}
  GROUP BY year
`;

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
  return db.connect();
}

/** Shows the number of earthquakes in view, the query time, or an error. */
const status = document.getElementById('status')!;
/** Holds one bar for each year. */
const years = document.getElementById('years')!;
/** Sets the minimum magnitude. */
const slider = document.getElementById('magnitude') as HTMLInputElement;

/** Shows an error on the page and in the console. */
function showError(error: Error) {
  status.textContent = `Error: ${error.message}`;
  console.error(error); // eslint-disable-line
}

/** Loads the data, then draws the map and the chart again whenever a filter changes. */
async function main() {
  const connection = await connectToDuckDB();
  await connection.query(LOAD_SQL);

  const allYears = await connection.query(
    'SELECT DISTINCT year::INTEGER AS year FROM earthquakes ORDER BY year'
  );
  const yearList: number[] = allYears.toArray().map(row => row.year);
  for (const year of yearList) {
    const bar = document.createElement('button');
    bar.dataset.year = String(year);
    bar.setAttribute('aria-label', String(year));
    years.append(bar);
  }

  /** The cells that the map is drawing. */
  let cells = await connection.query(getCellsSQL('false', 1));
  const deck = new Deck({
    initialViewState: filters.viewState,
    controller: true,
    onLoad: () => update(),
    onResize: () => update(),
    onViewStateChange: ({viewState}) => {
      filters.viewState = viewState as MapViewState;
      update();
    },
    getTooltip: ({index, layer}) => {
      // Binary data has no row objects, so read the row from the table
      const cell = layer?.id === 'cells' && index >= 0 ? cells.get(index) : null;
      return (
        cell &&
        `${cell.total.toLocaleString()} earthquakes
Strongest: ${cell.strongest.toFixed(1)} in ${cell.strongest_year}
Median depth: ${Math.round(cell.depth)} km`
      );
    }
  });

  /** Runs both queries for the current filters. */
  const runQueries = async () => {
    const {viewState, minimumMagnitude, years: range} = filters;
    const viewport = new WebMercatorViewport({
      ...viewState,
      width: deck.width,
      height: deck.height
    });
    const [west, south, east, north] = viewport.getBounds();
    const inView = `longitude BETWEEN ${west} AND ${east} AND latitude BETWEEN ${south} AND ${north}
      AND magnitude >= ${minimumMagnitude}`;
    // Whole zoom levels keep the cells in place while the camera moves
    const cellSize = (CELL_PIXELS * 360) / (512 * 2 ** Math.floor(viewState.zoom));

    const startTime = performance.now();
    const newCells = await connection.query(
      getCellsSQL(
        range ? `${inView} AND year BETWEEN ${range[0]} AND ${range[1]}` : inView,
        cellSize
      )
    );
    // The chart keeps every year, so that you can choose others
    const totals = await connection.query(getYearsSQL(inView));
    const queryTime = performance.now() - startTime;

    // Replace the table and the layer together, so that tooltips read the right row
    cells = newCells;
    drawMap();
    drawChart(new Map(totals.toArray().map(row => [row.year, row.total])));
    const count = cells.toArray().reduce((sum, row) => sum + row.total, 0);
    const period = range ? ` in ${[...new Set(range)].join(' to ')}` : '';
    status.textContent = `${count.toLocaleString()} earthquakes in view${period}. Queries took ${Math.round(queryTime)} ms`;
  };

  let isRunning = false;
  let isOutdated = false;
  /** Runs the queries now, or once more after the current ones if the filters changed meanwhile. */
  const update = async () => {
    isOutdated = true;
    if (isRunning) return;
    isRunning = true;
    try {
      while (isOutdated) {
        isOutdated = false;
        await runQueries();
      }
    } catch (error) {
      showError(error as Error);
    } finally {
      isRunning = false;
    }
  };

  /** Draws the cells. deck.gl reads the columns without an accessor call for each row. */
  const drawMap = () => {
    const getListValues = (name: string) => cells.getChild(name)!.getChildAt(0)!.toArray();
    deck.setProps({
      layers: [
        new GeoJsonLayer({
          id: 'land',
          data: LAND_URL,
          stroked: false,
          getFillColor: [44, 56, 112]
        }),
        new ScatterplotLayer({
          id: 'cells',
          data: {
            length: cells.numRows,
            attributes: {
              getPosition: {value: getListValues('position'), size: 2},
              getRadius: {value: cells.getChild('radius')!.toArray(), size: 1},
              getFillColor: {value: getListValues('color'), size: 4, normalized: true}
            }
          },
          radiusUnits: 'pixels',
          pickable: true
        })
      ]
    });
  };

  /** Whether the chart selection includes a year. */
  const isSelected = (year: number) =>
    filters.years !== null && year >= filters.years[0] && year <= filters.years[1];

  /** Draws one bar for each year. */
  const drawChart = (totals: Map<number, number>) => {
    const highest = Math.max(...totals.values(), 1);
    years.classList.toggle('filtered', filters.years !== null);
    for (const bar of years.children as Iterable<HTMLElement> & HTMLCollection) {
      const year = Number(bar.dataset.year);
      const total = totals.get(year) ?? 0;
      bar.title = `${year}: ${total.toLocaleString()}`;
      bar.style.setProperty('--bar', `${(100 * total) / highest}%`);
      bar.setAttribute('aria-pressed', String(isSelected(year)));
    }
  };

  slider.oninput = () => {
    filters.minimumMagnitude = Number(slider.value);
    document.getElementById('minimum')!.textContent = `${filters.minimumMagnitude.toFixed(1)}+`;
    update();
  };

  /** Selects one year, or every year if the selection already includes it. */
  const toggleYear = (year: number) => {
    filters.years = isSelected(year) ? null : [year, year];
    update();
  };

  /** Finds the bar under the pointer, or the nearest one when the pointer leaves the chart. */
  const getBarIndex = (event: PointerEvent) => {
    const {left, width} = years.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * yearList.length);
    return Math.max(0, Math.min(index, yearList.length - 1));
  };

  /** The current drag: its first bar, and the selected bars if it started on one of them. */
  let drag: {start: number; selection: number[] | null; hasMoved: boolean} | null = null;

  years.onpointerdown = event => {
    if (event.button !== 0) return;
    // Keep receiving events when the pointer leaves the chart
    years.setPointerCapture(event.pointerId);
    const start = getBarIndex(event);
    const selection = isSelected(yearList[start])
      ? filters.years!.map(year => yearList.indexOf(year))
      : null;
    drag = {start, selection, hasMoved: false};
  };
  years.onpointermove = event => {
    if (!drag) return;
    const index = getBarIndex(event);
    if (index === drag.start && !drag.hasMoved) return;
    drag.hasMoved = true;
    let first = Math.min(drag.start, index);
    let last = Math.max(drag.start, index);
    if (drag.selection) {
      // Move the selection and keep its length
      const [oldFirst, oldLast] = drag.selection;
      const offset = Math.min(index - drag.start, yearList.length - 1 - oldLast);
      first = Math.max(oldFirst + offset, 0);
      last = first + oldLast - oldFirst;
    }
    filters.years = [yearList[first], yearList[last]];
    update();
  };
  years.onpointerup = () => {
    if (drag && !drag.hasMoved) toggleYear(yearList[drag.start]);
    drag = null;
  };
  years.onpointercancel = () => {
    drag = null;
  };
  years.onclick = event => {
    // The pointer events above handle the mouse and touch. A key press has no click count
    const {year} = (event.target as HTMLElement).dataset;
    if (event.detail === 0 && year) toggleYear(Number(year));
  };
}

main().catch(showError);
