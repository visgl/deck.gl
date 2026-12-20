// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global window */

import React, {useCallback, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {Map} from 'react-map-gl/maplibre';
import {DeckGL as StandaloneDeckGL, Html} from '@deck.gl/react';
import {DeckGL} from '@deck.gl/react/maplibre';
import {FirstPersonView, MapView, OrbitView} from '@deck.gl/react/core';

import LayerInfo from './components/layer-info';
import {RenderMetrics} from './render-metrics';

import 'maplibre-gl/dist/maplibre-gl.css';

/** The view of the map root that follows the MapLibre camera. */
const MAPLIBRE_VIEW_ID = 'maplibre';

/** The map view of multiview mode, which shares the canvas with a first-person view. */
const BASEMAP_VIEW_ID = 'basemap';

const INITIAL_MAP_VIEW_STATE = {
  latitude: 37.752,
  longitude: -122.427,
  zoom: 11.5,
  pitch: 0,
  bearing: 0
};

const INITIAL_INFOVIS_VIEW_STATE = {
  target: [0, 0, 0],
  zoom: 3,
  rotationX: -30,
  rotationOrbit: 30,
  orbitAxis: 'Y'
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';

/** Map layers render below the map's labels when interleaved. */
const BEFORE_ID = 'waterway_line_label';

/** Moves a view state by a small random offset. */
function shake(viewState) {
  const offset = () => Math.random() * 0.0002 - 0.0001;
  if (viewState.target) {
    const [x, y, z] = viewState.target;
    return {...viewState, target: [x + offset() * 1000, y + offset() * 1000, z]};
  }
  return {
    ...viewState,
    latitude: viewState.latitude + offset(),
    longitude: viewState.longitude + offset()
  };
}

/**
 * Calls `onFrame` on every animation frame while `active` is true.
 * @param active Whether the loop runs
 * @param onFrame Called once per frame
 */
function useAnimationFrame(active, onFrame) {
  /** The latest `onFrame`. It is updated on every render, so the loop below calls the current
   * callback without restarting when only the callback changes. */
  const callback = useRef(onFrame);
  callback.current = onFrame;

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    /** The pending animation frame, cancelled when the loop stops. */
    let handle = 0;
    /** Calls the current callback and schedules the next frame. */
    const loop = () => {
      callback.current();
      handle = window.requestAnimationFrame(loop);
    };
    handle = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(handle);
  }, [active]);
}

/**
 * Deck views for the map root. The view with id 'maplibre' follows the map camera. With
 * `orthographic`, deck.gl projects it orthographically while the map stays in perspective, so
 * the two only line up at pitch 0.
 */
function renderMapViews({orthographic}) {
  return <MapView key="maplibre" id={MAPLIBRE_VIEW_ID} orthographic={orthographic} repeat />;
}

/**
 * Renders the example layers over a MapLibre map, or in a standalone deck.gl canvas for the
 * infovis setting, whose orbit camera the map cannot show.
 *
 * The `ref` receives `pickObjects` and `pickMultipleObjects`, which log and display their results.
 */
export default function DeckMap({ref, layers, effects, settings, shakeCamera, onClick}) {
  const {
    infovis,
    multiview,
    orthographic,
    pickingRadius,
    drawPickingColors,
    useDevicePixels,
    interleaved
  } = settings;

  const [map, setMap] = useState(null);
  const [hoveredItem, setHoveredItem] = useState(null);
  const [clickedItem, setClickedItem] = useState(null);
  const [queriedItems, setQueriedItems] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [viewState, setViewState] = useState(INITIAL_INFOVIS_VIEW_STATE);
  /**
   * The base map camera, shared by the map root and multiview mode so that switching modes
   * keeps the location. Multiview mode drives it on every frame. The map root owns its camera
   * and reports it here when a move ends; its map reads it again only when it mounts.
   */
  const [basemapViewState, setBasemapViewState] = useState(INITIAL_MAP_VIEW_STATE);
  const onMapMoveEnd = useCallback(({viewState: mapCamera}) => {
    const {longitude, latitude, zoom, pitch, bearing} = mapCamera;
    setBasemapViewState({longitude, latitude, zoom, pitch, bearing});
  }, []);
  /** The overlay of the map root or the Deck of the standalone root. Both can pick. */
  const deckRef = useRef(null);

  useImperativeHandle(
    ref,
    () => ({
      pickObjects(opts) {
        const infos = deckRef.current?.pickObjects(opts);
        console.log(infos); // eslint-disable-line
        setQueriedItems(infos);
      },
      pickMultipleObjects(opts) {
        const infos = deckRef.current?.pickMultipleObjects(opts);
        console.log(infos); // eslint-disable-line
        setQueriedItems(infos);
      }
    }),
    []
  );

  // Shaking the camera forces deck.gl to render every frame.
  useAnimationFrame(shakeCamera, () => {
    if (infovis) {
      setViewState(shake);
    } else if (multiview) {
      setBasemapViewState(shake);
    } else if (map) {
      const {lng, lat} = map.getCenter();
      const {latitude, longitude} = shake({latitude: lat, longitude: lng});
      map.jumpTo({center: [longitude, latitude]});
    }
  });

  const onHover = useCallback(info => setHoveredItem(info), []);
  const onDeckClick = useCallback(
    info => {
      if (onClick) {
        onClick(info);
      } else {
        console.log('onClick', info); // eslint-disable-line
        setClickedItem(info);
      }
    },
    [onClick]
  );
  const onMetrics = useCallback(value => setMetrics({...value}), []);
  const onViewStateChange = useCallback(params => setViewState(params.viewState), []);
  const onBasemapViewStateChange = useCallback(params => {
    if (params.viewId === BASEMAP_VIEW_ID) {
      setBasemapViewState(params.viewState);
    }
  }, []);

  // Only show infovis layers in infovis mode and vice versa
  const layerFilter = useCallback(
    ({layer}) => {
      const isIdentity = layer.props.coordinateSystem === 'cartesian';
      return infovis ? isIdentity : !isIdentity;
    },
    [infovis]
  );

  const deckProps = {
    ref: deckRef,
    effects,
    layerFilter,
    pickingRadius,
    onHover,
    onClick: onDeckClick,
    useDevicePixels,
    debug: true,
    drawPickingColors,
    _onMetrics: onMetrics
  };

  return (
    <div style={{backgroundColor: '#eeeeee', height: '100vh', width: '100vw'}}>
      <div style={{position: 'absolute', top: '10px', left: '100px', zIndex: 999}}>
        <RenderMetrics metrics={metrics} />
      </div>
      {infovis ? (
        <StandaloneDeckGL
          {...deckProps}
          viewState={viewState}
          onViewStateChange={onViewStateChange}
        >
          <OrbitView id="infovis" controller fov={50} minZoom={0} maxZoom={20} />
          {layers.map(layer => (
            <deckLayer key={layer.id} layer={layer} />
          ))}
        </StandaloneDeckGL>
      ) : multiview ? (
        // Two views split the canvas, so deck.gl owns the camera and the map follows the
        // bottom view from behind the canvas.
        <StandaloneDeckGL
          {...deckProps}
          viewState={{[BASEMAP_VIEW_ID]: basemapViewState}}
          onViewStateChange={onBasemapViewStateChange}
        >
          <FirstPersonView
            id="first-person"
            height="50%"
            viewState={{id: BASEMAP_VIEW_ID, position: [0, 0, 50]}}
          />
          <MapView
            id={BASEMAP_VIEW_ID}
            controller
            y="50%"
            height="50%"
            orthographic={orthographic}
          />
          <Html behind viewId={BASEMAP_VIEW_ID}>
            {mapViewState => (
              <Map
                longitude={mapViewState.longitude}
                latitude={mapViewState.latitude}
                zoom={mapViewState.zoom}
                pitch={mapViewState.pitch}
                bearing={mapViewState.bearing}
                reuseMaps
                mapStyle={MAP_STYLE}
                interactive={false}
                style={{width: '100%', height: '100%'}}
              />
            )}
          </Html>
          {layers.map(layer => (
            <deckLayer key={layer.id} layer={layer} />
          ))}
        </StandaloneDeckGL>
      ) : (
        <Map
          ref={setMap}
          mapStyle={MAP_STYLE}
          initialViewState={basemapViewState}
          onMoveEnd={onMapMoveEnd}
        >
          <DeckGL {...deckProps} map={map} interleaved={interleaved}>
            {/* The interleaved overlay draws only the map's view. */}
            {!interleaved && renderMapViews(settings)}
            {layers.map(layer => (
              <deckLayer key={layer.id} layer={layer.clone({beforeId: BEFORE_ID})} />
            ))}
          </DeckGL>
        </Map>
      )}
      <LayerInfo hovered={hoveredItem} clicked={clickedItem} queried={queriedItems} />
    </div>
  );
}
