// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import React, {useCallback, useMemo, useRef, useState} from 'react';
import {DeckGL, type DeckGLProps} from '@deck.gl/react';
import type {Deck, View, Viewport, WebMercatorViewport} from '@deck.gl/core';
import {FullscreenWidget} from '@deck.gl/widgets';
import {Map, type MapSourceDataEvent, type MapStyleDataEvent} from 'react-map-gl/maplibre';
import type {Map as MapLibreMap} from 'maplibre-gl';

export type DeckWithMapLibreProps = Omit<DeckGLProps, 'initialViewState' | 'views'> & {
  initialViewState: Record<string, any>;
  views?: View | View[];
};

/** A base map behind one deck.gl view, the viewport it follows and what it last applied. */
type BaseMap = {
  container: HTMLDivElement | null;
  map: MapLibreMap | null;
  viewport?: WebMercatorViewport;
  size?: string;
  camera?: string;
  /** Stable callbacks, so React does not detach and reattach them on every render. */
  setContainer: (element: HTMLDivElement | null) => void;
  onLoad: (event: {target: MapLibreMap}) => void;
  onSourceData: (event: MapSourceDataEvent) => void;
  onStyleData: (event: MapStyleDataEvent) => void;
};

/** Holds the base maps, the deck.gl canvas and the credits, so fullscreen shows all three. */
const FRAME_STYLE: React.CSSProperties = {position: 'absolute', inset: 0};

/**
 * `zIndex: 0` makes each container a stacking context, so nothing in a base map can paint over
 * the deck.gl canvas that follows in the DOM.
 */
const BASE_MAP_STYLE: React.CSSProperties = {position: 'absolute', overflow: 'hidden', zIndex: 0};

/**
 * The base maps' credits, above the deck.gl canvas so dense layers can't cover them. Only the
 * credits take pointer events (from MapLibre's `maplibregl-ctrl` class); dragging beside them
 * still moves deck.gl's camera.
 */
const CREDITS_STYLE: React.CSSProperties = {
  position: 'absolute',
  right: 0,
  bottom: 0,
  zIndex: 1,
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
  if (!map) {
    return;
  }
  // Resizing reallocates the map canvas, so only do it when the view's size changes
  const size = `${width}x${height}`;
  if (size !== baseMap.size) {
    baseMap.size = size;
    map.resize();
  }
  const camera = [longitude, latitude, zoom, pitch, bearing].join();
  if (camera !== baseMap.camera) {
    baseMap.camera = camera;
    map.jumpTo({center: [longitude, latitude], zoom, pitch, bearing});
  }
}

/**
 * Creates the record for one base map.
 * @param onCredits Receives the credits of the map's style whenever its sources or style change
 */
function createBaseMap(onCredits: (credits: string[]) => void): BaseMap {
  const baseMap: BaseMap = {
    container: null,
    map: null,
    setContainer: element => {
      baseMap.container = element;
      if (element) {
        applyViewport(baseMap);
      } else {
        // The map unmounts with its container
        baseMap.map = null;
      }
    },
    // The react-map-gl ref is set before the map exists, so take the map when it loads.
    // deck.gl may have rendered before then.
    onLoad: event => {
      baseMap.map = event.target;
      baseMap.size = undefined;
      baseMap.camera = undefined;
      applyViewport(baseMap);
      onCredits(readCredits(event.target));
    },
    // A source's attribution arrives with its metadata, or changes with its visibility
    onSourceData: event => {
      if (event.sourceDataType === 'metadata' || event.sourceDataType === 'visibility') {
        onCredits(readCredits(event.target));
      }
    },
    // A new `mapStyle` can drop every source, which sends no source event
    onStyleData: event => {
      if (event.target.isStyleLoaded()) {
        onCredits(readCredits(event.target));
      }
    }
  };
  return baseMap;
}

/**
 * Renders the JSON views with deck.gl owning the camera. Each view with a `mapStyle` gets a
 * MapLibre map behind the deck.gl canvas, which follows that view's viewport after every render.
 * A map root cannot do this: it lets the map own the camera, and supports only one map.
 *
 * The maps' own attribution controls are off, because the canvas would cover them. Their credits
 * show in one overlay above the canvas instead.
 */
export default function DeckWithMapLibre(props: DeckWithMapLibreProps) {
  const {views, widgets, onAfterRender} = props;
  const viewList = views ? ([] as View[]).concat(views) : [];
  const mapViews = viewList.filter(view => view.props.map || view.props.mapStyle);

  const baseMaps = useRef<Record<string, BaseMap>>({});
  const deckRef = useRef<Deck | null>(null);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  /** Credits of each base map, by view id. */
  const [credits, setCredits] = useState<Record<string, string[]>>({});

  /** Stores a map's credits, ignoring repeats of the same list. */
  const updateCredits = useCallback((viewId: string, mapCredits: string[]) => {
    setCredits(current =>
      current[viewId]?.join() === mapCredits.join() ? current : {...current, [viewId]: mapCredits}
    );
  }, []);

  // Fullscreen should show the base maps and credits too, not only the canvas's parent
  const frameWidgets = useMemo(() => {
    if (!frame || !Array.isArray(widgets)) {
      return widgets;
    }
    for (const widget of widgets) {
      if (widget instanceof FullscreenWidget && !widget.props.container) {
        widget.setProps({container: frame});
      }
    }
    return widgets;
  }, [widgets, frame]);

  // One credit per source, across the maps that are showing
  const shownCredits = useMemo(() => {
    const shown = mapViews.flatMap(view => credits[view.props.id] ?? []);
    return shown.length ? [MAPLIBRE_CREDIT, ...new Set(shown)] : [];
  }, [mapViews, credits]);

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
    <div ref={setFrame} style={FRAME_STYLE}>
      {mapViews.map(view => {
        const {id, mapStyle} = view.props;
        const baseMap = (baseMaps.current[id] ||= createBaseMap(mapCredits =>
          updateCredits(id, mapCredits)
        ));
        return (
          <div key={id} ref={baseMap.setContainer} style={BASE_MAP_STYLE}>
            <Map
              mapStyle={mapStyle}
              interactive={false}
              attributionControl={false}
              onLoad={baseMap.onLoad}
              onSourceData={baseMap.onSourceData}
              onStyleData={baseMap.onStyleData}
            />
          </div>
        );
      })}
      <DeckGL
        id="json-deck"
        {...(props as DeckGLProps)}
        widgets={frameWidgets}
        ref={deckRef}
        onAfterRender={onDeckAfterRender}
      />
      {shownCredits.length > 0 && (
        // MapLibre's attribution classes give the credits its usual look and pointer events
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
      )}
    </div>
  );
}
