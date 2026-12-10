// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import {useState, useMemo, useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import {Html, createLayerComponent} from '@deck.gl/react';
import {MapView} from '@deck.gl/react/core';
import {ScatterplotLayer, PathLayer} from '@deck.gl/react/layers';
import {MVT2DLayer as DeckMVT2DLayer} from '@deck.gl/proposals/layers';
import {H3HexagonLayer} from '@deck.gl/react/geo-layers';
import type {Device} from '@luma.gl/core';
import {CSVLoader} from '@loaders.gl/tables/csv';
import {scaleLinear} from 'd3-scale';
import {isArrowTable} from '@math.gl/core/arrow';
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

/** Id of the view that `MapLibreOverlay` syncs to the map camera. */
const MAP_VIEW_ID = 'maplibre';

/** Position of the minimap in the main view. */
const MINIMAP_BOUNDS = {x: 20, y: 20, width: '20%', height: '20%'} as const;

/** The minimap follows the map's center at a fixed zoom, pitch and bearing. */
const MINIMAP_VIEW_STATE = {id: MAP_VIEW_ID, zoom: 1, pitch: 0, bearing: 0};

/** Shadow around the minimap's `<Html>` element. */
const MINIMAP_HTML_STYLE = {boxShadow: '0 0 8px 2px rgba(0,0,0,0.15)'};

/** Fills the `<Html>` element, which has the minimap view's size. */
const MINIMAP_MAP_SIZE = {width: '100%', height: '100%'};

/** Renders the radio service contours as a React vector tile layer. */
const MVT2DLayer = createLayerComponent(DeckMVT2DLayer);

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -100,
  latitude: 40,
  zoom: 3
};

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
  const {clientWidth: width, clientHeight: height} = map.getContainer();
  const corners: [number, number][] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
    [0, 0]
  ];
  return [corners.map(point => map.unproject(point).toArray() as [number, number])];
}

export default function App({
  device,
  mapStyle = 'https://tiles.openfreemap.org/styles/positron',
  showMinimap = true
}: {
  device?: Device;
  mapStyle?: string;
  showMinimap?: boolean;
}) {
  const [map, setMap] = useState<MapRef | null>(null);
  const [viewportBounds, setViewportBounds] = useState<[number, number][][] | null>(null);
  const [highlight, setHighlight] = useState(null);
  /** Rows used only by station search and the MVT contour lookup. */
  const [stations, setStations] = useState<Station[]>([]);
  /** Shares loaded station rows with the UI without repacking layer positions. */
  const onStationsLoaded = useCallback((table: unknown) => {
    if (isArrowTable(table)) {
      setStations(Array.from(table, row => row.toJSON() as Station));
    }
  }, []);

  const stationMap: {[callSign: string]: Station} = useMemo(() => {
    const result = {};
    for (const station of stations) {
      result[station.callSign] = station;
    }
    return result;
  }, [stations]);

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
        {/* A base map under the minimap view, which follows the main map's center */}
        {showMinimap && (
          <Html behind viewId="minimap" style={MINIMAP_HTML_STYLE}>
            {(minimapViewState: MapViewState) => (
              <Map
                {...minimapViewState}
                mapStyle={mapStyle}
                interactive={false}
                attributionControl={false}
                style={MINIMAP_MAP_SIZE}
              />
            )}
          </Html>
        )}
        {stations.length > 0 && (
          <MVT2DLayer
            id="service-contours"
            viewIds={['maplibre']}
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
              const {type, frequency} = stationMap[(f.properties as ServiceContour).callSign];
              return type === 'AM' ? amColorScale(frequency) : fmColorScale(frequency);
            }}
            getFillColor={[255, 255, 255, 0]}
          />
        )}
        <ScatterplotLayer
          id="stations"
          // Sample row: WAQI,710,AM,MIAMI,FL,UNIVISION RADIO STATIONS GROUP INC.,-80.37889,25.96861
          data={DATA_URL.STATIONS}
          loaders={[CSVLoader]}
          onDataLoad={onStationsLoaded}
          getPosition={{sql: 'ARRAY[longitude, latitude]'}}
          getFillColor={[40, 40, 40, 128]}
          getRadius={20}
          radiusMinPixels={2}
        />
        <H3HexagonLayer<{hex: string; count: number}>
          id="coverage"
          // Sample row (hex,count): 8444b6bffffffff,3
          data={DATA_URL.COVERAGE}
          loaders={[CSVLoader]}
          getHexagon={{sql: 'hex'}}
          stroked={false}
          extruded={false}
          // Interpolate the coverage palette in square-root-count space.
          getFillColor={{
            sql: `\
              SCALE_COLOR(
                SQRT(count),
                DOMAIN(1, 3.1622776601683795, 10),
                PALETTE('#edf8b1', '#7fcdbb', '#2c7fb8')
              )`
          }}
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
      <SearchBar data={stations} onChange={onSelectStation} />
    </Map>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
