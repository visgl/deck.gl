// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {GeoParquetLoader} from '@loaders.gl/tables/parquet';
import React, {useState, useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {Map as MapLibre, type MapRef} from 'react-map-gl/maplibre';
import {createLayerComponent} from '@deck.gl/react';
import {DeckGL} from '@deck.gl/react/maplibre';
import {LoadingWidget, _LegendWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';
import type {Table} from 'apache-arrow';
import type {Device} from '@luma.gl/core';
import {isArrowTable} from '@math.gl/core/arrow';
import {ArcLayer} from '@deck.gl/react/layers';
import {GeoArrowLayer as DeckGeoArrowLayer} from '@deck.gl/proposals/layers';
import {queryArrowSQLWithMetadata} from '@math.gl/sql/query';
import {VISUALIZATION_FUNCTIONS} from '@math.gl/sql/scales';

import type {Color, PickingInfo, MapViewState} from '@deck.gl/core';

// Full website geometry in GeoParquet; properties retain their original names.
const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/2b883c56c632778b5cdff76ccc8bbcdef7fa822b/examples/arc/counties.parquet'; // eslint-disable-line

const inFlowColors: Color[] = [
  [255, 255, 204],
  [199, 233, 180],
  [127, 205, 187],
  [65, 182, 196],
  [29, 145, 192],
  [34, 94, 168],
  [12, 44, 132]
];

const outFlowColors: Color[] = [
  [255, 255, 178],
  [254, 217, 118],
  [254, 178, 76],
  [253, 141, 60],
  [252, 78, 42],
  [227, 26, 28],
  [177, 0, 38]
];

/** JSX component for the proposed `GeoArrowLayer`. */
const GeoArrowLayer = createLayerComponent(DeckGeoArrowLayer);

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: -100,
  latitude: 40.7,
  zoom: 3,
  pitch: 30,
  bearing: 30
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';

type County = {
  /** county name */
  name: string;
  /** county index -> net flow */
  flows: Record<string, number>;
  /** geographical centroid */
  centroid: Iterable<number>;
};

/** Uses the same magnitude domain for both directions. */
function flowScale(colors: Color[]): string {
  const palette = colors.map(color =>
    color
      .slice(0, 3)
      .map(channel => channel.toString(16).padStart(2, '0'))
      .join('')
  );
  return `SCALE_QUANTILE(CASE WHEN f.value < 0 THEN -f.value ELSE f.value END, 7, PALETTE(${palette.map(color => `'#${color}'`).join(', ')}))`;
}

/** SQL quantile scale for the net gain palette. */

const IN_FLOW_SCALE = flowScale(inFlowColors);
/** SQL quantile scale for the net loss palette. */

const OUT_FLOW_SCALE = flowScale(outFlowColors);

function getTooltip({object}: PickingInfo<County>) {
  return object && object.name;
}

/* eslint-disable react/no-deprecated */
export default function App({
  device,
  data = DATA_URL,
  strokeWidth = 1,
  mapStyle = MAP_STYLE,
  onSelectCounty,
  onDataLoad,
  onArcDataLoad
}: {
  device?: Device;
  data?: string | Table;
  strokeWidth?: number;
  mapStyle?: string;
  onSelectCounty?: (county: County) => void;
  /** Reports the loaded county count to the website controls. */
  onDataLoad?: (stats: {count: number}) => void;
  /** Reports the number of arcs for the current county. */
  onArcDataLoad?: (count: number) => void;
}) {
  const [map, setMap] = useState<MapRef | null>(null);
  /** Index of the county selected by picking. */
  const [selectedCounty, selectCounty] = useState<number>();

  /** County table supplied by the geometry layer after loading. */
  const [loadedCounties, setLoadedCounties] = useState<Table>();
  /** County table used for the migration destination lookup. */
  const counties = typeof data === 'string' ? loadedCounties : data;
  /** Index of Los Angeles, or the first row when absent. */
  const defaultCounty = useMemo(() => {
    /** County names in source row order. */
    const names = counties?.getChild('name');
    return Math.max(0, names ? [...names].indexOf('Los Angeles, CA') : -1);
  }, [counties]);
  const arcs = useMemo(() => {
    const index = selectedCounty ?? defaultCounty;
    if (!counties || !counties.getChild('flows')?.get(index)?.size) {
      return null;
    }
    return queryArrowSQLWithMetadata(
      `\
        SELECT s.centroid::ARRAY[3] AS origin, c.centroid::ARRAY[3] AS target,
          CASE WHEN f.value > 0 THEN ${IN_FLOW_SCALE} ELSE ${OUT_FLOW_SCALE} END AS source_color,
          CASE WHEN f.value > 0 THEN ${OUT_FLOW_SCALE} ELSE ${IN_FLOW_SCALE} END AS target_color
        FROM selected s
        CROSS JOIN UNNEST(s.flows) AS f(destination, value)
        JOIN counties c ON f.destination = c.county_id`,
      new Map([
        ['selected', counties.select(['centroid', 'flows']).slice(index, index + 1)],
        ['counties', counties]
      ]),
      {functions: VISUALIZATION_FUNCTIONS}
    );
  }, [counties, selectedCounty, defaultCounty]);

  const [gain, loss] = arcs?.columnMetadata.source_color ?? [];

  return (
    <MapLibre
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      maxZoom={15}
      style={MAP_CONTAINER_STYLE}
    >
      <DeckGL map={map} device={device} getTooltip={getTooltip}>
        <LoadingWidget />
        <_LegendWidget
          placement="top-left"
          scales={gain && loss ? {'Net gain': gain.scale, 'Net loss': loss.scale} : {}}
        />
        <GeoArrowLayer
          id="counties"
          data={data}
          loaders={[GeoParquetLoader]}
          onDataLoad={table => {
            if (isArrowTable(table)) {
              setLoadedCounties(table);
              selectCounty(undefined);
              onDataLoad?.({count: table.numRows});
            }
          }}
          getFillColor={[0, 0, 0, 0]}
          onClick={({object, index}) => {
            if (object) {
              selectCounty(index);
              onSelectCounty?.(object);
            }
          }}
          pickable={true}
        />
        <ArcLayer
          id="arc"
          data={arcs?.table ?? null}
          onDataLoad={table => {
            onArcDataLoad?.(isArrowTable(table) ? table.numRows : 0);
          }}
          getSourcePosition={{sql: 'origin'}}
          getTargetPosition={{sql: 'target'}}
          getSourceColor={{sql: 'source_color'}}
          getTargetColor={{sql: 'target_color'}}
          getWidth={strokeWidth}
        />
      </DeckGL>
    </MapLibre>
  );
}

/** Mounts the standalone example. */
export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
