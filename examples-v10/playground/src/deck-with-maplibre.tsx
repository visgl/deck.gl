// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useMemo, useState} from 'react';
import {DeckGL, Html, type DeckGLProps} from '@deck.gl/react';
import type {View} from '@deck.gl/core';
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
  const viewList = views ? ([] as View[]).concat(views) : [];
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
            {viewState => (
              <Map
                {...viewState}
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
