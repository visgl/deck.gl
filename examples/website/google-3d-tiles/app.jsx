// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState, useMemo, useCallback} from 'react';
import {scaleLinear} from 'd3-scale';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {MapView, _GlobeView as GlobeView, TerrainController} from '@deck.gl/core';
import {GeoJsonLayer} from '@deck.gl/layers';
import {Tile3DLayer} from '@deck.gl/geo-layers';
import {DataFilterExtension, _TerrainExtension as TerrainExtension} from '@deck.gl/extensions';

const GOOGLE_MAPS_API_KEY = process.env.GoogleMapsAPIKey; // eslint-disable-line
const TILESET_URL = 'https://tile.googleapis.com/v1/3dtiles/root.json';

export const COLORS = [
  [254, 235, 226],
  [251, 180, 185],
  [247, 104, 161],
  [197, 27, 138],
  [122, 1, 119]
];

const colorScale = scaleLinear().clamp(true).domain([0, 50, 100, 200, 300]).range(COLORS);

const INITIAL_VIEW_STATE = {
  latitude: 50.089,
  longitude: 14.42,
  zoom: 16,
  minZoom: 0,
  maxZoom: 24,
  bearing: 0,
  pitch: 0
};

const BUILDING_DATA =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/google-3d-tiles/buildings.geojson';

function getTooltip({object}) {
  return (
    object?.properties && {
      html: `\
    <div><b>Distance to nearest tree</b></div>
    <div>${object.properties.distance_to_nearest_tree}</div>
    `
    }
  );
}

/**
 * @param {{
 *   device?: import('@luma.gl/core').Device,
 *   data?: string,
 *   distance?: number,
 *   opacity?: number,
 *   globeView?: boolean
 * }} props
 */
export default function App({
  device,
  data = TILESET_URL,
  distance = 0,
  opacity = 0.2,
  globeView = false
}) {
  const [credits, setCredits] = useState('');
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);
  const onViewStateChange = useCallback(({viewState: vs}) => setViewState(vs), []);

  const onTraversalComplete = selectedTiles => {
    const uniqueCredits = new Set();
    selectedTiles.forEach(tile => {
      // Depending on the loaders.gl version, glTF metadata is either post-processed
      // (`gltf.asset`) or left in the raw JSON (`gltf.json.asset`). Skip tiles without it.
      const gltf = tile.content?.gltf;
      const copyright = (gltf?.asset ?? gltf?.json?.asset)?.copyright;
      if (copyright) {
        copyright.split(';').forEach(uniqueCredits.add, uniqueCredits);
      }
    });
    setCredits([...uniqueCredits].join('; '));
    return selectedTiles;
  };

  const layers = [
    new Tile3DLayer({
      id: 'google-3d-tiles',
      data: TILESET_URL,
      loadOptions: {
        fetch: {headers: {'X-GOOG-API-KEY': GOOGLE_MAPS_API_KEY}},
        tileset: {
          maximumScreenSpaceError: 20,
          maximumMemoryUsage: 512,
          memoryAdjustedScreenSpaceError: true,
          onTraversalComplete
        }
      },
      pickable: '3d',
      operation: 'terrain+draw'
    }),
    new GeoJsonLayer({
      id: 'buildings',
      data: BUILDING_DATA,
      extensions: [new DataFilterExtension({filterSize: 1}), new TerrainExtension()],
      stroked: false,
      filled: true,
      getFillColor: ({properties}) => colorScale(properties.distance_to_nearest_tree),
      opacity,
      getFilterValue: f => f.properties.distance_to_nearest_tree,
      filterRange: [distance, 500],
      pickable: true
    })
  ];

  const view = useMemo(
    () =>
      globeView
        ? new GlobeView({id: 'view', controller: true, minimumElevation: -500})
        : new MapView({
            id: 'view',
            // Photogrammetry heights can be negative relative to the WGS84 ellipsoid.
            minimumElevation: -500,
            controller: {type: TerrainController, touchRotate: true, inertia: 500}
          }),
    [globeView]
  );

  return (
    <div>
      <DeckGL
        device={device}
        key={globeView ? 'globe' : 'map'}
        style={{backgroundColor: '#061714'}}
        views={view}
        viewState={viewState}
        onViewStateChange={onViewStateChange}
        layers={layers}
        getTooltip={getTooltip}
      />
      <div
        style={{position: 'absolute', left: '8px', bottom: '4px', color: 'white', fontSize: '10px'}}
      >
        {credits}
      </div>
    </div>
  );
}

export function renderToDOM(container) {
  createRoot(container).render(<App />);
}
