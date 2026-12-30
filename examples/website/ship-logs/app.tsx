// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {MapView, WebMercatorViewport} from '@deck.gl/core';
import {GeoJsonLayer, ScatterplotLayer, TextLayer} from '@deck.gl/layers';
import {CELL_PIXELS, PLACE_RADIUS, useShipLogs} from './ship-logs';
import YearChart from './year-chart';
import './ship-logs.css';

import type {MapViewState, PickingInfo} from '@deck.gl/core';
import type {Device, DeviceProps} from '@luma.gl/core';
import type {Place, Selection, ShipLogs, YearRange} from './ship-logs';

/** Natural Earth land polygons. */
const LAND_URL = 'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_land.geojson'; // eslint-disable-line

/** Opens on the first passage. */
const INITIAL_VIEW_STATE: MapViewState = {
  longitude: 35,
  latitude: -12,
  zoom: 1.4,
  minZoom: 0.5,
  maxZoom: 7
};

/** Passages to start from, each with a center of the map that shows most of its voyages. */
const PASSAGES: {name: string; places: Place[]; center: Place}[] = [
  {
    name: 'Java to St Helena',
    places: [
      {longitude: 105, latitude: -6.5},
      {longitude: -5.7, latitude: -15.9}
    ],
    center: {longitude: 35, latitude: -12}
  },
  {
    name: 'Nantucket to Cape Horn',
    places: [
      {longitude: -70, latitude: 41},
      {longitude: -67.3, latitude: -57}
    ],
    center: {longitude: -90, latitude: -5}
  },
  {
    name: 'Cape Horn to Hawaii',
    places: [
      {longitude: -67.3, latitude: -57},
      {longitude: -157.5, latitude: 21}
    ],
    center: {longitude: -120, latitude: -5}
  }
];

/** A row of the query for the circles. */
type Cell = {total: number; before: number; after: number; direction: number};

/** Colors in the legend. The query mixes the circles from the same colors. */
const BLUE = '#26a6ff';
const WHITE = '#d9ccd9';
const ORANGE = '#ff8c26';

/** Repeats the world, so that the map can pan across the Pacific. */
const VIEW = new MapView({repeat: true});

/** Binary attributes for the circles. deck.gl reads the columns without a call for each row. */
function getCircles({cells}: ShipLogs) {
  /** The values of a list column, in one typed array. */
  const getListValues = (name: string) => cells.getChild(name)!.getChildAt(0)!.toArray();
  return {
    length: cells.numRows,
    attributes: {
      getPosition: {value: getListValues('position'), size: 2},
      getFillColor: {value: getListValues('color'), size: 4, normalized: true}
    }
  };
}

/** Describes the ships in a cell: how many are at each stage, or their average direction. */
function describeCell(cell: Cell, places: Place[]): string {
  const {total, before, after, direction} = cell;
  const count = `${total.toLocaleString()} ${total === 1 ? 'position' : 'positions'}`;
  if (places.length) {
    const middle = places.length > 1 ? 'between the places' : 'on the day of passing';
    const stages: [number, string][] = [
      [before, 'before'],
      [total - before - after, middle],
      [after, 'after']
    ];
    const lines = stages.filter(([n]) => n > 0).map(([n, name]) => `${n.toLocaleString()} ${name}`);
    return [count, ...lines].join('\n');
  }
  if (Math.abs(direction) < 0.2) return `${count}\nNo main direction east or west`;
  return `${count}\nMostly sailing ${direction > 0 ? 'east' : 'west'}`;
}

/** Summarizes the result above the chart. */
function getStatus({selection, cells, voyageCount, queryTime}: ShipLogs): string {
  const {places, years} = selection;
  const period = years ? [...new Set(years)].join(' to ') : '1750 to 1859';
  const time = `${Math.round(queryTime)} ms`;
  if (places.length) {
    const voyages = voyageCount === 1 ? 'voyage' : 'voyages';
    const action = places.length > 1 ? 'passed 1, then 2' : 'passed here';
    return `${voyageCount.toLocaleString()} ${voyages} ${action}, ${period} (${time})`;
  }
  const total = cells.toArray().reduce((sum: number, row) => sum + row.total, 0);
  return `${total.toLocaleString()} positions, ${period} (${time})`;
}

/** A map of voyages from logbooks. Pick two places to see the ships that passed one, then the other. */
export default function App({device, deviceProps}: {device?: Device; deviceProps?: DeviceProps}) {
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);
  const [size, setSize] = useState<{width: number; height: number} | null>(null);
  const [places, setPlaces] = useState<Place[]>(PASSAGES[0].places);
  const [years, setYears] = useState<YearRange | null>(null);
  const [isDragging, setDragging] = useState(false);

  const selection = useMemo<Selection | null>(() => {
    if (!size) return null;
    const [west, south, east, north] = new WebMercatorViewport({...viewState, ...size}).getBounds();
    return {area: {west, south, east, north, zoom: viewState.zoom}, places, years};
  }, [viewState, size, places, years]);
  const {logs, error} = useShipLogs(selection);

  const circles = useMemo(() => logs && getCircles(logs), [logs]);
  const totals = useMemo(
    () => new Map<number, number>(logs?.years.toArray().map(row => [row.year, row.total])),
    [logs]
  );
  const status = useMemo(() => logs && getStatus(logs), [logs]);
  /** Number of places in the result on the map, which the legend describes. */
  const placeCount = (logs?.selection.places ?? places).length;

  /** Adds the place under the pointer. After two places, starts again with one. */
  const pickPlace = ({coordinate, layer}: PickingInfo) => {
    if (!coordinate || layer?.id === 'places') return;
    const place = {longitude: coordinate[0], latitude: coordinate[1]};
    setPlaces(places.length === 1 ? [...places, place] : [place]);
  };

  const layers = [
    new GeoJsonLayer({id: 'land', data: LAND_URL, stroked: false, getFillColor: [30, 37, 70]}),
    circles &&
      new ScatterplotLayer({
        id: 'cells',
        data: circles,
        // Fill the cells, which grow until the next whole zoom level
        getRadius: (CELL_PIXELS / 2) * 2 ** (viewState.zoom % 1),
        radiusUnits: 'pixels',
        pickable: true
      }),
    new ScatterplotLayer<Place>({
      id: 'places',
      data: places,
      getPosition: d => [d.longitude, d.latitude],
      // The map is 512 common units wide
      getRadius: (PLACE_RADIUS * 512) / 360,
      radiusUnits: 'common',
      radiusMinPixels: 12,
      stroked: true,
      getFillColor: [12, 15, 32, 160],
      getLineColor: [255, 255, 255],
      getLineWidth: 2,
      lineWidthUnits: 'pixels',
      pickable: true,
      onDragStart: () => {
        setDragging(true);
        return true;
      },
      onDrag: ({viewport, index}, event) => {
        // On WebGPU, the `coordinate` of a drag stays where the drag started
        if (viewport && 'offsetCenter' in event) {
          const {x, y} = event.offsetCenter;
          const [longitude, latitude] = viewport.unproject([x, y]);
          setPlaces(current => current.map((d, i) => (i === index ? {longitude, latitude} : d)));
        }
        return true;
      },
      onDragEnd: () => {
        setDragging(false);
        return true;
      }
    }),
    new TextLayer<Place>({
      id: 'place-numbers',
      // One place needs no number
      data: places.length > 1 ? places : [],
      getPosition: d => [d.longitude, d.latitude],
      getText: (_, {index}) => String(index + 1),
      getSize: 14,
      getColor: [255, 255, 255],
      fontFamily: 'sans-serif',
      fontWeight: 'bold'
    })
  ];

  /** Binary data has no row objects, so read the row from the table. */
  const getTooltip = ({index, layer}: PickingInfo) => {
    const cell = layer?.id === 'cells' && index >= 0 ? logs?.cells.get(index) : null;
    if (!logs || !cell) return null;
    return describeCell(cell.toJSON() as Cell, logs.selection.places);
  };

  return (
    <div className="ship-logs">
      <DeckGL
        device={device}
        deviceProps={deviceProps}
        viewState={viewState}
        onViewStateChange={params => setViewState(params.viewState as MapViewState)}
        onResize={setSize}
        onClick={pickPlace}
        controller={{dragPan: !isDragging, dragRotate: false, touchRotate: false}}
        getCursor={state => (state.isDragging ? 'grabbing' : 'crosshair')}
        getTooltip={getTooltip}
        views={VIEW}
        layers={layers}
      />
      <div className="ship-logs-panel">
        <div className="ship-logs-places">
          {PASSAGES.map(item => (
            <button
              key={item.name}
              aria-pressed={places === item.places}
              onClick={() => {
                setPlaces(item.places);
                setViewState({
                  ...viewState,
                  ...item.center,
                  zoom: INITIAL_VIEW_STATE.zoom,
                  transitionDuration: 600
                });
              }}
            >
              {item.name}
            </button>
          ))}
          <button aria-pressed={!places.length} onClick={() => setPlaces([])}>
            All ships
          </button>
          <button disabled={places.length < 2} onClick={() => setPlaces([...places].reverse())}>
            Swap
          </button>
        </div>
        <header>
          <span className="ship-logs-status">
            {error ? `Error: ${error.message}` : (status ?? 'Loading ship logs…')}
          </span>
          <span className="ship-logs-legend">
            <span style={{'--color': BLUE} as React.CSSProperties}>
              {placeCount ? 'Before' : 'Sailing west'}
            </span>
            {placeCount > 1 && (
              <span style={{'--color': WHITE} as React.CSSProperties}>Between</span>
            )}
            <span style={{'--color': ORANGE} as React.CSSProperties}>
              {placeCount ? 'After' : 'Sailing east'}
            </span>
          </span>
        </header>
        <YearChart totals={totals} range={years} onChange={setYears} />
      </div>
    </div>
  );
}

/** Mounts the standalone example. */
export function renderToDOM(container: HTMLDivElement, device?: Device, deviceProps?: DeviceProps) {
  createRoot(container).render(<App device={device} deviceProps={deviceProps} />);
}
