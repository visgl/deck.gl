// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Credits of the playground's base maps. The maps' own attribution controls are off, because the
// deck.gl canvas covers them, so their credits show in one element above the canvas.

import React from 'react';
import type {MapSourceDataEvent, MapStyleDataEvent} from 'react-map-gl/maplibre';
import type {Map as MapLibreMap} from 'maplibre-gl';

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
 * The base map's event handlers that report its credits.
 * @param onCredits Receives the credits of the map's sources whenever they change.
 */
export function getCreditHandlers(onCredits: (credits: string[]) => void) {
  return {
    onLoad: (event: {target: MapLibreMap}) => onCredits(readCredits(event.target)),
    // A source's attribution arrives with its metadata, or changes with its visibility
    onSourceData: (event: MapSourceDataEvent) => {
      if (event.sourceDataType === 'metadata' || event.sourceDataType === 'visibility') {
        onCredits(readCredits(event.target));
      }
    },
    // A new `mapStyle` can drop every source, which sends no source event
    onStyleData: (event: MapStyleDataEvent) => {
      if (event.target.isStyleLoaded()) {
        onCredits(readCredits(event.target));
      }
    }
  };
}

/**
 * The credits of the shown base maps, with MapLibre's first and each source's once. MapLibre's
 * attribution classes give them its usual look and pointer events.
 * @param props.credits The attribution HTML of the shown maps' sources.
 */
export function BaseMapCredits({credits}: {credits: string[]}) {
  if (!credits.length) {
    return null;
  }
  /** Each credit once, after MapLibre's. */
  const shown = [MAPLIBRE_CREDIT, ...new Set(credits)];
  return (
    <div className="base-map-credits maplibregl-ctrl maplibregl-ctrl-attrib" style={CREDITS_STYLE}>
      <div className="maplibregl-ctrl-attrib-inner">
        {shown.map((credit, index) => (
          <React.Fragment key={credit}>
            {index > 0 && ' | '}
            {renderCredit(credit)}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
