// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {useCallback, useContext, useRef, useSyncExternalStore} from 'react';
import type {Deck, Viewport} from '@deck.gl/core';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import {DeckRenderContext, type DeckRenderBus} from './deck-render-context';

/**
 * Returns the render bus of the enclosing `DeckGL`.
 * @param hookName The calling hook, for the error outside `DeckGL`.
 */
function useRenderBus(hookName: string): DeckRenderBus {
  const bus = useContext(DeckRenderContext);
  if (!bus) {
    throw new Error(`${hookName} must be used inside DeckGL`);
  }
  return bus;
}

/**
 * Finds a view's viewport in the last render.
 * @param bus The render bus to read from.
 * @param viewId The view's id, or `undefined` for the first view.
 * @returns The viewport, or `null` if there is none yet.
 */
function findViewport(bus: DeckRenderBus, viewId: string | undefined): Viewport | null {
  const viewports = bus.getViewports();
  if (viewId === undefined) {
    return viewports[0] ?? null;
  }
  return viewports.find(viewport => viewport.id === viewId) ?? null;
}

/**
 * Returns the `Deck` of the enclosing `DeckGL`, and re-renders once it exists. Returns `null`
 * before then, and on map roots, where the overlay owns its `Deck`. Experimental.
 */
export function useDeck(): Deck | null {
  const bus = useRenderBus('useDeck');
  return useSyncExternalStore(bus.subscribe, bus.getDeck, () => null);
}

/**
 * Returns a view's viewport, and re-renders when it changes. deck.gl keeps a viewport until the
 * view's camera or size changes, so this re-renders on camera moves and resizes, not every frame.
 * Experimental.
 * @param viewId The view's id. Default: the first view.
 * @returns The viewport, or `null` before the first render.
 */
export function useViewport(viewId?: string): Viewport | null {
  const bus = useRenderBus('useViewport');
  /** Reads the view's viewport, for `useSyncExternalStore` to compare between renders. */
  const getViewport = useCallback(() => findViewport(bus, viewId), [bus, viewId]);
  return useSyncExternalStore(bus.subscribe, getViewport, () => null);
}

/**
 * Calls `listener` with a view's viewport after each deck.gl render that changed it, without
 * re-rendering. Use it to move something every frame, such as a base map with `jumpTo`. It is
 * also called after each render of the component, so something that arrives later, such as a map
 * from its `onLoad`, gets the current viewport. Experimental.
 * @param listener Receives the viewport.
 * @param viewId The view's id. Default: the first view.
 */
export function useViewportListener(listener: (viewport: Viewport) => void, viewId?: string): void {
  const bus = useRenderBus('useViewportListener');
  /** The latest `listener`, so a new function each render doesn't resubscribe. */
  const latest = useRef(listener);
  useIsomorphicLayoutEffect(() => {
    latest.current = listener;
  });

  useIsomorphicLayoutEffect(() => {
    /** The viewport last passed to the listener. */
    let last: Viewport | null = null;
    return bus.subscribe(() => {
      const viewport = findViewport(bus, viewId);
      if (viewport && viewport !== last) {
        last = viewport;
        latest.current(viewport);
      }
    });
  }, [bus, viewId]);

  useIsomorphicLayoutEffect(() => {
    const viewport = findViewport(bus, viewId);
    if (viewport) {
      latest.current(viewport);
    }
  });
}
