// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
// Renamed so the global `Map` stays available to summarizeTrees.
import {Map as MapLibre, type MapRef, type ViewStateChangeEvent} from 'react-map-gl/maplibre';
import {GridLayer} from '@deck.gl/react/aggregation-layers';
import {ScatterplotLayer} from '@deck.gl/react/layers';
import {DeckGL} from '@deck.gl/react/maplibre';
import {CSVLoader} from '@loaders.gl/tables/csv';
import {isArrowTable} from '@math.gl/core/arrow';
import {queryArrowSQL} from '@math.gl/sql/query';
import type {FixedSizeList, Float64, Table, Vector} from 'apache-arrow';

import type {Color, MapViewState, PickingInfo} from '@deck.gl/core';
import type {GridLayer as DeckGridLayer, GridLayerPickingInfo} from '@deck.gl/aggregation-layers';

// Street trees managed by the City of Paris, https://opendata.paris.fr
const DATA_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/scatterplot/les-arbres.csv'; // eslint-disable-line

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: 2.345,
  latitude: 48.857,
  zoom: 11.5,
  pitch: 0,
  bearing: 0
};

const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

/**
 * Grid cell sizes in meters, coarse to fine. Each size is half of the previous one, so every cell
 * splits into exactly four cells of the next band.
 * The finest band is bounded by GridLayer's GPU aggregation, which allocates one bin for every
 * cell within the data bounds: 16 m cells over Paris are ~1.4M bins.
 */
export const CELL_SIZES = [2048, 1024, 512, 256, 128, 64, 32, 16];

export const colorRange: Color[] = [
  [0, 104, 55],
  [49, 163, 84],
  [120, 198, 121],
  [173, 221, 142],
  [217, 240, 163],
  [255, 255, 204]
];

const TREE_COLOR: Color = [173, 221, 142];

/** Circumference of the earth in meters */
const EARTH_CIRCUMFERENCE = 40075016.686;

type Trees = {
  data: Table;
  positions: Vector<FixedSizeList<Float64>>;
  species: Vector;
  circumferences: Vector;
  /** Latitude at the center of the data bounds, used by GridLayer to convert cellSize to common space */
  latitude: number;
};

type ZoomStop = [zoom: number, value: number];

/**
 * Same semantics as the MapLibre expression `["interpolate", ["linear"], ["zoom"], z0, v0, z1, v1, ...]`:
 * linear between stops, clamped to the first and last value outside of them.
 */
export function interpolateZoom(zoom: number, stops: ZoomStop[]): number {
  if (zoom <= stops[0][0]) {
    return stops[0][1];
  }
  for (let i = 1; i < stops.length; i++) {
    const [z1, v1] = stops[i];
    if (zoom < z1) {
      const [z0, v0] = stops[i - 1];
      return v0 + ((v1 - v0) * (zoom - z0)) / (z1 - z0);
    }
  }
  return stops[stops.length - 1][1];
}

/** Zoom level at which a cell of `cellSize` meters is `cellPixels` wide on screen (512 px tiles) */
function getZoomForCellSize(cellSize: number, cellPixels: number, latitude: number): number {
  const metersPerPixelAtZoom0 = (EARTH_CIRCUMFERENCE * Math.cos((latitude * Math.PI) / 180)) / 512;
  return Math.log2((cellPixels * metersPerPixelAtZoom0) / cellSize);
}

/**
 * Opacity stops for each band: the grid bands followed by the raw points.
 * Band `i` hands over to band `i + 1` half a zoom level after the zoom where its cells are
 * `cellPixels` wide, crossfading over `fadeWidth` zoom levels.
 */
function getBandOpacityStops(
  cellPixels: number,
  fadeWidth: number,
  latitude: number
): ZoomStop[][] {
  const handoverZooms = CELL_SIZES.map(
    cellSize => getZoomForCellSize(cellSize, cellPixels, latitude) + 0.5
  );
  const halfFade = fadeWidth / 2;
  const bandCount = CELL_SIZES.length + 1;

  return Array.from({length: bandCount}, (_, band) => {
    const stops: ZoomStop[] = [];
    if (band > 0) {
      const fadeIn = handoverZooms[band - 1];
      stops.push([fadeIn - halfFade, 0], [fadeIn + halfFade, 1]);
    }
    if (band < bandCount - 1) {
      const fadeOut = handoverZooms[band];
      stops.push([fadeOut - halfFade, 1], [fadeOut + halfFade, 0]);
    }
    return stops;
  });
}

/** Loads the Paris tree inventory from CSV. */
const LOADERS = [CSVLoader];

/** Collects queried tree positions and statistics for the grid and tooltip. */
function summarizeTrees(data: Table): Trees {
  const extent = queryArrowSQL(
    'SELECT (MIN(latitude) + MAX(latitude)) / 2 AS center_latitude FROM trees',
    new Map([['trees', data]])
  );

  return {
    data,
    positions: data.getChild('position')! as Vector<FixedSizeList<Float64>>,
    species: data.getChild('LIBELLEFRANCAIS')!,
    circumferences: data.getChild('circumference')!,
    latitude: extent.getChild('center_latitude')?.get(0) ?? INITIAL_VIEW_STATE.latitude
  };
}

export default function App({
  mapStyle = MAP_STYLE,
  cellPixels = 24,
  fadeWidth = 0.5,
  onDataLoad,
  onBandChange
}: {
  mapStyle?: string;
  /** Approximate on-screen width of grid cells, in pixels */
  cellPixels?: number;
  /** Width of each crossfade, in zoom levels (0-1) */
  fadeWidth?: number;
  onDataLoad?: (count: number) => void;
  onBandChange?: (band: string) => void;
}) {
  const [map, setMap] = useState<MapRef | null>(null);
  const [zoom, setZoom] = useState(INITIAL_VIEW_STATE.zoom);
  const [trees, setTrees] = useState<Trees | null>(null);
  // The map owns the camera, so its move events report the zoom.
  const onMove = useCallback((event: ViewStateChangeEvent) => setZoom(event.viewState.zoom), []);

  /** Shares the queried tree positions with the grid bands and reports their count. */
  const onTreesLoaded = useCallback(
    (source: unknown) => {
      if (!isArrowTable(source)) {
        return;
      }
      const result = summarizeTrees(source);
      setTrees(result);
      onDataLoad?.(source.numRows);
    },
    [onDataLoad]
  );

  const opacityStops = useMemo(
    () =>
      getBandOpacityStops(cellPixels, fadeWidth, trees?.latitude ?? INITIAL_VIEW_STATE.latitude),
    [cellPixels, fadeWidth, trees]
  );
  const opacities = opacityStops.map(stops => interpolateZoom(zoom, stops));

  const activeBand = opacities.indexOf(Math.max(...opacities));
  const activeBandLabel =
    activeBand < CELL_SIZES.length ? `${CELL_SIZES[activeBand]} m cells` : 'Individual trees';
  useEffect(() => {
    onBandChange?.(activeBandLabel);
  }, [activeBandLabel]);

  const treeOpacity = opacities[CELL_SIZES.length];

  const getTooltip = useCallback(
    (info: PickingInfo) => {
      if (!trees || info.index < 0) {
        return null;
      }
      if (info.layer?.id === 'trees') {
        const circumference = trees.circumferences.get(info.index);
        return `${trees.species.get(info.index) || 'Unknown species'}\n${
          circumference ? `Circumference: ${circumference} cm` : ''
        }`;
      }
      const {object, layer} = info as GridLayerPickingInfo<unknown>;
      return (
        object && `${object.count} trees in this ${(layer as DeckGridLayer).props.cellSize} m cell`
      );
    },
    [trees]
  );

  return (
    <MapLibre
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      minZoom={9}
      maxZoom={20}
      onMove={onMove}
      style={MAP_CONTAINER_STYLE}
    >
      <DeckGL map={map} getTooltip={getTooltip}>
        {trees &&
          CELL_SIZES.map((cellSize, band) => {
            const opacity = opacities[band];
            return (
              <GridLayer
                key={cellSize}
                id={`grid-${cellSize}m`}
                // Reuse the loaded table and column while zoom only changes presentation.
                data={trees.data}
                getPosition={trees.positions}
                cellSize={cellSize}
                gpuAggregation={true}
                extruded={false}
                coverage={0.9}
                colorRange={colorRange}
                colorScaleType="quantile"
                opacity={opacity}
                // Hidden layers keep their aggregation results
                visible={opacity > 0}
                // Layers are pickable at any opacity, so only pick the dominant band
                pickable={opacity >= 0.5}
                // Flat bands are drawn in order, finer on top
                parameters={{depthCompare: 'always'}}
              />
            );
          })}
        <ScatterplotLayer
          id="trees"
          // Source fields: LIBELLEFRANCAIS;CIRCONFERENCE(CM);LATITUDE;LONGITUDE
          // Sample row: Platane;0.0;48.9029892;2.4097097
          data={DATA_URL}
          loaders={LOADERS}
          query={`\
          SELECT
            ARRAY[LONGITUDE, LATITUDE, 0] AS position,
            LATITUDE AS latitude,
            "CIRCONFERENCE(CM)" AS circumference,
            LIBELLEFRANCAIS
          WHERE LONGITUDE IS NOT NULL AND LATITUDE IS NOT NULL
        `}
          getPosition={{sql: 'position'}}
          onDataLoad={onTreesLoaded}
          radiusUnits="pixels"
          getRadius={1}
          radiusScale={interpolateZoom(zoom, [
            [16, 2],
            [20, 6]
          ])}
          getFillColor={TREE_COLOR}
          opacity={treeOpacity}
          visible={treeOpacity > 0}
          pickable={treeOpacity >= 0.5}
          parameters={{depthCompare: 'always'}}
        />
      </DeckGL>
    </MapLibre>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
