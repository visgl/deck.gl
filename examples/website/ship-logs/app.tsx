// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {MapView, WebMercatorViewport} from '@deck.gl/core';
import {GeoJsonLayer, ScatterplotLayer} from '@deck.gl/layers';
import {CELL_PIXELS, PLACE_RADIUS, useShipLogs} from './ship-logs';
import YearChart from './year-chart';
import './ship-logs.css';

import type {MapViewState, PickingInfo} from '@deck.gl/core';
import type {Device, DeviceProps} from '@luma.gl/core';
import type {Place, Selection, ShipLogs, YearRange} from './ship-logs';

/** Natural Earth land polygons. */
const LAND_URL = 'https://d2ad6b4ur7yvpq.cloudfront.net/naturalearth-3.3.0/ne_50m_land.geojson'; // eslint-disable-line

/** Opens on the Atlantic and the Indian Ocean. */
const INITIAL_VIEW_STATE: MapViewState = {
  longitude: 10,
  latitude: 5,
  zoom: 1.4,
  minZoom: 0.5,
  maxZoom: 7
};

/** Places to start from, each with a center of the map that shows most of its voyages. */
const PLACES: {name: string; place: Place; center: Place}[] = [
  {
    name: 'St Helena',
    place: {longitude: -5.7, latitude: -15.9},
    center: {longitude: 10, latitude: 5}
  },
  {
    name: 'Cape Horn',
    place: {longitude: -67.3, latitude: -57},
    center: {longitude: -65, latitude: -15}
  },
  {
    name: 'Hawaii',
    place: {longitude: -157.5, latitude: 21},
    center: {longitude: -130, latitude: 5}
  }
];

/** Colors in the legend. The query mixes the circles from the same colors. */
const BLUE = '#26a6ff';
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

/** Describes the ships in a cell, from the average direction in the query. */
function describeDirection(direction: number, place: Place | null): string {
  if (Math.abs(direction) < 0.2) {
    return place ? 'Before and after passing the place' : 'No main direction east or west';
  }
  if (place) return `Mostly ${direction > 0 ? 'after' : 'before'} passing the place`;
  return `Mostly sailing ${direction > 0 ? 'east' : 'west'}`;
}

/** Summarizes the result above the chart. */
function getStatus({selection, cells, voyageCount, queryTime}: ShipLogs): string {
  const {place, years} = selection;
  const period = years ? [...new Set(years)].join(' to ') : '1750 to 1859';
  const time = `${Math.round(queryTime)} ms`;
  if (place) {
    const voyages = voyageCount === 1 ? 'voyage' : 'voyages';
    return `${voyageCount.toLocaleString()} ${voyages} passed here, ${period} (${time})`;
  }
  const total = cells.toArray().reduce((sum: number, row) => sum + row.total, 0);
  return `${total.toLocaleString()} positions, ${period} (${time})`;
}

/** A map of voyages from logbooks. Pick a place to see where its ships came from and went. */
export default function App({device, deviceProps}: {device?: Device; deviceProps?: DeviceProps}) {
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);
  const [size, setSize] = useState<{width: number; height: number} | null>(null);
  const [place, setPlace] = useState<Place | null>(PLACES[0].place);
  const [years, setYears] = useState<YearRange | null>(null);
  const [isDragging, setDragging] = useState(false);

  const selection = useMemo<Selection | null>(() => {
    if (!size) return null;
    const [west, south, east, north] = new WebMercatorViewport({...viewState, ...size}).getBounds();
    return {area: {west, south, east, north, zoom: viewState.zoom}, place, years};
  }, [viewState, size, place, years]);
  const {logs, error} = useShipLogs(selection);

  const circles = useMemo(() => logs && getCircles(logs), [logs]);
  const totals = useMemo(
    () => new Map<number, number>(logs?.years.toArray().map(row => [row.year, row.total])),
    [logs]
  );
  const status = useMemo(() => logs && getStatus(logs), [logs]);

  /** Selects the place under the pointer. */
  const pickPlace = ({coordinate}: PickingInfo) => {
    if (coordinate) setPlace({longitude: coordinate[0], latitude: coordinate[1]});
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
    place &&
      new ScatterplotLayer<Place>({
        id: 'place',
        data: [place],
        getPosition: d => [d.longitude, d.latitude],
        // The map is 512 common units wide
        getRadius: (PLACE_RADIUS * 512) / 360,
        radiusUnits: 'common',
        radiusMinPixels: 10,
        stroked: true,
        getFillColor: [255, 255, 255, 40],
        getLineColor: [255, 255, 255],
        getLineWidth: 2,
        lineWidthUnits: 'pixels',
        pickable: true,
        onDragStart: () => {
          setDragging(true);
          return true;
        },
        onDrag: ({viewport}, event) => {
          // On WebGPU, the `coordinate` of a drag stays where the drag started
          if (viewport && 'offsetCenter' in event) {
            const {x, y} = event.offsetCenter;
            const [longitude, latitude] = viewport.unproject([x, y]);
            setPlace({longitude, latitude});
          }
          return true;
        },
        onDragEnd: () => {
          setDragging(false);
          return true;
        }
      })
  ];

  /** Binary data has no row objects, so read the row from the table. */
  const getTooltip = ({index, layer}: PickingInfo) => {
    const cell = layer?.id === 'cells' && index >= 0 ? logs?.cells.get(index) : null;
    if (!logs || !cell) return null;
    const count = `${cell.total.toLocaleString()} ${cell.total === 1 ? 'position' : 'positions'}`;
    return `${count}\n${describeDirection(cell.direction, logs.selection.place)}`;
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
          {PLACES.map(item => (
            <button
              key={item.name}
              aria-pressed={place === item.place}
              onClick={() => {
                setPlace(item.place);
                setViewState({...viewState, ...item.center, transitionDuration: 600});
              }}
            >
              {item.name}
            </button>
          ))}
          <button aria-pressed={!place} onClick={() => setPlace(null)}>
            All ships
          </button>
        </div>
        <header>
          <span className="ship-logs-status">
            {error ? `Error: ${error.message}` : (status ?? 'Loading ship logs…')}
          </span>
          <span className="ship-logs-legend">
            <span style={{'--color': BLUE} as React.CSSProperties}>
              {place ? 'Before' : 'Sailing west'}
            </span>
            <span style={{'--color': ORANGE} as React.CSSProperties}>
              {place ? 'After' : 'Sailing east'}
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
