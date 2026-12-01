// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global window */

import React, {useCallback, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {Map} from 'react-map-gl/maplibre';
import {DeckGL as StandaloneDeckGL} from '@deck.gl/react';
import {DeckGL} from '@deck.gl/react/maplibre';
import {FirstPersonView, MapView, OrbitView} from '@deck.gl/react/core';

import LayerInfo from './components/layer-info';
import {RenderMetrics} from './render-metrics';

import 'maplibre-gl/dist/maplibre-gl.css';

/** The view of the map root that follows the MapLibre camera. */
const MAPLIBRE_VIEW_ID = 'maplibre';

const INITIAL_MAP_VIEW_STATE = {
  latitude: 37.752,
  longitude: -122.427,
  zoom: 11.5,
  pitch: 0,
  bearing: 0
};

/** View states of the standalone root, keyed by view id. */
const INITIAL_STANDALONE_VIEW_STATES = {
  infovis: {
    target: [0, 0, 0],
    zoom: 3,
    rotationX: -30,
    rotationOrbit: 30,
    orbitAxis: 'Y'
  },
  orthographic: INITIAL_MAP_VIEW_STATE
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
  const callback = useRef(onFrame);
  callback.current = onFrame;

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    let handle = 0;
    const loop = () => {
      callback.current();
      handle = window.requestAnimationFrame(loop);
    };
    handle = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(handle);
  }, [active]);
}

/** Deck views for the map root. The view with id 'maplibre' follows the map camera. */
function renderMapViews({multiview}) {
  if (multiview) {
    return [
      <MapView key="maplibre" id={MAPLIBRE_VIEW_ID} repeat />,
      <FirstPersonView
        key="first-person"
        id="first-person"
        height="50%"
        viewState={{id: MAPLIBRE_VIEW_ID, position: [0, 0, 50]}}
        clear
      />
    ];
  }
  return <MapView id={MAPLIBRE_VIEW_ID} repeat />;
}

/** Deck views for the standalone root, which has no basemap. */
function renderStandaloneViews({infovis}) {
  if (infovis) {
    return <OrbitView id="infovis" controller fov={50} minZoom={0} maxZoom={20} />;
  }
  return <MapView id="orthographic" controller orthographic repeat />;
}

/**
 * Renders the example layers over a MapLibre map, or in a standalone deck.gl canvas for the
 * infovis and orthographic settings, which the map camera cannot show.
 *
 * The `ref` receives `pickObjects` and `pickMultipleObjects`, which log and display their results.
 */
export default function DeckMap({ref, layers, effects, settings, shakeCamera, onClick}) {
  const {infovis, orthographic, pickingRadius, drawPickingColors, useDevicePixels, interleaved} =
    settings;
  const standalone = infovis || orthographic;

  const [map, setMap] = useState(null);
  const [hoveredItem, setHoveredItem] = useState(null);
  const [clickedItem, setClickedItem] = useState(null);
  const [queriedItems, setQueriedItems] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [viewStates, setViewStates] = useState(INITIAL_STANDALONE_VIEW_STATES);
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
    if (standalone) {
      const viewId = infovis ? 'infovis' : 'orthographic';
      setViewStates(current => ({...current, [viewId]: shake(current[viewId])}));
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
  const onViewStateChange = useCallback(({viewId, viewState}) => {
    setViewStates(current => ({...current, [viewId]: viewState}));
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
      {standalone ? (
        <StandaloneDeckGL
          {...deckProps}
          viewState={viewStates}
          onViewStateChange={onViewStateChange}
        >
          {renderStandaloneViews(settings)}
          {layers.map(layer => (
            <deckLayer key={layer.id} layer={layer} />
          ))}
        </StandaloneDeckGL>
      ) : (
        <Map ref={setMap} mapStyle={MAP_STYLE} initialViewState={INITIAL_MAP_VIEW_STATE}>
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
