// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global document */
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map} from 'react-map-gl/maplibre';
import {BASEMAP} from '@deck.gl/carto';
import {DeckGL} from '@deck.gl/react/maplibre';
import {TileLayer} from '@deck.gl/react/geo-layers';
import {H3HexagonLayer, QuadkeyLayer} from '@deck.gl/geo-layers';
import H3Tileset2D from './h3-tileset-2d';
import QuadkeyTileset2D from './quadkey-tileset-2d';
import 'maplibre-gl/dist/maplibre-gl.css';

/** The map's starting camera. */
const INITIAL_VIEW_STATE = {longitude: -73.95643, latitude: 40.8039, zoom: 4};

/** Fills the window. The map is the app's root element, so it needs its own size. */
const MAP_SIZE = {width: '100vw', height: '100vh'};

// TODO: reference master
const DATA_URI =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/90664726007d455bfe04ccfd5eb723e3b7c237c2/test-data/';

/**
 * Renders a tile's H3 cells.
 * @param props The sub layer props from `TileLayer`.
 */
function renderH3SubLayers(props) {
  const {data} = props;
  const {index} = props.tile;
  if (!data || !data.length) return null;

  return new H3HexagonLayer(props, {
    centerHexagon: index,
    highPrecision: true,

    getHexagon: d => d.spatial_index,
    getFillColor: d => [(d.temp - 14) * 28, 90 - d.temp * 3, (25 - d.temp) * 16],
    getElevation: d => d.temp - 14,
    extruded: true,
    elevationScale: 50000
  });
}

/**
 * Renders a tile's quadkey cells.
 * @param props The sub layer props from `TileLayer`.
 */
function renderQuadkeySubLayers(props) {
  return new QuadkeyLayer(props, {
    getQuadkey: d => d.spatial_index,
    getFillColor: d => [(d.value - 12) * 25, d.value * 8, 79],
    getElevation: d => d.value - 12,
    extruded: true,
    elevationScale: 10000
  });
}

/** Two `TileLayer`s with custom tilesets, indexed by H3 cell and by quadkey, over a base map. */
function Root() {
  /** The map, once it has mounted, for `DeckGL` to attach to. */
  const [map, setMap] = useState(null);

  return (
    <Map
      ref={setMap}
      mapStyle={BASEMAP.VOYAGER}
      initialViewState={INITIAL_VIEW_STATE}
      style={MAP_SIZE}
    >
      <DeckGL map={map}>
        <TileLayer
          id="h3-tile-layer"
          // Overrides to work with h3
          TilesetClass={H3Tileset2D}
          data={`${DATA_URI}/h3/{h3}.json`}
          minZoom={4}
          maxZoom={6}
          renderSubLayers={renderH3SubLayers}
        />
        <TileLayer
          id="quadkey-tile-layer"
          // Overrides to work with quadkeys
          TilesetClass={QuadkeyTileset2D}
          data={`${DATA_URI}/quadkey/{q}.json`}
          // Limit to available test data
          minZoom={4}
          maxZoom={5}
          extent={[-112.5, 21.943045533438177, -90, 40.97989806962013]}
          renderSubLayers={renderQuadkeySubLayers}
        />
      </DeckGL>
    </Map>
  );
}

const container = document.body.appendChild(document.createElement('div'));
createRoot(container).render(<Root />);
