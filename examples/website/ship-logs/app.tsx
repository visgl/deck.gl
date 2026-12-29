// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {MapView, WebMercatorViewport} from '@deck.gl/core';
import {GeoJsonLayer, ScatterplotLayer} from '@deck.gl/layers';
import {CELL_PIXELS, useShipLogs} from './ship-logs';
import YearChart from './year-chart';
import './ship-logs.css';

import type {MapViewState, PickingInfo} from '@deck.gl/core';
import type {Device, DeviceProps} from '@luma.gl/core';
import type {ShipLogs, YearRange} from './ship-logs';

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

/** Describes the average heading of the ships in a cell. */
function describeHeading(eastward: number): string {
  if (Math.abs(eastward) < 0.2) return 'No main direction east or west';
  return `Mostly sailing ${eastward > 0 ? 'east' : 'west'}`;
}

/** A map of ship positions from logbooks, with a chart to select the years. */
export default function App({device, deviceProps}: {device?: Device; deviceProps?: DeviceProps}) {
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);
  const [size, setSize] = useState<{width: number; height: number} | null>(null);
  const [range, setRange] = useState<YearRange | null>(null);

  const area = useMemo(() => {
    if (!size) return null;
    const [west, south, east, north] = new WebMercatorViewport({...viewState, ...size}).getBounds();
    return {west, south, east, north, zoom: viewState.zoom};
  }, [viewState, size]);
  const {logs, error} = useShipLogs(area, range);

  const circles = useMemo(() => logs && getCircles(logs), [logs]);
  const totals = useMemo(
    () => new Map<number, number>(logs?.years.toArray().map(row => [row.year, row.total])),
    [logs]
  );
  const total = useMemo(
    () => logs?.cells.toArray().reduce((sum: number, row) => sum + row.total, 0) ?? 0,
    [logs]
  );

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
      })
  ];

  /** Binary data has no row objects, so read the row from the table. */
  const getTooltip = ({index, layer}: PickingInfo) => {
    const cell = layer?.id === 'cells' && index >= 0 ? logs?.cells.get(index) : null;
    if (!cell) return null;
    const count = `${cell.total.toLocaleString()} ${cell.total === 1 ? 'position' : 'positions'}`;
    return `${count}\n${describeHeading(cell.eastward)}`;
  };

  let status = 'Loading ship logs…';
  if (error) {
    status = `Error: ${error.message}`;
  } else if (logs) {
    const period = range ? [...new Set(range)].join(' to ') : 'All years';
    status = `${period}: ${total.toLocaleString()} positions in ${Math.round(logs.queryTime)} ms`;
  }

  return (
    <div className="ship-logs">
      <DeckGL
        device={device}
        deviceProps={deviceProps}
        viewState={viewState}
        onViewStateChange={params => setViewState(params.viewState as MapViewState)}
        onResize={setSize}
        controller={{dragRotate: false, touchRotate: false}}
        getTooltip={getTooltip}
        views={VIEW}
        layers={layers}
      />
      <div className="ship-logs-panel">
        <header>
          <span>{status}</span>
          <span className="ship-logs-legend">
            <span style={{'--color': '#26a6ff'} as React.CSSProperties}>Sailing west</span>
            <span style={{'--color': '#ff8c26'} as React.CSSProperties}>Sailing east</span>
          </span>
        </header>
        <YearChart totals={totals} range={range} onChange={setRange} />
      </div>
    </div>
  );
}

/** Mounts the standalone example. */
export function renderToDOM(container: HTMLDivElement, device?: Device, deviceProps?: DeviceProps) {
  createRoot(container).render(<App device={device} deviceProps={deviceProps} />);
}
