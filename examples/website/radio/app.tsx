// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import {useState, useMemo, useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import {Html} from '@deck.gl/react';
import {MapView} from '@deck.gl/react/core';
import {ScatterplotLayer, PathLayer} from '@deck.gl/react/layers';
import {MVTLayer, H3HexagonLayer} from '@deck.gl/react/geo-layers';
import type {Device} from '@luma.gl/core';
import {load} from '@loaders.gl/core';
import {CSVLoader} from '@loaders.gl/tables/csv';
import {scaleSqrt, scaleLinear} from 'd3-scale';
import SearchBar from './search-bar';

import type {Color, MapViewState, PickingInfo, FilterContext} from '@deck.gl/core';
import type {Feature, Geometry} from 'geojson';

// Data source
const DATA_URL_BASE = 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/radio';
const DATA_URL = {
  STATIONS: `${DATA_URL_BASE}/stations.tsv`,
  COVERAGE: `${DATA_URL_BASE}/coverage.csv`,
  CONTOURS: `${DATA_URL_BASE}/service-contour/{z}/{x}-{y}.mvt`
};

/** Id of the view that `MapLibreOverlay` keeps in step with the map camera. */
const MAP_VIEW_ID = 'maplibre';

/** Position of the minimap in the main view. */
const MINIMAP_BOUNDS = {x: 20, y: 20, width: '20%', height: '20%'} as const;

/** The minimap follows the map's center at a fixed zoom. */
const MINIMAP_VIEW_STATE = {id: MAP_VIEW_ID, zoom: 1, pitch: 0, bearing: 0};

/** White card with a shadow, drawn under the minimap's layers. */
const minimapBackgroundStyle = {
  background: '#fefeff',
  boxShadow: '0 0 8px 2px rgba(0,0,0,0.15)'
};

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -100,
  latitude: 40,
  zoom: 3
};

const coverageColorScale = scaleSqrt<Color>()
  .domain([1, 10, 100])
  .range([
    [237, 248, 177],
    [127, 205, 187],
    [44, 127, 184]
  ]);
const fmColorScale = scaleLinear<Color>()
  .domain([87, 108])
  .range([
    [0, 60, 255],
    [0, 255, 40]
  ]);
const amColorScale = scaleLinear<Color>()
  .domain([530, 1700])
  .range([
    [200, 0, 0],
    [255, 240, 0]
  ]);

export type Station = {
  callSign: string;
  frequency: number;
  type: 'AM' | 'FM';
  city: string;
  state: string;
  name: string;
  longitude: number;
  latitude: number;
};

type ServiceContour = {
  callSign: string;
};

function layerFilter({layer, viewport}: FilterContext) {
  const shouldDrawInMinimap =
    layer.id.startsWith('coverage') || layer.id.startsWith('viewport-bounds');
  if (viewport.id === 'minimap') return shouldDrawInMinimap;
  return !shouldDrawInMinimap;
}

function getTooltipText(
  stationMap: {[callSign: string]: Station},
  object: Feature<Geometry, ServiceContour> | Station
) {
  if (!object) {
    return null;
  }
  let callSign: string;
  if ('properties' in object) {
    callSign = object.properties.callSign;
  } else {
    callSign = object.callSign;
  }
  if (!(callSign in stationMap)) {
    return null;
  }
  const {name, frequency, type, city, state} = stationMap[callSign];
  return `\
    ${callSign}
    ${name}
    ${type} ${frequency} ${type === 'AM' ? 'kHz' : 'MHz'}
    ${city}, ${state}`;
}

/** Corners of the map's visible area as a closed ring, for the minimap outline. */
function getViewportBounds(map: Pick<MapRef, 'getContainer' | 'unproject'>): [number, number][][] {
  /** Size of the map's element, in CSS pixels. */
  const {clientWidth: width, clientHeight: height} = map.getContainer();
  /** The element's corners in pixels, clockwise from the top left and closed. */
  const corners: [number, number][] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
    [0, 0]
  ];
  return [corners.map(point => map.unproject(point).toArray() as [number, number])];
}

/* eslint-disable react/no-deprecated */
export default function App({
  device,
  data,
  mapStyle = 'https://tiles.openfreemap.org/styles/positron',
  showMinimap = true
}: {
  device?: Device;
  data?: Station[];
  mapStyle?: string;
  showMinimap?: boolean;
}) {
  /** The MapLibre map, once react-map-gl has created it. */
  const [map, setMap] = useState<MapRef | null>(null);
  /** The map's visible area as a polygon, drawn as the minimap's outline. */
  const [viewportBounds, setViewportBounds] = useState<[number, number][][] | null>(null);
  const [highlight, setHighlight] = useState(null);

  const stationMap: {[callSign: string]: Station} = useMemo(() => {
    if (!data) return null;

    const result = {};
    for (const station of data) {
      result[station.callSign] = station;
    }
    return result;
  }, [data]);

  /** Keeps the minimap outline on the map's visible area. */
  const updateViewportBounds = useCallback(
    (event: {target: Pick<MapRef, 'getContainer' | 'unproject'>}) => {
      setViewportBounds(getViewportBounds(event.target));
    },
    []
  );

  const onSelectStation = useCallback(
    (station: Station) => {
      if (station) {
        map?.flyTo({center: [station.longitude, station.latitude], zoom: 8});
      }
      setHighlight(station && station.callSign);
    },
    [map]
  );

  const getTooltip = useCallback(
    ({object}: PickingInfo) => getTooltipText(stationMap, object),
    [stationMap]
  );

  return (
    <Map
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      minZoom={3}
      onLoad={updateViewportBounds}
      onMove={updateViewportBounds}
      onResize={updateViewportBounds}
    >
      <DeckGL
        map={map}
        device={device}
        parameters={{depthCompare: 'always'}}
        layerFilter={layerFilter}
        getTooltip={getTooltip}
      >
        {showMinimap && (
          <MapView id="minimap" {...MINIMAP_BOUNDS} viewState={MINIMAP_VIEW_STATE} clear={true} />
        )}
        {showMinimap && <Html behind viewId="minimap" style={minimapBackgroundStyle} />}
        {data && (
          <MVTLayer<ServiceContour>
            id="service-contours"
            data={DATA_URL.CONTOURS}
            maxZoom={8}
            onTileError={() => {}}
            pickable={true}
            autoHighlight={true}
            highlightColor={[255, 200, 0, 100]}
            uniqueIdProperty="callSign"
            highlightedFeatureId={highlight}
            opacity={0.2}
            lineWidthMinPixels={2}
            getLineColor={f => {
              const {type, frequency} = stationMap[f.properties.callSign];
              return type === 'AM' ? amColorScale(frequency) : fmColorScale(frequency);
            }}
            getFillColor={[255, 255, 255, 0]}
          />
        )}
        <ScatterplotLayer<Station>
          id="stations"
          data={data}
          getPosition={d => [d.longitude, d.latitude]}
          getFillColor={[40, 40, 40, 128]}
          getRadius={20}
          radiusMinPixels={2}
        />
        <H3HexagonLayer<{hex: string; count: number}>
          id="coverage"
          data={DATA_URL.COVERAGE}
          getHexagon={d => d.hex}
          stroked={false}
          extruded={false}
          getFillColor={d => coverageColorScale(d.count)}
          loaders={[CSVLoader]}
          loadOptions={{csv: {shape: 'object-row-table'}}}
        />
        <PathLayer
          id="viewport-bounds"
          data={viewportBounds}
          getPath={d => d}
          getColor={[255, 0, 0]}
          getWidth={2}
          widthUnits="pixels"
        />
      </DeckGL>
      <SearchBar data={data} onChange={onSelectStation} />
    </Map>
  );
}

export async function renderToDOM(container: HTMLDivElement) {
  const root = createRoot(container);
  root.render(<App />);

  const stations = (
    await load(DATA_URL.STATIONS, CSVLoader, {
      csv: {shape: 'object-row-table', delimitersToGuess: '\t', skipEmptyLines: true}
    })
  ).data;

  root.render(<App data={stations} />);
}
