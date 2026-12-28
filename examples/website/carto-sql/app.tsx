// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Map, type MapRef} from 'react-map-gl/maplibre';
import {createLayerComponent} from '@deck.gl/react';
import {DeckGL} from '@deck.gl/react/maplibre';
import type {Device} from '@luma.gl/core';
import type {PickingInfo} from '@deck.gl/core';
import {colorBins, H3TileLayer as DeckH3TileLayer} from '@deck.gl/carto';
import {h3QuerySource} from '@carto/api-client';
import {TooltipContent} from '@deck.gl/core/dist/lib/tooltip';

/** `@deck.gl/react` has no components for `@deck.gl/carto`, so make one. */
const H3TileLayer = createLayerComponent(DeckH3TileLayer);

const INITIAL_VIEW_STATE = {
  latitude: 35.7368521,
  longitude: -85.9936065,
  zoom: 5,
  pitch: 60,
  bearing: -60
};

const globalOptions = {
  accessToken:
    'eyJhbGciOiJIUzI1NiJ9.eyJhIjoiYWNfbHFlM3p3Z3UiLCJqdGkiOiI0YTA5YjlmMSJ9.SQlcn7UucERdnq9O6ELm_Wi02dyRIJ_2KSTEnlXFjIc',

  connectionName: 'carto_dw'
};

/** Degrees the camera turns in each step of the rotation. */
const ROTATION_STEP = 30;
/** Duration of each rotation step, in milliseconds. */
const ROTATION_STEP_DURATION = 30000;

/**
 * Turns the camera until the user interacts with the map. MapLibre owns the camera, so each
 * step is an `easeTo` that starts the next one when it ends. Users who prefer reduced motion get
 * no rotation: MapLibre makes their `easeTo` instant, and an instant step would start the next
 * one synchronously, without end.
 */
function useCameraRotation(mapRef: MapRef | null) {
  useEffect(() => {
    if (!mapRef || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    /** The MapLibre map that owns the camera. */
    const map = mapRef.getMap();
    /** False once the user has interacted with the map. */
    let rotating = true;
    /**
     * Starts the next turn of the camera, unless the user has taken over. Skips a turn that is
     * running, because MapLibre leaves a stray animation frame behind if `easeTo` interrupts itself.
     */
    const rotate = () => {
      if (rotating && !map.isEasing()) {
        map.easeTo({
          bearing: map.getBearing() + ROTATION_STEP,
          duration: ROTATION_STEP_DURATION,
          easing: t => t
        });
      }
    };
    /** Runs before MapLibre stops the running `easeTo`, so the next step doesn't start. */
    const stopRotation = () => {
      rotating = false;
    };
    /** Map events that mean the user is moving the camera. */
    const userEvents = ['mousedown', 'touchstart', 'wheel'] as const;
    for (const type of userEvents) map.on(type, stopRotation);
    /** The map's element. MapLibre has no map event for its keyboard handler. */
    const container = map.getContainer();
    container.addEventListener('keydown', stopRotation, true);
    map.on('moveend', rotate);
    if (map.loaded()) {
      rotate();
    } else {
      map.once('load', rotate);
    }
    return () => {
      rotating = false;
      for (const type of userEvents) map.off(type, stopRotation);
      container.removeEventListener('keydown', stopRotation, true);
      map.off('moveend', rotate);
      map.off('load', rotate);
      map.stop();
    };
  }, [mapRef]);
}

export default function App({
  device,
  urbanity = 'any',
  tourism = 0,
  mapStyle = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
}: {
  device?: Device;
  urbanity?: string;
  tourism?: number;
  mapStyle?: string;
}) {
  /** The MapLibre map, once react-map-gl has created it. */
  const [map, setMap] = useState<MapRef | null>(null);
  useCameraRotation(map);

  // Start one query per filter change. A query started on every render can reject before
  // any layer receives it, which leaves the rejection unhandled.
  const data = useMemo(
    () =>
      h3QuerySource({
        ...globalOptions,
        sqlQuery: `
      SELECT h3, population, urbanity 
      FROM carto-demo-data.demo_tables.derived_spatialfeatures_usa_h3res8_v1_yearly_v2 
      WHERE 
        (@urbanity = 'any' OR urbanity = @urbanity)
        AND tourism >= @tourism`,
        aggregationExp: 'SUM(population) as pop',
        aggregationResLevel: 5,
        queryParameters: {urbanity, tourism}
      }),
    [urbanity, tourism]
  );

  const getTooltip = ({object}: PickingInfo): TooltipContent => {
    if (!object) return null;
    const population = object.properties.pop;
    return `Population: ${Math.round(population)}`;
  };

  return (
    <Map ref={setMap} reuseMaps mapStyle={mapStyle} initialViewState={INITIAL_VIEW_STATE}>
      <DeckGL device={device} getTooltip={getTooltip}>
        <H3TileLayer
          id="carto-layer"
          data={data}
          getFillColor={colorBins({
            attr: 'pop',
            domain: [0, 10, 100, 1000, 10000, 50000, 100000],
            colors: 'PinkYl'
          })}
          pickable={true}
          filled={true}
          extruded={true}
          elevationScale={0.5}
          getElevation={d => d.properties.pop}
          loadOptions={{worker: true}}
        />
      </DeckGL>
    </Map>
  );
}

export function renderToDOM(container) {
  createRoot(container).render(<App />);
}
