// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global window, document, performance */
import React, {useCallback, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map} from 'react-map-gl/maplibre';
import type {Map as MapLibreMap} from 'maplibre-gl';
import {FlyToInterpolator, MapView, type Viewport, type WebMercatorViewport} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/react/layers';
import {FullscreenWidget} from '@deck.gl/widgets';
import {DeckGL, Html, useViewport, useViewportListener} from '@deck.gl/react';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@deck.gl/widgets/stylesheet.css';
import {MapRootApp} from './map-root';

// Reverse control with <Html behind>: deck.gl owns the camera, and one MapLibre map follows each
// view. `?mode=controlled` re-renders a controlled <Map> on every camera change; the default
// moves an uncontrolled map with jumpTo, without re-rendering React. `?animate=1` flies the
// camera, for measuring.

/** Style of the main view's base map. */
const DARK = 'https://tiles.openfreemap.org/styles/dark';
/** Style of the minimap's base map. */
const LIGHT = 'https://tiles.openfreemap.org/styles/positron';

/** San Francisco, where the example starts. */
const SF = {longitude: -122.42, latitude: 37.77};
/** Starting cameras of the two views. */
const INITIAL_VIEW_STATE = {
  main: {...SF, zoom: 11, pitch: 30, bearing: 0},
  minimap: {...SF, zoom: 8, pitch: 0, bearing: 0}
};

/** The main view and a minimap in its top-right corner. */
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

/** Random points around San Francisco. */
const POINTS = Array.from({length: 400}, (_, i) => ({
  position: [
    SF.longitude + Math.cos(i) * 0.08 * Math.random(),
    SF.latitude + Math.sin(i) * 0.06 * Math.random()
  ]
}));

/** The page's query parameters, which pick the mode. */
const params = new URLSearchParams(window.location.search);
/** How base maps follow deck.gl: `jumpto` (uncontrolled) or `controlled`. */
const MODE = params.get('mode') === 'controlled' ? 'controlled' : 'jumpto';

/** Render and draw counts, read by the QA script. */
const stats = {baseMapRenders: 0, draws: 0, frameTimes: [] as number[]};
(window as unknown as {htmlMinimapStats: typeof stats}).htmlMinimapStats = stats;

/** The camera of a deck.gl viewport, as react-map-gl's view state. */
function toViewState(viewport: Viewport) {
  const {longitude, latitude, zoom, pitch, bearing} = viewport as WebMercatorViewport;
  return {longitude, latitude, zoom, pitch, bearing};
}

/** A base map that re-renders a controlled <Map> on every camera change. */
function ControlledBaseMap({mapStyle}: {mapStyle: string}) {
  stats.baseMapRenders++;
  const viewport = useViewport() as WebMercatorViewport | null;
  if (!viewport) {
    return null;
  }
  return (
    <Map
      mapStyle={mapStyle}
      interactive={false}
      viewState={{...toViewState(viewport), padding: {top: 0, bottom: 0, left: 0, right: 0}}}
      style={{width: '100%', height: '100%'}}
    />
  );
}

/** A base map moved with jumpTo after each camera change, without re-rendering React. */
function ImperativeBaseMap({mapStyle}: {mapStyle: string}) {
  stats.baseMapRenders++;
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const size = useRef('');
  useViewportListener(viewport => {
    if (!map) {
      return;
    }
    // Resizing reallocates the map canvas, so only on a size change
    const nextSize = `${viewport.width}x${viewport.height}`;
    if (nextSize !== size.current) {
      size.current = nextSize;
      map.resize();
    }
    const {longitude, latitude, zoom, pitch, bearing} = toViewState(viewport);
    map.jumpTo({center: [longitude, latitude], zoom, pitch, bearing});
  });
  // The map instance arrives with onLoad; react-map-gl's ref is set before the map exists
  const onLoad = useCallback(event => {
    setMap(event.target);
  }, []);
  return (
    <Map
      mapStyle={mapStyle}
      interactive={false}
      onLoad={onLoad}
      style={{width: '100%', height: '100%'}}
    />
  );
}

/** The base map for the chosen mode. */
const BaseMap = MODE === 'controlled' ? ControlledBaseMap : ImperativeBaseMap;

/** Two reverse-controlled base maps under a standalone `DeckGL`, with a pinned marker. */
function App() {
  const [viewState, setViewState] = useState<Record<string, unknown>>(INITIAL_VIEW_STATE);
  const widgets = useMemo(() => [new FullscreenWidget()], []);

  // `?animate=1`: fly east and back, a deck.gl transition with no React re-render per frame
  React.useEffect(() => {
    if (!params.get('animate')) {
      return;
    }
    const fly = (longitude: number) =>
      setViewState(current => ({
        ...current,
        main: {
          ...INITIAL_VIEW_STATE.main,
          longitude,
          bearing: longitude > SF.longitude ? 40 : 0,
          transitionDuration: 3000,
          transitionInterpolator: new FlyToInterpolator(),
          onTransitionEnd: () => fly(longitude > SF.longitude ? SF.longitude : SF.longitude + 0.15)
        }
      }));
    const timer = setTimeout(() => fly(SF.longitude + 0.15), 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <DeckGL
      views={VIEWS}
      initialViewState={viewState}
      widgets={widgets}
      onAfterRender={() => {
        stats.draws++;
        stats.frameTimes.push(performance.now());
      }}
    >
      <Html behind viewId="main">
        <BaseMap mapStyle={DARK} />
      </Html>
      <Html behind viewId="minimap">
        <BaseMap mapStyle={LIGHT} />
      </Html>
      <ScatterplotLayer
        id="points"
        data={POINTS}
        getPosition={d => d.position}
        getRadius={60}
        getFillColor={[255, 140, 0]}
      />
      <ScatterplotLayer
        id="target"
        data={[SF]}
        getPosition={d => [d.longitude, d.latitude]}
        radiusUnits="pixels"
        getRadius={6}
        getFillColor={[255, 0, 0]}
      />
      <Html position={[SF.longitude, SF.latitude]} center viewId="main" pointerEvents="auto">
        <div
          id="marker"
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
 * Renders the example: the standalone root, or the map root with `?root=map`.
 * @param container The element to render into.
 */
export function renderToDOM(container: HTMLElement) {
  createRoot(container).render(params.get('root') === 'map' ? <MapRootApp /> : <App />);
}
