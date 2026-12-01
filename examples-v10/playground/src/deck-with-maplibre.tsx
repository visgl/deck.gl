// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useRef} from 'react';
import {DeckGL, type DeckGLProps} from '@deck.gl/react';
import type {Deck, View, Viewport, WebMercatorViewport} from '@deck.gl/core';
import {Map} from 'react-map-gl/maplibre';
import type {Map as MapLibreMap} from 'maplibre-gl';

export type DeckWithMapLibreProps = Omit<DeckGLProps, 'initialViewState' | 'views'> & {
  initialViewState: Record<string, any>;
  views?: View | View[];
};

/** A base map behind one deck.gl view, the viewport it follows and the camera it last applied. */
type BaseMap = {
  container: HTMLDivElement | null;
  map: MapLibreMap | null;
  viewport?: WebMercatorViewport;
  applied?: string;
};

const BASE_MAP_STYLE: React.CSSProperties = {position: 'absolute', overflow: 'hidden'};

/** Places a base map over its view and moves its camera to the view's viewport. */
function applyViewport(baseMap: BaseMap): void {
  const {container, map, viewport} = baseMap;
  if (!container || !viewport) {
    return;
  }
  const {x, y, width, height, longitude, latitude, zoom, pitch, bearing} = viewport;
  Object.assign(container.style, {
    left: `${x}px`,
    top: `${y}px`,
    width: `${width}px`,
    height: `${height}px`
  });
  const camera = [width, height, longitude, latitude, zoom, pitch, bearing].join();
  if (map && camera !== baseMap.applied) {
    baseMap.applied = camera;
    map.resize();
    map.jumpTo({center: [longitude, latitude], zoom, pitch, bearing});
  }
}

/**
 * Renders the JSON views with deck.gl owning the camera. Each view with a `mapStyle` gets a
 * MapLibre map behind the deck.gl canvas, which follows that view's viewport after every render.
 * A map root cannot do this: it lets the map own the camera, and supports only one map.
 */
export default function DeckWithMapLibre(props: DeckWithMapLibreProps) {
  const {views, onAfterRender} = props;
  const viewList = views ? ([] as View[]).concat(views) : [];
  const mapViews = viewList.filter(view => view.props.map || view.props.mapStyle);

  const baseMaps = useRef<Record<string, BaseMap>>({});
  const deckRef = useRef<Deck | null>(null);

  /** Records each view's viewport and moves its base map there. */
  const syncBaseMaps = useCallback(() => {
    for (const viewport of (deckRef.current?.getViewports() ?? []) as Viewport[]) {
      const baseMap = baseMaps.current[viewport.id];
      if (baseMap) {
        baseMap.viewport = viewport as WebMercatorViewport;
        applyViewport(baseMap);
      }
    }
  }, []);

  const onDeckAfterRender = useCallback(
    (context: Parameters<NonNullable<DeckGLProps['onAfterRender']>>[0]) => {
      syncBaseMaps();
      onAfterRender?.(context);
    },
    [syncBaseMaps, onAfterRender]
  );

  return (
    <>
      {mapViews.map(view => {
        const {id, mapStyle} = view.props;
        const baseMap = (baseMaps.current[id] ||= {container: null, map: null});
        return (
          <div
            key={id}
            ref={element => {
              baseMap.container = element;
              if (element) {
                applyViewport(baseMap);
              } else {
                // The map unmounts with its container
                baseMap.map = null;
              }
            }}
            style={BASE_MAP_STYLE}
          >
            <Map
              mapStyle={mapStyle}
              interactive={false}
              // The map ref is set before the map exists, so take the map when it loads.
              // deck.gl may have rendered before then.
              onLoad={event => {
                baseMap.map = event.target;
                baseMap.applied = undefined;
                applyViewport(baseMap);
              }}
            />
          </div>
        );
      })}
      <DeckGL
        id="json-deck"
        {...(props as DeckGLProps)}
        ref={deckRef}
        onAfterRender={onDeckAfterRender}
      />
    </>
  );
}
