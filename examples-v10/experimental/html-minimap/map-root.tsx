// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global window, performance */
import React, {useCallback, useEffect, useState} from 'react';
import {Map} from 'react-map-gl/maplibre';
import type {Map as MapLibreMap} from 'maplibre-gl';
import {Widget, type WidgetPlacement, type WidgetProps} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/react/layers';
import {CompassWidget} from '@deck.gl/react/widgets';
import {DeckGL} from '@deck.gl/react/maplibre';
import {Html, createWidgetComponent, useViewport, useViewportListener} from '@deck.gl/react';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@deck.gl/widgets/stylesheet.css';

// `?root=map`: the same <Html> pieces on a map root, where MapLibre owns the camera.
// `&interleaved=1` draws deck.gl inside MapLibre's render loop. `&animate=1` flies the map.

/** The page's query parameters. */
const params = new URLSearchParams(window.location.search);
/** Whether deck.gl draws inside MapLibre's render loop. */
const INTERLEAVED = params.get('interleaved') === '1';

/** San Francisco, where the example starts. */
const SF = {longitude: -122.42, latitude: 37.77};
/** The map's starting camera. */
const INITIAL_VIEW_STATE = {...SF, zoom: 11, pitch: 30, bearing: 0};

/** Counts read by the QA script. */
const stats = {
  draws: 0,
  frameTimes: [] as number[],
  viewportRenders: 0,
  listenerCalls: 0,
  moves: 0,
  mapRenders: 0,
  mapLongitude: NaN,
  lastListenerLongitude: NaN,
  readoutRenders: 0
};
(window as unknown as {htmlMapRootStats: typeof stats}).htmlMapRootStats = stats;

/** Props of `ReadoutWidget`. */
type ReadoutWidgetProps = WidgetProps & {
  /** A counter the app increments, to show prop updates. */
  tick?: number;
};

/** A widget with no UI of its own; React renders it. */
class ReadoutWidget extends Widget<ReadoutWidgetProps> {
  /** Defaults for the widget's props. */
  static defaultProps: Required<ReadoutWidgetProps> = {
    ...Widget.defaultProps,
    id: 'readout',
    tick: 0
  };
  /** The widget's CSS class. */
  className = 'deck-widget-readout';
  /** Where the widget sits in the view. */
  placement: WidgetPlacement = 'top-left';
  /** No UI of its own: React renders it through `createWidgetComponent`. */
  onRenderHTML() {}
}

/** Widget UI that reads the camera through the bridged context. */
function ReadoutUI({tick}: {tick: number}) {
  stats.readoutRenders++;
  const viewport = useViewport();
  return (
    <div id="readout" style={{background: '#fff', padding: 4, font: '12px monospace'}}>
      tick {tick} zoom {viewport ? viewport.zoom.toFixed(2) : '-'}
    </div>
  );
}

/** `ReadoutWidget` as a component whose UI React renders. */
const Readout = createWidgetComponent(ReadoutWidget, {
  render: ({props}) => <ReadoutUI tick={props.tick} />
});

/** Counts re-renders from `useViewport`. */
function ViewportProbe() {
  stats.viewportRenders++;
  useViewport();
  return null;
}

/** Counts `useViewportListener` calls; it doesn't re-render. */
function ListenerProbe() {
  useViewportListener(viewport => {
    stats.listenerCalls++;
    stats.lastListenerLongitude = (viewport as unknown as {longitude: number}).longitude;
  });
  return null;
}

/** `<Html>`, the viewport hooks and React widget content on a MapLibre map root. */
export function MapRootApp() {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [tick, setTick] = useState(0);
  const onLoad = useCallback(event => setMap(event.target), []);

  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!map) {
      return undefined;
    }
    const onMove = () => stats.moves++;
    const onRender = () => {
      stats.mapRenders++;
      stats.mapLongitude = map.getCenter().lng;
    };
    map.on('move', onMove);
    map.on('render', onRender);
    if (!params.get('animate')) {
      return () => {
        map.off('move', onMove);
        map.off('render', onRender);
      };
    }
    let east = true;
    const fly = () => {
      map.flyTo({
        center: [SF.longitude + (east ? 0.15 : 0), SF.latitude],
        bearing: east ? 40 : 0,
        duration: 3000
      });
      east = !east;
    };
    map.on('moveend', fly);
    const timer = setTimeout(fly, 3000);
    return () => {
      clearTimeout(timer);
      map.off('move', onMove);
      map.off('render', onRender);
      map.off('moveend', fly);
    };
  }, [map]);

  return (
    <Map
      mapStyle="https://tiles.openfreemap.org/styles/dark"
      initialViewState={INITIAL_VIEW_STATE}
      onLoad={onLoad}
      style={{width: '100%', height: '100%'}}
    >
      <DeckGL
        map={map}
        interleaved={INTERLEAVED}
        onAfterRender={() => {
          stats.draws++;
          stats.frameTimes.push(performance.now());
        }}
      >
        <ScatterplotLayer
          id="target"
          data={[SF]}
          getPosition={d => [d.longitude, d.latitude]}
          radiusUnits="pixels"
          getRadius={6}
          getFillColor={[255, 0, 0]}
        />
        <Html position={[SF.longitude, SF.latitude]} center pointerEvents="auto">
          <div
            id="marker"
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              border: '3px solid #00e5ff',
              boxSizing: 'border-box'
            }}
          />
        </Html>
        <Html behind>
          <div
            id="behind"
            style={{
              position: 'absolute',
              left: 8,
              bottom: 40,
              width: 120,
              height: 40,
              background: '#0f0'
            }}
          />
        </Html>
        <CompassWidget id="compass" tooltip={<span id="compass-tooltip">North (React)</span>} />
        <Readout id="readout" tick={tick} />
        <ViewportProbe />
        <ListenerProbe />
      </DeckGL>
    </Map>
  );
}
