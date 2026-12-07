// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createContext, useCallback, useContext, useMemo, useRef, useSyncExternalStore} from 'react';
import type {Deck, MapViewState, Viewport} from '@deck.gl/core';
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
 * @param viewId The view's id. Default: the enclosing `<Html>`'s `viewId`, then the first view.
 * @param hookName The public hook that calls it, for the error outside `DeckGL`.
 * @returns The viewport, or `null` before deck.gl first draws the view.
 * @internal
 */
export function useViewport(viewId: string | undefined, hookName: string): Viewport | null {
  /** The enclosing `DeckGL`'s connection. */
  const connection = useDeckConnection(hookName);
  /** The enclosing `<Html>`'s `viewId`, the default view. */
  const htmlViewId = useContext(HtmlViewContext);
  viewId ??= htmlViewId;
  /** Reads the view's viewport, for `useSyncExternalStore` to compare between renders. */
  const getViewport = useCallback(() => findViewport(connection, viewId), [connection, viewId]);
  return useSyncExternalStore(connection.subscribe, getViewport, () => null);
}

/**
 * A view state as the view hooks return it, with the view's size in pixels, as react-map-gl's
 * `viewState` prop expects.
 * @typeParam ViewStateT The view's view state type.
 */
export type SizedViewState<ViewStateT> = ViewStateT & {
  /** The view's width, in pixels. */
  width: number;
  /** The view's height, in pixels. */
  height: number;
};

/**
 * Returns a view's view state, as deck.gl resolved it for the last frame, and re-renders the
 * component when the view's camera changes. It includes the overrides in the view's own
 * `viewState` prop, and the view's `width`, `height` and `padding`. Experimental.
 * @typeParam ViewStateT The view's view state type, such as `OrbitViewState`. Default:
 * `MapViewState`.
 * @param viewId The view's id. Default: the enclosing `<Html>`'s `viewId`, then the first view.
 * @returns The view state, or `null` before deck.gl first draws the view.
 */
export function useViewState<ViewStateT = MapViewState>(
  viewId?: string
): SizedViewState<ViewStateT> | null {
  /** The enclosing `DeckGL`'s connection. */
  const connection = useDeckConnection('useViewState');
  /** The enclosing `<Html>`'s `viewId`, the default view. */
  const htmlViewId = useContext(HtmlViewContext);
  viewId ??= htmlViewId;
  /** The view state read for the last viewport, so a new object is only made on camera changes. */
  const cache = useRef<{viewport: Viewport; viewState: unknown} | null>(null);
  /** Reads the view state once for each new viewport, for `useSyncExternalStore` to compare. */
  const getViewState = useCallback(() => {
    /** The view's viewport in the last frame. */
    const viewport = findViewport(connection, viewId);
    if (!viewport) {
      return null;
    }
    if (cache.current?.viewport !== viewport) {
      cache.current = {viewport, viewState: connection.getViewState(viewport.id)};
    }
    return cache.current.viewState;
  }, [connection, viewId]);
  return useSyncExternalStore(
    connection.subscribe,
    getViewState,
    () => null
  ) as SizedViewState<ViewStateT> | null;
}

/** Converts between positions in a view's coordinates and pixels in its area. */
export type Projection = {
  /**
   * Returns the pixel of a position, from the top-left corner of the view's area.
   * @param position A position in the view's coordinates, such as `[longitude, latitude]`.
   */
  project: (position: number[]) => number[];
  /**
   * Returns the position under a pixel, at the ground plane unless the pixel has a depth.
   * @param pixel `[x, y]` or `[x, y, depth]`, from the top-left corner of the view's area.
   */
  unproject: (pixel: number[]) => number[];
};

/**
 * Returns the projection of a view's camera, and re-renders the component when the camera or the
 * view's size changes. Experimental.
 * @param viewId The view's id. Default: the enclosing `<Html>`'s `viewId`, then the first view.
 * @returns The projection, or `null` before deck.gl first draws the view.
 */
export function useProjection(viewId?: string): Projection | null {
  /** The view's viewport in the last frame. */
  const viewport = useViewport(viewId, 'useProjection');
  return useMemo(
    () =>
      viewport && {
        project: position => viewport.project(position),
        unproject: pixel => viewport.unproject(pixel)
      },
    [viewport]
  );
}
