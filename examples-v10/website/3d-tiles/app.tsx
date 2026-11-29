// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {DeckGL} from '@deck.gl/react/maplibre';
import type {Device} from '@luma.gl/core';
import {Tile3DLayer} from '@deck.gl/react/geo-layers';
import {
  resolveCesiumIonTileset,
  type CesiumIonTilesetMetadata
} from '@loaders.gl/tiles-3d/3d-tiles';

import type {MapViewState} from '@deck.gl/core';
import type {Tileset3D} from '@loaders.gl/tiles-3d/tileset';

const ION_ASSET_ID = 43978;
const ION_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI4OGMyMDVmMS0zNjIyLTRkMDQtYTQ2MS05YmQ3MTc5ZDJhOTAiLCJpZCI6MjYxMzMsImlhdCI6MTc3NjA4NzkxNX0.wfqN4Vu94UsALYDIunRGWO8wKFYMoe67ooozJwDAo-c';

/** Fills the container, as the `/legacy` `DeckGL` root did. */
const MAP_CONTAINER_STYLE = {position: 'absolute', width: '100%', height: '100%'} as const;

const INITIAL_VIEW_STATE: MapViewState = {
  latitude: 40,
  longitude: -75,
  pitch: 45,
  bearing: 0,
  zoom: 17
};

export default function App({
  device,
  mapStyle = 'https://tiles.openfreemap.org/styles/dark',
  updateAttributions
}: {
  device?: Device;
  mapStyle?: string;
  updateAttributions?: (attributions: any) => void;
}) {
  const [map, setMap] = useState<MapRef | null>(null);
  const [ionTileset, setIonTileset] = useState<CesiumIonTilesetMetadata | null>(null);

  useEffect(() => {
    // Resolves the tileset url of the ion asset and a credential for its endpoint
    resolveCesiumIonTileset(ION_TOKEN, ION_ASSET_ID).then(setIonTileset, console.error);
  }, []);

  const onTilesetLoad = (tileset: Tileset3D) => {
    // Recenter view to cover the new tileset. The map owns the camera, so move it directly.
    const {cartographicCenter, zoom} = tileset;
    map?.jumpTo({
      center: [cartographicCenter[0], cartographicCenter[1]],
      zoom,
      pitch: INITIAL_VIEW_STATE.pitch,
      bearing: INITIAL_VIEW_STATE.bearing
    });

    if (updateAttributions) {
      updateAttributions(tileset.credits && tileset.credits.attributions);
    }
  };

  return (
    <Map
      ref={setMap}
      reuseMaps
      mapStyle={mapStyle}
      initialViewState={INITIAL_VIEW_STATE}
      maxZoom={30}
      minZoom={2}
      maxPitch={60}
      style={MAP_CONTAINER_STYLE}
    >
      <DeckGL map={map} device={device}>
        {ionTileset && (
          <Tile3DLayer
            id="tile-3d-layer"
            pointSize={2}
            data={ionTileset.url}
            loadOptions={{core: {credentials: ionTileset.credentials}}}
            onTilesetLoad={onTilesetLoad}
          />
        )}
      </DeckGL>
    </Map>
  );
}

export function renderToDOM(container: HTMLDivElement) {
  createRoot(container).render(<App />);
}
