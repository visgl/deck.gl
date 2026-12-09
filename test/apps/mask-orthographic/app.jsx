// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {OrthographicView} from '@deck.gl/react/core';
import {SolidPolygonLayer} from '@deck.gl/react/layers';
import {MaskExtension} from '@deck.gl/extensions';

/** The starting camera. */
const INITIAL_VIEW_STATE = {
  target: [0, 0, 0],
  zoom: 0
};

/** The mask: a tall, narrow rectangle. */
const MASK_POLYGONS = [
  [
    [-20, -200],
    [-20, 200],
    [20, 200],
    [20, -200]
  ]
];

/** The masked layer's data: a square. */
const SQUARE_POLYGONS = [
  [
    [-100, -100],
    [-100, 100],
    [100, 100],
    [100, -100]
  ]
];

/** Extensions of the masked layer. One array, so the layer is not rebuilt on every render. */
const MASK_EXTENSIONS = [new MaskExtension()];

/** A square clipped by a mask layer, in an orthographic view. */
export function App() {
  /** Whether the mask clips the square. */
  const [maskEnabled, setMaskEnabled] = useState(true);
  /** Whether the layers render at all. */
  const [showLayers, setShowLayers] = useState(true);

  return (
    <>
      <DeckGL initialViewState={INITIAL_VIEW_STATE} controller={true}>
        <OrthographicView />
        {showLayers && (
          <SolidPolygonLayer
            id="mask"
            operation="mask"
            coordinateSystem="cartesian"
            data={MASK_POLYGONS}
            getPolygon={f => f}
            getFillColor={[0, 255, 0]}
          />
        )}
        {showLayers && (
          <SolidPolygonLayer
            id="square"
            extensions={MASK_EXTENSIONS}
            maskId={maskEnabled && 'mask'}
            coordinateSystem="cartesian"
            data={SQUARE_POLYGONS}
            getPolygon={f => f}
            getFillColor={[255, 0, 0]}
          />
        )}
      </DeckGL>
      <div style={{position: 'absolute', background: 'white', padding: 10}}>
        <label>
          <input
            type="checkbox"
            checked={maskEnabled}
            onChange={() => setMaskEnabled(!maskEnabled)}
          />
          Use mask
        </label>
        <label>
          <input type="checkbox" checked={showLayers} onChange={() => setShowLayers(!showLayers)} />
          Show layers
        </label>
      </div>
    </>
  );
}

/* global document */
const container = document.getElementById('app');
createRoot(container).render(<App />);
