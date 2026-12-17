// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useMemo, useState} from 'react';
import {DeckGL, Html, type DeckGLProps} from '@deck.gl/react';
import type {MapViewState, View} from '@deck.gl/core';
import {Map} from 'react-map-gl/maplibre';
import {BaseMapCredits, getCreditHandlers} from './base-map-credits';

export type DeckWithMapLibreProps = Omit<DeckGLProps, 'initialViewState' | 'views'> & {
  initialViewState: Record<string, any>;
  views?: View | View[];
};

/**
 * `zIndex: 0` makes each base map's element a stacking context, so nothing in the map can paint
 * over the deck.gl canvas that follows it.
 */
const BASE_MAP_STYLE: Partial<CSSStyleDeclaration> = {zIndex: '0'};

/** A view state as `<Html>` passes it: with the viewport's `padding` when the view has one. */
type PaddedViewState = MapViewState & {
  padding?: {top?: number; bottom?: number; left?: number; right?: number} | null;
};

/**
 * The camera of a view state, for a base map, with the map's own zoom and pitch limits. The map
 * applies its limits to its camera, so it must not get the view state's limits: in the minimap
 * template the shared `minZoom: 5` would hold the minimap's map at zoom 5 while its view draws at
 * zoom 4.
 */
function getMapCamera({longitude, latitude, zoom, pitch = 0, bearing, padding}: PaddedViewState) {
  return {
    longitude,
    latitude,
    zoom,
    pitch,
    bearing,
    padding: padding ? {top: 0, bottom: 0, left: 0, right: 0, ...padding} : undefined,
    // -2 is the lowest zoom MapLibre allows. Above zoom 22, MapLibre throws while placing the dark
    // style's labels, which unmounts the app, so the map stops at 22 while deck.gl zooms on.
    // MapLibre's default pitch range is 0 to 60.
    minZoom: -2,
    maxZoom: 22,
    minPitch: 0,
    maxPitch: Math.max(pitch, 60)
  };
}

/**
 * Renders the JSON views with deck.gl owning the camera. Each view with a `mapStyle` gets a
 * MapLibre map in an `<Html behind viewId>` function child, under the deck.gl canvas in that
 * view's area. The function child receives the view's view state, so the map follows the camera.
 * A map root cannot do this: it lets the map own the camera, and supports only one map.
 *
 * The maps' credits show in one `<Html>` above the canvas (see `base-map-credits.tsx`). The
 * `<Html>` elements share the canvas's container, so fullscreen shows them too.
 */
export default function DeckWithMapLibre(props: DeckWithMapLibreProps) {
  const {views} = props;
  /** The JSON views as a list; `views` can be one view. */
  const viewList = views ? ([] as View[]).concat(views) : [];
  /** The views that ask for a base map with `map` or `mapStyle`. */
  const mapViews = viewList.filter(view => view.props.map || view.props.mapStyle);

  /** Credits of each base map, by view id. */
  const [credits, setCredits] = useState<Record<string, string[]>>({});

  /** Stores a map's credits, ignoring repeats of the same list. */
  const updateCredits = useCallback((viewId: string, mapCredits: string[]) => {
    setCredits(current =>
      current[viewId]?.join() === mapCredits.join() ? current : {...current, [viewId]: mapCredits}
    );
  }, []);

  /** Credits of the maps that are showing. */
  const shownCredits = useMemo(
    () => mapViews.flatMap(view => credits[view.props.id] ?? []),
    [mapViews, credits]
  );

  return (
    <DeckGL id="json-deck" {...(props as DeckGLProps)}>
      {mapViews.map(view => {
        const {id, mapStyle} = view.props;
        return (
          // The function child gets the view's view state after each frame that changes it. The
          // controlled map redraws when React commits, in the same frame as deck.gl.
          <Html key={id} behind viewId={id} style={BASE_MAP_STYLE}>
            {(viewState: MapViewState) => (
              <Map
                {...getMapCamera(viewState)}
                {...getCreditHandlers(mapCredits => updateCredits(id, mapCredits))}
                mapStyle={mapStyle}
                interactive={false}
                attributionControl={false}
                style={{width: '100%', height: '100%'}}
              />
            )}
          </Html>
        );
      })}
      {shownCredits.length > 0 && (
        <Html>
          <BaseMapCredits credits={shownCredits} />
        </Html>
      )}
    </DeckGL>
  );
}
