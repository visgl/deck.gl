// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapEvent} from 'react-map-gl/maplibre';
import type {Map as MapLibreMap} from 'maplibre-gl';
import {MapView, WebMercatorViewport} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/react/layers';
import {FullscreenWidget} from '@deck.gl/widgets';
import {DeckGL, Html, useViewportListener} from '@deck.gl/react';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@deck.gl/widgets/stylesheet.css';

/** Style of the main view's base map. */
const DARK = 'https://tiles.openfreemap.org/styles/dark';
/** Style of the minimap's base map. */
const LIGHT = 'https://tiles.openfreemap.org/styles/positron';

/** San Francisco, where the example starts. */
const SF = {longitude: -122.42, latitude: 37.77};
/** The main view's starting camera. */
const INITIAL_VIEW_STATE = {main: {...SF, zoom: 11, pitch: 30, bearing: 0}};

/** The main view, and a minimap in its top-right corner. */
const VIEWS = [
  new MapView({id: 'main', controller: true}),
  new MapView({
    id: 'minimap',
    x: '70%',
    y: '4%',
    width: '26%',
    height: '30%',
    clear: true,
    // Follows the main camera at a fixed zoom, flat
    viewState: {id: 'main', zoom: 8, pitch: 0, bearing: 0}
  })
];

/** A point in the scatterplot. */
type Point = {position: [number, number]};

/** Random points around San Francisco. */
const POINTS: Point[] = Array.from({length: 400}, (_, i) => ({
  position: [
    SF.longitude + Math.cos(i) * 0.08 * Math.random(),
    SF.latitude + Math.sin(i) * 0.06 * Math.random()
  ]
}));

/**
 * A MapLibre map that follows the camera of the enclosing `<Html>`'s view. It moves with `jumpTo`
 * after each frame that changes the view, without re-rendering React.
 */
function BaseMap({mapStyle, attribution = true}: {mapStyle: string; attribution?: boolean}) {
  /** The MapLibre map, once it has loaded. */
  const [map, setMap] = useState<MapLibreMap | null>(null);
  /** The view's size the map was last resized to. */
  const size = useRef('');

  useViewportListener(viewport => {
    if (!map || !(viewport instanceof WebMercatorViewport)) {
      return;
    }
    /** The view's size. Resizing reallocates the map's canvas, so only when this changes. */
    const nextSize = `${viewport.width}x${viewport.height}`;
    if (nextSize !== size.current) {
      size.current = nextSize;
      map.resize();
    }
    const {longitude, latitude, zoom, pitch, bearing} = viewport;
    map.jumpTo({center: [longitude, latitude], zoom, pitch, bearing});
  });

  /** Keeps the map from onLoad. react-map-gl's ref is set before the map exists. */
  const onLoad = useCallback((event: MapEvent) => setMap(event.target), []);

  return (
    <Map
      mapStyle={mapStyle}
      interactive={false}
      attributionControl={attribution ? undefined : false}
      onLoad={onLoad}
      style={{width: '100%', height: '100%'}}
    />
  );
}

/** Two reverse-controlled base maps under a standalone `DeckGL`, with a pinned marker. */
function App() {
  /** The widgets, created once so deck.gl keeps them across renders. */
  const widgets = useMemo(() => [new FullscreenWidget()], []);

  return (
    <DeckGL views={VIEWS} initialViewState={INITIAL_VIEW_STATE} widgets={widgets}>
      <Html behind viewId="main">
        <BaseMap mapStyle={DARK} />
      </Html>
      <Html behind viewId="minimap">
        {/* The main map credits the same data, and the minimap is too small for a second credit */}
        <BaseMap mapStyle={LIGHT} attribution={false} />
      </Html>

      <ScatterplotLayer<Point>
        id="points"
        data={POINTS}
        getPosition={d => d.position}
        getRadius={60}
        getFillColor={[255, 140, 0]}
      />

      <Html viewId="main" position={[SF.longitude, SF.latitude]} center>
        <div
          title="Pinned with <Html position>"
          style={{
            width: 24,
            height: 24,
            borderRadius: '50%',
            border: '3px solid #00e5ff',
            boxSizing: 'border-box'
          }}
        />
      </Html>
    </DeckGL>
  );
}

/**
 * Renders the example.
 * @param container The element to render into.
 */
export function renderToDOM(container: HTMLElement) {
  createRoot(container).render(<App />);
}
