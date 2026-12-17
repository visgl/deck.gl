// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global mapkit, window */
import type {Color, MapViewState} from '@deck.gl/core';
import {Deck, WebMercatorViewport} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';

declare global {
  /** Additional state exposed by the dynamically loaded MapKit script. */
  namespace mapkit {
    /** Names of the MapKit libraries that have finished loading. */
    const loadedLibraries: readonly string[];
  }
  /** Browser callback used by the MapKit script to signal readiness. */
  interface Window {
    /** Resolves when the MapKit script invokes its data-callback. */
    initMapKit?: () => void;
  }
}

const DATA_URL =
  'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/scatterplot/manhattan.json'; // eslint-disable-line

const initialViewState = {
  longitude: -74,
  latitude: 40.7,
  zoom: 11,
  maxZoom: 16,
  pitch: 0,
  bearing: 0,
  maxPitch: 0 // Tilt not supported in Apple Maps
};
const maleColor: Color = [0, 128, 255];
const femaleColor: Color = [255, 0, 128];

async function init() {
  await setupMapKitJs();
  const layers = [
    new ScatterplotLayer<[number, number, number]>({
      id: 'scatter-plot',
      data: DATA_URL,
      radiusScale: 30,
      radiusMinPixels: 0.25,
      getPosition: d => [d[0], d[1], 0],
      getFillColor: d => (d[2] === 1 ? maleColor : femaleColor),
      getRadius: 1,
      updateTriggers: {
        getFillColor: [maleColor, femaleColor]
      }
    })
  ];

  const deck = new Deck({canvas: 'deck-canvas', controller: true, initialViewState, layers});

  // Sync deck view state with Apple Maps
  const map = new mapkit.Map('map', viewPropsFromViewState(initialViewState));
  deck.setProps({
    onViewStateChange: ({viewState}) => {
      const {region, rotation} = viewPropsFromViewState(viewState);
      map.setRegionAnimated(region, false);
      map.setRotationAnimated(rotation, false);
    }
  });
}
init();

/**
 * Converts deck.gl viewState into {region, rotation} used for Apple Maps
 */
function viewPropsFromViewState(viewState: MapViewState) {
  const {longitude, latitude, bearing} = viewState;
  const viewport = new WebMercatorViewport({...viewState, bearing: 0});
  const bounds = viewport.getBounds();

  const center = new mapkit.Coordinate(latitude, longitude);
  const span = new mapkit.CoordinateSpan(bounds[3] - bounds[1], bounds[2] - bounds[0]);
  const region = new mapkit.CoordinateRegion(center, span);
  const rotation = -(bearing ?? 0);

  return {region, rotation};
}

/**
 * Wait for MapKit JS to be ready to use
 */
async function setupMapKitJs() {
  // If MapKit JS is not yet loaded...
  if (!window.mapkit || window.mapkit.loadedLibraries.length === 0) {
    // ...await <script>'s data-callback (window.initMapKit).
    await new Promise<void>(resolve => {
      window.initMapKit = resolve;
    });
    // Clean up.
    delete window.initMapKit;
  }
}
