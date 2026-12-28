// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global document */
import React, {useCallback, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL, Html} from '@deck.gl/react';
import {MVTLayer} from '@deck.gl/react/geo-layers';

/** The starting camera. */
const INITIAL_VIEW_STATE = {
  bearing: 0,
  pitch: 0,
  longitude: -122.45,
  latitude: 37.78,
  zoom: 12
};

/** Styles of the vector tile features. */
const MAP_LAYER_STYLES = {
  maxZoom: 14,

  getFillColor: f => {
    switch (f.properties.layerName) {
      case 'poi':
        return [255, 0, 0];
      case 'water':
        return [120, 150, 180];
      case 'building':
        return [218, 218, 218];
      default:
        return [240, 240, 240];
    }
  },

  getLineWidth: 1,
  lineWidthUnits: 'pixels',
  getLineColor: [192, 192, 192],

  getPointRadius: 4,
  pointRadiusUnits: 'pixels'
};

/** Renders Mapbox vector tiles, and shows the properties of the feature that was clicked. */
function Root() {
  /** The feature that was clicked last, if any. */
  const [clickedItem, setClickedItem] = useState(null);
  /** Keeps the clicked feature. A click on the background clears it. */
  const onClick = useCallback(info => setClickedItem(info.object), []);

  return (
    <DeckGL initialViewState={INITIAL_VIEW_STATE} controller={true} onClick={onClick}>
      <MVTLayer
        {...MAP_LAYER_STYLES}
        id="mvt-layer"
        data="https://tiles-a.basemaps.cartocdn.com/vectortiles/carto.streets/v1/{z}/{x}/{y}.mvt"
        onClick={onClick}
        pickable={true}
        autoHighlight={true}
        binary={true}
      />
      {clickedItem?.properties && (
        <Html>
          <div className="clicked-info">
            id: {clickedItem.id} {JSON.stringify(clickedItem.properties)}
          </div>
        </Html>
      )}
    </DeckGL>
  );
}

const container = document.body.appendChild(document.createElement('div'));
createRoot(container).render(<Root />);
