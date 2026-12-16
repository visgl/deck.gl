// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core';
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import {I3SLoader} from '@loaders.gl/tiles-3d/i3s';
import {Tile3DLayer} from '@deck.gl/react/geo-layers';

const TILESET_URL =
  'https://tiles.arcgis.com/tiles/z2tnIkrLQ2BRzr6P/arcgis/rest/services/SanFrancisco_Bldgs/SceneServer/layers/0';

const INITIAL_VIEW_STATE = {
  latitude: 37.78,
  longitude: -122.4,
  zoom: 15.5,
  pitch: 30
};

/** Inputs supplied when embedding the example. */
type AppProps = {device?: Device; data?: string; mapStyle?: string};

export default function App({
  device,
  data = TILESET_URL,
  mapStyle = 'https://tiles.openfreemap.org/styles/dark'
}: AppProps) {
  /** The MapLibre map, once react-map-gl has created it. */
  const [map, setMap] = useState<MapRef | null>(null);

  return (
    <Map
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      maxZoom={20}
      minZoom={14}
      style={{backgroundColor: '#061714'}}
    >
      <DeckGL map={map} device={device}>
        <Tile3DLayer
          id="tile-3d-layer"
          data={data}
          loaders={[I3SLoader]}
          loadOptions={{
            // v9 TODO use compressed textures again
            i3s: {useCompressedTextures: false}
          }}
        />
      </DeckGL>
    </Map>
  );
}

export function renderToDOM(container: HTMLElement) {
  createRoot(container).render(<App />);
}
