// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React from 'react';
import {DeckGL, Html, type DeckGLProps} from '@deck.gl/react';
import type {MapViewState, View} from '@deck.gl/core';
import {Map} from 'react-map-gl/maplibre';

export type DeckWithMapLibreProps = Omit<DeckGLProps, 'initialViewState' | 'views'> & {
  initialViewState: Record<string, any>;
  views?: View | View[];
};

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
 */
export default function DeckWithMapLibre(props: DeckWithMapLibreProps) {
  const {views} = props;
  /** The views that ask for a base map with `map` or `mapStyle`. */
  const mapViews = (views ? ([] as View[]).concat(views) : []).filter(
    view => view.props.map || view.props.mapStyle
  );

  return (
    <DeckGL id="json-deck" {...(props as DeckGLProps)}>
      {mapViews.map(view => (
        <Html key={view.props.id} behind viewId={view.props.id}>
          {(viewState: MapViewState) => (
            <Map
              {...getMapCamera(viewState)}
              reuseMaps
              mapStyle={view.props.mapStyle}
              interactive={false}
              style={{width: '100%', height: '100%'}}
            />
          )}
        </Html>
      ))}
    </DeckGL>
  );
}
