// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {GeoParquetLoader} from '@loaders.gl/tables/parquet';
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import {LoadingWidget} from '@deck.gl/react/widgets';
import '@deck.gl/widgets/stylesheet.css';
import type {Device} from '@luma.gl/core';
import {GeoJsonLayer, PolygonLayer} from '@deck.gl/react/layers';
import {LightingEffect, AmbientLight, _SunLight as SunLight} from '@deck.gl/core';
import {scaleThreshold} from 'd3-scale';

import type {Color, Position, PickingInfo, MapViewState} from '@deck.gl/core';
import type {Feature, Geometry} from 'geojson';

// Source data GeoJSON
const DATA_URL =
  'https://media.githubusercontent.com/media/visgl/deck.gl-data/886cf5ab469bba3816aa5a32d4454835e0ce5951/examples/geojson/vancouver-blocks.parquet'; // eslint-disable-line

export const COLOR_SCALE = scaleThreshold<number, Color>()
  .domain([-0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2])
  .range([
    [65, 182, 196],
    [127, 205, 187],
    [199, 233, 180],
    [237, 248, 177],
    // zero
    [255, 255, 204],
    [255, 237, 160],
    [254, 217, 118],
    [254, 178, 76],
    [253, 141, 60],
    [252, 78, 42],
    [227, 26, 28],
    [189, 0, 38],
    [128, 0, 38]
  ]);

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  latitude: 49.254,
  longitude: -123.13,
  zoom: 11,
  pitch: 45,
  bearing: 0
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';

const ambientLight = new AmbientLight({
  color: [255, 255, 255],
  intensity: 1.0
});

const dirLight = new SunLight({
  timestamp: Date.UTC(2019, 7, 1, 22),
  color: [255, 255, 255],
  intensity: 1.0,
  _shadow: true
});

const landCover: Position[][] = [
  [
    [-123.0, 49.196],
    [-123.0, 49.324],
    [-123.306, 49.324],
    [-123.306, 49.196]
  ]
];

type BlockProperties = {
  valuePerParcel: number;
  valuePerSqm: number;
  growth: number;
};

function getTooltip({object}: PickingInfo<Feature<Geometry, BlockProperties>>) {
  return (
    object && {
      html: `\
  <div><b>Average Property Value</b></div>
  <div>${object.properties.valuePerParcel} / parcel</div>
  <div>${object.properties.valuePerSqm} / m<sup>2</sup></div>
  <div><b>Growth</b></div>
  <div>${Math.round(object.properties.growth * 100)}%</div>
  `
    }
  );
}

export default function App({
  device,
  data = DATA_URL,
  mapStyle = MAP_STYLE,
  onDataLoad
}: {
  device?: Device;
  data?: string | Feature<Geometry, BlockProperties>[];
  mapStyle?: string;
  /** Reports loaded geometry counts to the website controls. */
  onDataLoad?: (stats: {count: number; vertexCount: number}) => void;
}) {
  const [map, setMap] = useState<MapRef | null>(null);
  const [effects] = useState(() => {
    const lightingEffect = new LightingEffect({ambientLight, dirLight});
    lightingEffect.shadowColor = [0, 0, 0, 0.5];
    return [lightingEffect];
  });

  return (
    <Map
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      maxZoom={16}
      style={MAP_CONTAINER_STYLE}
    >
      <DeckGL
        map={map}
        device={device}
        // The effect's shadowColor is a field, not a prop, so the instance goes in the prop.
        effects={effects}
        getTooltip={getTooltip}
      >
        <LoadingWidget />
        {/* only needed when using shadows - a plane for shadows to drop on */}
        <PolygonLayer<Position[]>
          id="ground"
          data={landCover}
          stroked={false}
          getPolygon={f => f}
          getFillColor={[0, 0, 0, 0]}
        />
        <GeoJsonLayer<BlockProperties>
          id="geojson"
          data={data}
          loaders={[GeoParquetLoader]}
          loadOptions={{parquet: {shape: 'geojson-table'}}}
          onDataLoad={loaded => {
            const features = Array.isArray(loaded) ? loaded : loaded.features;
            onDataLoad?.({
              count: features.length,
              vertexCount: features.reduce(
                (sum, feature) => sum + feature.geometry.coordinates[0].length - 1,
                0
              )
            });
          }}
          opacity={0.8}
          stroked={false}
          filled={true}
          extruded={true}
          wireframe={true}
          getElevation={f => Math.sqrt(f.properties.valuePerSqm) * 10}
          getFillColor={f => COLOR_SCALE(f.properties.growth)}
          getLineColor={[255, 255, 255]}
          pickable={true}
        />
      </DeckGL>
    </Map>
  );
}

/** Mounts the standalone example. */
export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
