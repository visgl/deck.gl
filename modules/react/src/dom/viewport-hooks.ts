// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createContext, useCallback, useContext, useMemo, useRef, useSyncExternalStore} from 'react';
import type {Deck, MapViewState, Viewport} from '@deck.gl/core';
import type {DeckGLRenderer} from '../shared/store';
import {useEffectEvent} from '../shared/use-effect-event';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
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
 * Returns a view's view state, as deck.gl resolved it for the last frame, and re-renders the
 * component when the view's camera changes. It includes the overrides in the view's own
 * `viewState` prop. Experimental.
 * @typeParam ViewStateT The view's view state type, such as `OrbitViewState`. Default:
 * `MapViewState`.
 * @param viewId The view's id. Default: the enclosing `<Html>`'s `viewId`, then the first view.
 * @returns The view state, or `null` before deck.gl first draws the view.
 */
export function useViewState<ViewStateT = MapViewState>(viewId?: string): ViewStateT | null;
/**
 * Returns a value derived from a view's view state, and re-renders the component only when that
 * value changes, compared with `Object.is`. Experimental.
 * @typeParam ViewStateT The view's view state type. Default: `MapViewState`.
 * @typeParam SelectedT The type `select` returns.
 * @param select Derives the value, such as `viewState => Math.floor(viewState.zoom)`.
 * @param viewId The view's id. Default: the enclosing `<Html>`'s `viewId`, then the first view.
 * @returns The value, or `null` before deck.gl first draws the view.
 */
export function useViewState<ViewStateT = MapViewState, SelectedT = unknown>(
  select: (viewState: ViewStateT) => SelectedT,
  viewId?: string
): SelectedT | null;
export function useViewState(
  selectOrViewId?: string | ((viewState: any) => unknown),
  maybeViewId?: string
): unknown {
  /** The enclosing `DeckGL`'s connection. */
  const connection = useDeckConnection('useViewState');
  /** The enclosing `<Html>`'s `viewId`, the default view. */
  const htmlViewId = useContext(HtmlViewContext);
  /** The function that derives the value, if the first argument is one. */
  const select = typeof selectOrViewId === 'function' ? selectOrViewId : undefined;
  /** The latest `select`, so an inline function does not resubscribe the component. */
  const selectRef = useRef(select);
  selectRef.current = select;
  /** The view to read. */
  const viewId = (select ? maybeViewId : (selectOrViewId as string | undefined)) ?? htmlViewId;
  /**
   * The value last read, with the viewport and `select` it was read for. `useSyncExternalStore`
   * needs the same value back until one of them changes.
   */
  const last = useRef<{viewport: Viewport; select: unknown; value: unknown} | null>(null);
  /** Reads the value once for each new viewport or `select`. */
  const getValue = useCallback(() => {
    /** The view's viewport in the last frame. */
    const viewport = findViewport(connection, viewId);
    if (!viewport) {
      return null;
    }
    /** The function to derive the value with, if any. */
    const currentSelect = selectRef.current;
    if (last.current?.viewport !== viewport || last.current.select !== currentSelect) {
      /** The view's view state in the last frame. */
      const viewState = connection.getViewState(viewport.id);
      last.current = {
        viewport,
        select: currentSelect,
        value: currentSelect && viewState ? currentSelect(viewState) : viewState
      };
    }
    return last.current.value;
  }, [connection, viewId]);
  return useSyncExternalStore(connection.subscribe, getValue, () => null);
}

/** What a `useAfterRender` callback receives. */
export type Frame<ViewStateT = MapViewState> = {
  /** The view's viewport in the frame deck.gl just drew. */
  viewport: Viewport;
  /** The view's view state in that frame. */
  viewState: ViewStateT;
};

/**
 * Calls `callback` after each frame deck.gl draws, before the browser shows it, without rendering
 * the component. Use it to write to the DOM or a ref at frame rate. Experimental.
 * @typeParam ViewStateT The view's view state type. Default: `MapViewState`.
 * @param callback Receives the frame's viewport and view state for the view. It is not called
 * before deck.gl first draws the view.
 * @param viewId The view's id. Default: the enclosing `<Html>`'s `viewId`, then the first view.
 */
export function useAfterRender<ViewStateT = MapViewState>(
  callback: (frame: Frame<ViewStateT>) => void,
  viewId?: string
): void {
  /** The enclosing `DeckGL`'s connection. */
  const connection = useDeckConnection('useAfterRender');
  /** The enclosing `<Html>`'s `viewId`, the default view. */
  const htmlViewId = useContext(HtmlViewContext);
  viewId ??= htmlViewId;
  /** The latest `callback`, so an inline function does not resubscribe the component. */
  const onFrame = useEffectEvent(callback);
  useIsomorphicLayoutEffect(() => {
    /** The number of the frame the callback last ran for. */
    let lastFrame = -1;
    /** Reads the frame and calls the callback, once per frame. */
    const run = () => {
      /** The view's viewport in the last frame. */
      const viewport = findViewport(connection, viewId);
      // The connection also calls its listeners when the root's `Deck` or overlay is configured
      if (viewport && connection.getFrameNumber() !== lastFrame) {
        lastFrame = connection.getFrameNumber();
        onFrame({viewport, viewState: connection.getViewState(viewport.id) as ViewStateT});
      }
    };
    // Run now too: the component may mount after deck.gl has drawn, with no frame to follow
    run();
    return connection.subscribe(run);
  }, [connection, viewId, onFrame]);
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
