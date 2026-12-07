// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map} from 'react-map-gl/maplibre';
import {DeckGL, Html} from '@deck.gl/react';
import {MapView} from '@deck.gl/react/core';
import {PolygonLayer} from '@deck.gl/react/layers';
import {TripsLayer} from '@deck.gl/react/geo-layers';
import 'maplibre-gl/dist/maplibre-gl.css';

/** The trips and buildings data. */
const DATA_URL = {
  BUILDINGS:
    'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/trips/buildings.json', // eslint-disable-line
  TRIPS: 'https://raw.githubusercontent.com/visgl/deck.gl-data/master/examples/trips/trips.json' // eslint-disable-line
};

/** Style of the main view's base map. */
const DARK = 'https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json';
/** Style of the minimap's base map. */
const LIGHT = 'https://basemaps.cartocdn.com/gl/positron-nolabels-gl-style/style.json';

/** Controller of the minimap: pan only, at a fixed zoom. */
const MINIMAP_CONTROLLER = {maxZoom: 11, minZoom: 11, dragRotate: false, keyboard: false};

/** The starting camera of each view. */
const INITIAL_VIEW_STATE = {
  main: {longitude: -74.01, latitude: 40.705, zoom: 15, pitch: 45, bearing: 0},
  minimap: {longitude: -74.01, latitude: 40.705, zoom: 11, pitch: 0, bearing: 0}
};

/** Fills the `<Html>` element, which has the view's size. */
const MAP_SIZE = {width: '100%', height: '100%'};

/**
 * Returns the current time of the trips animation, updated every frame.
 * @param loopLength Length of the loop, in the data's timestamp unit.
 * @param animationSpeed Timestamp units per second.
 */
function useAnimationTime(loopLength, animationSpeed) {
  /** The animation time, in the data's timestamp unit. */
  const [time, setTime] = useState(0);
  useEffect(() => {
    /** The pending animation frame, to cancel on cleanup. */
    let frame;
    /** Sets the time from the clock and schedules the next frame. */
    const animate = () => {
      /** Length of one loop, in seconds. */
      const loopTime = loopLength / animationSpeed;
      setTime((((Date.now() / 1000) % loopTime) / loopTime) * loopLength);
      frame = window.requestAnimationFrame(animate);
    };
    animate();
    return () => window.cancelAnimationFrame(frame);
  }, [loopLength, animationSpeed]);
  return time;
}

/**
 * A main view and a minimap, each over its own base map, with deck.gl owning the camera. Panning
 * either view moves the other's center.
 */
export function App({
  buildings = DATA_URL.BUILDINGS,
  trips = DATA_URL.TRIPS,
  trailLength = 180,
  loopLength = 1800,
  animationSpeed = 30
}) {
  /** The camera of each view. */
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);
  /** The trips animation time. */
  const time = useAnimationTime(loopLength, animationSpeed);

  /** Moves the view that changed, and the other view's center with it. */
  const onViewStateChange = useCallback(({viewState: next, viewId}) => {
    /** The center the other view moves to. */
    const {longitude, latitude} = next;
    setViewState(current =>
      viewId === 'minimap'
        ? {main: {...current.main, longitude, latitude}, minimap: next}
        : {main: next, minimap: {...current.minimap, longitude, latitude}}
    );
  }, []);

  return (
    <DeckGL viewState={viewState} onViewStateChange={onViewStateChange}>
      <MapView id="main" controller />
      {/* Overlaid on the main view, so it clears the background */}
      <MapView
        id="minimap"
        x="65%"
        y="5%"
        width="30%"
        height="30%"
        clear
        controller={MINIMAP_CONTROLLER}
      />

      <Html behind viewId="main">
        {mainViewState => (
          <Map viewState={mainViewState} mapStyle={DARK} interactive={false} style={MAP_SIZE} />
        )}
      </Html>
      <Html behind viewId="minimap">
        {minimapViewState => (
          <Map
            viewState={minimapViewState}
            mapStyle={LIGHT}
            interactive={false}
            attributionControl={false}
            style={MAP_SIZE}
          />
        )}
      </Html>

      <TripsLayer
        id="trips"
        data={trips}
        // Each point is [longitude, latitude, timestamp]
        getPath={d => d.segments.map(p => [p[0], p[1]])}
        getTimestamps={d => d.segments.map(p => p[2])}
        getColor={[253, 128, 93]}
        getWidth={5}
        widthMinPixels={2}
        trailLength={trailLength}
        currentTime={time}
      />
      <PolygonLayer
        id="buildings"
        data={buildings}
        extruded
        wireframe={false}
        opacity={1}
        getPolygon={f => f.polygon}
        getElevation={f => f.height}
        getFillColor={[74, 80, 87]}
      />
    </DeckGL>
  );
}

/* global document */
/** The element the app renders into. */
const container = document.body.appendChild(document.createElement('div'));
container.style.cssText = 'position: relative; width: 100vw; height: 100vh;';
createRoot(container).render(<App />);
