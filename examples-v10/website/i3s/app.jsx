// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import {I3SLoader} from '@loaders.gl/tiles-3d/i3s';
import {Tile3DLayer} from '@deck.gl/react/geo-layers';

const TILESET_URL =
  'https://tiles.arcgis.com/tiles/z2tnIkrLQ2BRzr6P/arcgis/rest/services/SanFrancisco_Bldgs/SceneServer/layers/0';

/**
 * Fills the container, as the `/legacy` `DeckGL` root did, with the dark color it showed behind
 * the map while tiles load.
 */
const MAP_CONTAINER_STYLE = {
  position: 'absolute',
  width: '100%',
  height: '100%',
  backgroundColor: '#061714'
};

const INITIAL_VIEW_STATE = {
  latitude: 37.78,
  longitude: -122.4,
  zoom: 15.5,
  pitch: 30,
  bearing: 0
};

/**
 * @param {{
 *   device?: import('@luma.gl/core').Device,
 *   data?: string,
 *   mapStyle?: string
 * }} props
 */
export default function App({
  device,
  data = TILESET_URL,
  mapStyle = 'https://tiles.openfreemap.org/styles/dark'
}) {
  const [map, setMap] = useState(
    /** @type {import('react-map-gl/maplibre').MapRef | null} */ (null)
  );

  return (
    <div>
      <Map
        ref={setMap}
        reuseMaps
        mapStyle={mapStyle}
        initialViewState={INITIAL_VIEW_STATE}
        maxZoom={20}
        minZoom={14}
        style={MAP_CONTAINER_STYLE}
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
    </div>
  );
}

export function renderToDOM(container) {
  createRoot(container).render(<App />);
}
