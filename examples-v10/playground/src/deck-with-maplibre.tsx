// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useMemo, useRef, useState} from 'react';
import {DeckGL, Html, useViewportListener, type DeckGLProps} from '@deck.gl/react';
import {WebMercatorViewport, type View} from '@deck.gl/core';
import {Map, type MapSourceDataEvent, type MapStyleDataEvent} from 'react-map-gl/maplibre';
import type {Map as MapLibreMap} from 'maplibre-gl';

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
 * The base maps' credits, in an `<Html>` above the deck.gl canvas so dense layers can't cover
 * them. Only the credits take pointer events (from MapLibre's `maplibregl-ctrl` class); dragging
 * beside them still moves deck.gl's camera.
 */
const CREDITS_STYLE: React.CSSProperties = {
  position: 'absolute',
  right: 0,
  bottom: 0,
  maxWidth: '100%',
  margin: 0
};

/** MapLibre's own credit, which its attribution control lists first. */
const MAPLIBRE_CREDIT = '<a href="https://maplibre.org/">MapLibre</a>';

/** Elements whose text is never shown as part of a credit. */
const HIDDEN_CREDIT_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'TEMPLATE',
  'NOSCRIPT',
  'IFRAME',
  'SVG',
  'MATH'
]);

/** Returns the absolute URL of an `http` or `https` link, or null for any other protocol. */
function getSafeLinkUrl(href: string | null): string | null {
  if (!href) {
    return null;
  }
  try {
    const url = new URL(href, window.location.href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Renders a credit's attribution HTML as text and `http(s)` links only. The HTML comes from
 * remote styles and TileJSON, so none of its markup or attributes reaches the page. `DOMParser`
 * documents are inert: parsing runs no scripts and loads no images.
 */
function renderCredit(html: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const visit = (parent: Node) => {
    for (const child of Array.from(parent.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        nodes.push(child.textContent);
      } else if (child instanceof Element && !HIDDEN_CREDIT_TAGS.has(child.tagName.toUpperCase())) {
        const href =
          child.tagName.toUpperCase() === 'A' ? getSafeLinkUrl(child.getAttribute('href')) : null;
        if (href) {
          nodes.push(
            <a key={nodes.length} href={href} target="_blank" rel="noopener noreferrer">
              {child.textContent}
            </a>
          );
        } else {
          visit(child);
        }
      }
    }
  };
  visit(new DOMParser().parseFromString(html, 'text/html').body);
  return nodes;
}

/**
 * Reads the attribution HTML of a map's sources, as MapLibre's attribution control does. Sources
 * get it from their TileJSON, so it can arrive after the style has loaded.
 */
function readCredits(map: MapLibreMap): string[] {
  const sourceIds = Object.keys(map.getStyle()?.sources ?? {});
  return sourceIds
    .map(id => (map.getSource(id) as {attribution?: string} | undefined)?.attribution)
    .filter((attribution): attribution is string => Boolean(attribution));
}

/**
 * A MapLibre map behind one deck.gl view. It follows the view's camera with `jumpTo` after each
 * frame that changes it, without a React render.
 * @param props.mapStyle The map's style.
 * @param props.onCredits Receives the credits of the map's sources whenever they change.
 */
function BaseMap({
  mapStyle,
  onCredits
}: {
  mapStyle?: string;
  onCredits: (credits: string[]) => void;
}) {
  /** The MapLibre map, once it has loaded. react-map-gl's ref is set before the map exists. */
  const [map, setMap] = useState<MapLibreMap | null>(null);
  /** The view's size the map was last resized to. */
  const size = useRef('');
  /** The camera the map was last moved to. */
  const camera = useRef('');

  useViewportListener(viewport => {
    if (!map || !(viewport instanceof WebMercatorViewport)) {
      return;
    }
    const {width, height, longitude, latitude, zoom, pitch, bearing} = viewport;
    /** Resizing reallocates the map's canvas, so only when the view's size changes. */
    const nextSize = `${width}x${height}`;
    if (nextSize !== size.current) {
      size.current = nextSize;
      map.resize();
    }
    /** The view's camera, to skip `jumpTo` when only the component re-rendered. */
    const nextCamera = [longitude, latitude, zoom, pitch, bearing].join();
    if (nextCamera !== camera.current) {
      camera.current = nextCamera;
      map.jumpTo({center: [longitude, latitude], zoom, pitch, bearing});
    }
  });

  return (
    <Map
      mapStyle={mapStyle}
      interactive={false}
      attributionControl={false}
      style={{width: '100%', height: '100%'}}
      onLoad={event => {
        setMap(event.target);
        onCredits(readCredits(event.target));
      }}
      // A source's attribution arrives with its metadata, or changes with its visibility
      onSourceData={(event: MapSourceDataEvent) => {
        if (event.sourceDataType === 'metadata' || event.sourceDataType === 'visibility') {
          onCredits(readCredits(event.target));
        }
      }}
      // A new `mapStyle` can drop every source, which sends no source event
      onStyleData={(event: MapStyleDataEvent) => {
        if (event.target.isStyleLoaded()) {
          onCredits(readCredits(event.target));
        }
      }}
    />
  );
}

/**
 * Renders the JSON views with deck.gl owning the camera. Each view with a `mapStyle` gets a
 * MapLibre map in `<Html behind viewId>`, under the deck.gl canvas in that view's area. A map
 * root cannot do this: it lets the map own the camera, and supports only one map.
 *
 * The maps' own attribution controls are off, because the canvas would cover them. Their credits
 * show in one `<Html>` above the canvas instead. The `<Html>` elements share the canvas's
 * container, so fullscreen shows them too.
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

  // One credit per source, across the maps that are showing
  const shownCredits = useMemo(() => {
    const shown = mapViews.flatMap(view => credits[view.props.id] ?? []);
    return shown.length ? [MAPLIBRE_CREDIT, ...new Set(shown)] : [];
  }, [mapViews, credits]);

  return (
    <DeckGL id="json-deck" {...(props as DeckGLProps)}>
      {mapViews.map(view => {
        const {id, mapStyle} = view.props;
        return (
          <Html key={id} behind viewId={id} style={BASE_MAP_STYLE}>
            <BaseMap mapStyle={mapStyle} onCredits={mapCredits => updateCredits(id, mapCredits)} />
          </Html>
        );
      })}
      {shownCredits.length > 0 && (
        <Html>
          {/* MapLibre's attribution classes give the credits its usual look and pointer events */}
          <div
            className="base-map-credits maplibregl-ctrl maplibregl-ctrl-attrib"
            style={CREDITS_STYLE}
          >
            <div className="maplibregl-ctrl-attrib-inner">
              {shownCredits.map((credit, index) => (
                <React.Fragment key={credit}>
                  {index > 0 && ' | '}
                  {renderCredit(credit)}
                </React.Fragment>
              ))}
            </div>
          </div>
        </Html>
      )}
    </DeckGL>
  );
}
