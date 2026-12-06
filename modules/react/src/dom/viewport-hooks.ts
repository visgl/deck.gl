// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createContext, useCallback, useContext, useMemo, useRef, useSyncExternalStore} from 'react';
import type {Deck, Viewport} from '@deck.gl/core';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import type {DeckGLRenderer} from '../shared/store';
import {DeckConnectionContext, type DeckConnection} from './deck-connection';

/** The `viewId` of the enclosing `<Html>`, which the viewport hooks use by default. */
export const HtmlViewContext = createContext<string | undefined>(undefined);

/**
 * Returns the connection of the enclosing `DeckGL`.
 * @param hookName The calling hook, for the error outside `DeckGL`.
 */
export function useDeckConnection(hookName: string): DeckConnection {
  const connection = useContext(DeckConnectionContext);
  if (!connection) {
    throw new Error(`${hookName} must be used inside DeckGL`);
  }
  return connection;
}

/**
 * Finds a view's viewport in the last frame deck.gl drew.
 * @param connection The connection to read from.
 * @param viewId The view's id, or `undefined` for the first view.
 * @returns The viewport, or `null` if there is none yet.
 */
export function findViewport(
  connection: DeckConnection,
  viewId: string | undefined
): Viewport | null {
  const viewports = connection.getViewports();
  if (viewId === undefined) {
    return viewports[0] ?? null;
  }
  return viewports.find(viewport => viewport.id === viewId) ?? null;
}

/**
 * Returns the enclosing `DeckGL`'s `Deck`, or its overlay on a map root, and re-renders once it
 * exists. Returns `null` before then. Experimental.
 * @typeParam InstanceT The overlay's type on a map root, such as `MapboxOverlay`. Default: `Deck`.
 */
export function useDeck<InstanceT extends DeckGLRenderer = Deck>(): InstanceT | null {
  const connection = useDeckConnection('useDeck');
  return useSyncExternalStore(
    connection.subscribe,
    connection.getDeck,
    () => null
  ) as InstanceT | null;
}

/**
 * Returns a view's viewport, and re-renders when it changes. deck.gl keeps a viewport until the
 * view's camera or size changes, so this re-renders on camera moves and resizes, not every frame.
 * Experimental.
 * @param viewId The view's id. Default: the enclosing `<Html>`'s `viewId`, then the first view.
 * @returns The viewport, or `null` before deck.gl first draws the view.
 */
export function useViewport(viewId?: string): Viewport | null {
  const connection = useDeckConnection('useViewport');
  const htmlViewId = useContext(HtmlViewContext);
  viewId ??= htmlViewId;
  /** Reads the view's viewport, for `useSyncExternalStore` to compare between renders. */
  const getViewport = useCallback(() => findViewport(connection, viewId), [connection, viewId]);
  return useSyncExternalStore(connection.subscribe, getViewport, () => null);
}

/**
 * The camera of a geospatial view, in the props that base map components take, such as
 * react-map-gl's `Map`.
 */
export type BaseMapViewState = {
  /** Longitude of the view's center. */
  longitude: number;
  /** Latitude of the view's center. */
  latitude: number;
  /** Zoom level. */
  zoom: number;
  /** Pitch in degrees. */
  pitch: number;
  /** Bearing in degrees. */
  bearing: number;
  /** The view's padding in pixels. */
  padding: {top: number; bottom: number; left: number; right: number};
};

/**
 * Reads a geospatial viewport's camera as base map props.
 * @param viewport A viewport.
 * @returns The camera, or `null` if the viewport isn't geospatial.
 */
function toBaseMapViewState(viewport: Viewport): BaseMapViewState | null {
  if (!viewport.isGeospatial) {
    return null;
  }
  const {
    longitude,
    latitude,
    zoom,
    pitch = 0,
    bearing = 0
  } = viewport as Viewport &
    Partial<Pick<BaseMapViewState, 'longitude' | 'latitude' | 'pitch' | 'bearing'>>;
  if (longitude === undefined || latitude === undefined) {
    return null;
  }
  const {top = 0, bottom = 0, left = 0, right = 0} = viewport.padding ?? {};
  return {longitude, latitude, zoom, pitch, bearing, padding: {top, bottom, left, right}};
}

/**
 * Returns a geospatial view's camera as base map props, and re-renders the component when it
 * changes. Spread it on a controlled base map, such as react-map-gl's `Map`, in `<Html behind>`.
 * Experimental.
 * @param viewId The view's id. Default: the enclosing `<Html>`'s `viewId`, then the first view.
 * @returns The camera, or `null` before deck.gl first draws the view, or if it isn't geospatial.
 */
export function useViewState(viewId?: string): BaseMapViewState | null {
  const viewport = useViewport(viewId);
  return useMemo(() => viewport && toBaseMapViewState(viewport), [viewport]);
}

/**
 * Calls `listener` with a view's viewport after each frame deck.gl draws in which it changed,
 * without re-rendering. Use it to move something every frame, such as a base map with `jumpTo`.
 * It is also called after each render of the component, so something that arrives later, such as
 * a map from its `onLoad`, gets the current viewport. It can run more than once with the same
 * viewport, so keep it to updates that are safe to repeat, and don't set React state in it.
 * Experimental.
 * @param listener Receives the viewport.
 * @param viewId The view's id. Default: the enclosing `<Html>`'s `viewId`, then the first view.
 */
export function useViewportListener(listener: (viewport: Viewport) => void, viewId?: string): void {
  const connection = useDeckConnection('useViewportListener');
  const htmlViewId = useContext(HtmlViewContext);
  viewId ??= htmlViewId;
  /** The latest `listener`, so a new function each render doesn't resubscribe. */
  const latest = useRef(listener);
  useIsomorphicLayoutEffect(() => {
    latest.current = listener;
  });
  /** The viewport last passed to the listener, by either call below. */
  const last = useRef<Viewport | null>(null);

  useIsomorphicLayoutEffect(
    () =>
      connection.subscribe(() => {
        const viewport = findViewport(connection, viewId);
        if (viewport && viewport !== last.current) {
          last.current = viewport;
          latest.current(viewport);
        }
      }),
    [connection, viewId]
  );

  // After every render, so the listener always runs with the component's current values. A
  // component that also uses `useViewport` re-renders when the viewport changes, so it gets the
  // same viewport again, this time with values computed from it.
  useIsomorphicLayoutEffect(() => {
    const viewport = findViewport(connection, viewId);
    if (viewport) {
      last.current = viewport;
      latest.current(viewport);
    }
  });
}
