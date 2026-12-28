// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import {Map} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import {
  GeohashLayer,
  H3HexagonLayer,
  QuadkeyLayer,
  S2Layer,
  A5Layer
} from '@deck.gl/react/geo-layers';
import type {H3HexagonLayerProps} from '@deck.gl/geo-layers';
import type {Device} from '@luma.gl/core';
import type {GlobeViewState} from '@deck.gl/core';
import {getLandcoverQuery, LANDCOVER_LEGEND} from './landcover-palette';

import {createRoot} from 'react-dom/client';
import {CSVLoader} from '@loaders.gl/tables/csv';

const INITIAL_VIEW_STATE: GlobeViewState = {longitude: 0, latitude: 0, zoom: 2};
type GridSystem = 'a5' | 'geohash' | 'h3' | 's2' | 'quadkey';

const DATA_URL = 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/website/';
/** Cell and land-cover class read from a grid CSV row. */
type GridCell = {
  /** Grid cell identifier, including any leading zeros. */
  id: string;
  /** Index into the land-cover palette, read as text. */
  value: string;
};

/** Uses the legend as the single source of colors for the SQL accessor. */
const LANDCOVER_COLOR = `CASE
  ${LANDCOVER_LEGEND.map(
    ({color}, index) => `WHEN value = '${index}' THEN ARRAY_UINT8(${color.join(', ')}, 255)`
  ).join('\n  ')}
  ELSE ARRAY_UINT8(0, 0, 0, 255) END`;

const GRID_DATA_FILES: Record<GridSystem, string> = {
  a5: 'landcover-a5v1.csv',
  geohash: 'landcover-geohash.csv',
  h3: 'landcover-h3.csv',
  quadkey: 'landcover-quadkey.csv',
  s2: 'landcover-s2.csv'
};

export default function App({
  device,
  gridSystem,
  landcoverLegend
}: {
  device?: Device;
  gridSystem: GridSystem;
  landcoverLegend?: typeof LANDCOVER_LEGEND;
}) {
  const isWebGPU = device?.type === 'webgpu';
  const [loaded, setLoaded] = useState<GridSystem[]>([gridSystem]);
  if (!loaded.includes(gridSystem)) {
    setLoaded([...loaded, gridSystem]);
  }

  /** Filters grid rows by the currently selected legend categories. */
  const query = getLandcoverQuery(landcoverLegend ?? LANDCOVER_LEGEND);

  const commonLayerProps = {
    opacity: 0.8,
    filled: true,
    getFillColor: {sql: LANDCOVER_COLOR},
    extruded: true,
    getElevation: 50000,
    beforeId: 'waterway_line_label',
    loaders: [CSVLoader],
    loadOptions: {csv: {dynamicTyping: false}},
    query
  } as Omit<H3HexagonLayerProps<GridCell>, 'data' | 'id'> & {beforeId: string};

  return (
    <div
      style={{
        position: 'absolute',
        height: '100%',
        width: '100%',
        top: 0,
        left: 0,
        background: 'linear-gradient(0, #000, #223)'
      }}
    >
      <Map
        reuseMaps
        projection="globe"
        // On WebGPU the deck canvas is overlaid in a MapLibre control slot, which is stacked above
        // the website's info panel unless the map is a stacking context of its own
        style={{isolation: 'isolate'}}
        id="map"
        initialViewState={INITIAL_VIEW_STATE}
        mapStyle="https://tiles.openfreemap.org/styles/positron"
        dragRotate={false}
        maxPitch={0}
      >
        <DeckGL key={device?.type} device={device} interleaved={!isWebGPU}>
          {loaded.includes('a5') && (
            <A5Layer<GridCell>
              id="a5-layer"
              // Sample row (id,value): fbba00000000000,15
              data={`${DATA_URL}${GRID_DATA_FILES.a5}`}
              visible={gridSystem === 'a5'}
              getPentagon={{sql: 'id'}}
              {...commonLayerProps}
            />
          )}
          {loaded.includes('geohash') && (
            <GeohashLayer<GridCell>
              id="geohash-layer"
              // Sample row (id,value): 0000,15
              data={`${DATA_URL}${GRID_DATA_FILES.geohash}`}
              visible={gridSystem === 'geohash'}
              getGeohash={{sql: 'id'}}
              {...commonLayerProps}
            />
          )}
          {loaded.includes('h3') && (
            <H3HexagonLayer<GridCell>
              id="h3-layer"
              // Sample row (id,value): 8400011ffffffff,15
              data={`${DATA_URL}${GRID_DATA_FILES.h3}`}
              visible={gridSystem === 'h3'}
              getHexagon={{sql: 'id'}}
              {...commonLayerProps}
            />
          )}
          {loaded.includes('quadkey') && (
            <QuadkeyLayer<GridCell>
              id="quadkey-layer"
              // Sample row (id,value): 011021211,15
              data={`${DATA_URL}${GRID_DATA_FILES.quadkey}`}
              visible={gridSystem === 'quadkey'}
              getQuadkey={{sql: 'id'}}
              {...commonLayerProps}
            />
          )}
          {loaded.includes('s2') && (
            <S2Layer<GridCell>
              id="s2-layer"
              // Sample row (id,value): 00964,9
              data={`${DATA_URL}${GRID_DATA_FILES.s2}`}
              visible={gridSystem === 's2'}
              getS2Token={{sql: 'id'}}
              {...commonLayerProps}
            />
          )}
        </DeckGL>
      </Map>
    </div>
  );
}

export async function renderToDOM(container: HTMLDivElement) {
  const root = createRoot(container);
  root.render(<App gridSystem="h3" />);
}
