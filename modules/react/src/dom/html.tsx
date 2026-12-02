// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore} from 'react';
import type {CSSProperties, ReactNode} from 'react';
import {useContextBridge} from 'its-fine';
import type {Deck, Viewport} from '@deck.gl/core';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import {DeckRenderContext, HtmlViewContext, type DeckRenderBus} from './deck-render-context';
import {mountReactContent, type MountedReactContent} from './mount-react-content';

/** Returns the render bus of the enclosing `DeckGL`, or throws a clear error outside one. */
function useRenderBus(hookName: string): DeckRenderBus {
  const bus = useContext(DeckRenderContext);
  if (!bus) {
    throw new Error(`${hookName} must be used inside DeckGL`);
  }
  return bus;
}

/**
 * Finds a viewport by view id, or the first viewport when `viewId` is null.
 * @param deck The Deck to read viewports from.
 * @param viewId The view id, or null.
 */
function findViewport(deck: Deck | null, viewId: string | null): Viewport | null {
  // Viewports exist once the device has initialized
  const viewports = deck?.isInitialized ? deck.getViewports() : [];
  if (viewId === null) {
    return viewports[0] ?? null;
  }
  return viewports.find(viewport => viewport.id === viewId) ?? null;
}

/**
 * Returns the `Deck` of the enclosing `DeckGL`, or `null` before it exists. Works in children of
 * `DeckGL` and inside `<Html>`. Re-renders once the instance exists.
 */
export function useDeck(): Deck | null {
  const bus = useRenderBus('useDeck');
  return useSyncExternalStore(bus.subscribe, bus.getDeck, () => null);
}

/**
 * Returns the current viewport of a view and re-renders when it changes. Works in children of
 * `DeckGL` and inside `<Html>`.
 *
 * deck.gl keeps a view's `Viewport` until its view state or size changes, so components re-render
 * only on camera moves and resizes, not on every frame.
 *
 * @param viewId The view id. Defaults to the enclosing `<Html>`'s `viewId`, then the first view.
 * @returns The viewport, or `null` before the first render.
 */
export function useViewport(viewId?: string): Viewport | null {
  const bus = useRenderBus('useViewport');
  const htmlViewId = useContext(HtmlViewContext);
  const id = viewId ?? htmlViewId;
  const getViewport = useCallback(() => findViewport(bus.getDeck(), id), [bus, id]);
  return useSyncExternalStore(bus.subscribe, getViewport, () => null);
}

/**
 * Calls `listener` with a view's viewport after each deck.gl render that changed it, without
 * re-rendering React. For work that should happen every frame, such as moving a base map's
 * camera with `jumpTo`. It is also called after the component renders, so state that arrives
 * later, such as a map from its `onLoad`, gets the current viewport.
 *
 * @param listener Receives the new viewport.
 * @param viewId The view id. Defaults to the enclosing `<Html>`'s `viewId`, then the first view.
 */
export function useViewportListener(listener: (viewport: Viewport) => void, viewId?: string): void {
  const bus = useRenderBus('useViewportListener');
  const htmlViewId = useContext(HtmlViewContext);
  const id = viewId ?? htmlViewId;
  const latest = useRef(listener);
  latest.current = listener;

  useIsomorphicLayoutEffect(() => {
    let last: Viewport | null = null;
    return bus.subscribe(() => {
      const viewport = findViewport(bus.getDeck(), id);
      if (viewport && viewport !== last) {
        last = viewport;
        latest.current(viewport);
      }
    });
  }, [bus, id]);

  useIsomorphicLayoutEffect(() => {
    const viewport = findViewport(bus.getDeck(), id);
    if (viewport) {
      latest.current(viewport);
    }
  });
}

/** Props of `<Html>`. */
export type HtmlProps = {
  /** React content. Renders in its own root, with the context of the tree around `<Html>`. */
  children?: ReactNode;
  /** Places the element in this view's rectangle. Default: over the whole canvas. */
  viewId?: string;
  /**
   * Pins the element's top-left corner to a coordinate in the view, `[x, y]` or `[x, y, z]` in
   * the view's coordinates, such as `[longitude, latitude]`. It moves with the camera.
   */
  position?: number[];
  /** With `position`, centers the element on the coordinate instead. */
  center?: boolean;
  /**
   * Renders the element before the deck.gl canvas, so the canvas draws over it, for a base map
   * that follows a deck.gl view. The element has no z-index, so a map's own controls, which
   * have a positive z-index, still show above the canvas.
   */
  behind?: boolean;
  /**
   * CSS `pointer-events` of the element. Default `'none'`, so the canvas keeps receiving input;
   * give interactive content `pointer-events: auto`, as widgets do.
   */
  pointerEvents?: CSSProperties['pointerEvents'];
  /** Class name of the element. */
  className?: string;
  /** Extra inline styles of the element. Position and size are set by `<Html>`. */
  style?: Partial<CSSStyleDeclaration>;
};

/** Keeps the props `<Html>` reads after each render, so placement needs no React update. */
type Placement = Pick<HtmlProps, 'viewId' | 'position' | 'center' | 'behind'>;

/**
 * Places and sizes the element after a deck.gl render.
 * @returns Whether the element could be placed.
 */
function placeElement(element: HTMLElement, deck: Deck | null, placement: Placement): boolean {
  const canvas = deck?.getCanvas();
  const container = canvas?.parentElement;
  if (!canvas || !container) {
    return false;
  }
  // Behind the canvas, or after it and before deck.gl's own widget container, which stays on top
  if (placement.behind) {
    if (element.nextSibling !== canvas || element.parentElement !== container) {
      container.insertBefore(element, canvas);
    }
  } else if (
    element.parentElement !== container ||
    // Still before the canvas after `behind` was cleared
    canvas.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING
  ) {
    // Only a misplaced element moves, so siblings already after the canvas keep their order
    canvas.after(element);
  }

  const {viewId, position, center} = placement;
  const style = element.style;
  if (position) {
    const viewport = findViewport(deck, viewId ?? null);
    if (!viewport) {
      return false;
    }
    const [x, y] = viewport.project(position);
    style.left = '0px';
    style.top = '0px';
    style.width = '';
    style.height = '';
    const offset = center ? ' translate(-50%, -50%)' : '';
    style.transform = `translate3d(${viewport.x + x}px, ${viewport.y + y}px, 0)${offset}`;
    return true;
  }
  if (viewId) {
    const viewport = findViewport(deck, viewId);
    if (!viewport) {
      return false;
    }
    style.left = `${viewport.x}px`;
    style.top = `${viewport.y}px`;
    style.width = `${viewport.width}px`;
    style.height = `${viewport.height}px`;
  } else {
    style.left = '0px';
    style.top = '0px';
    style.width = '100%';
    style.height = '100%';
  }
  style.transform = '';
  return true;
}

/**
 * Renders HTML inside `DeckGL`: over the canvas, in one view's area, pinned to a coordinate, or
 * behind the canvas. Its children render with `react-dom` into an element beside the deck.gl
 * canvas, with the context of the tree around `<Html>`.
 *
 * The element is placed after each deck.gl render, in the same frame, so it moves with the
 * camera without lag.
 */
export function Html({
  children,
  viewId,
  position,
  center,
  behind,
  pointerEvents = 'none',
  className,
  style
}: HtmlProps): null {
  const bus = useRenderBus('Html');
  const Bridge = useContextBridge();
  const [element] = useState<HTMLDivElement | null>(() =>
    typeof document === 'undefined' ? null : document.createElement('div')
  );
  const placement = useRef<Placement>({viewId, position, center, behind});
  placement.current = {viewId, position, center, behind};
  const mounted = useRef<MountedReactContent | null>(null);

  // The element's own styles
  useIsomorphicLayoutEffect(() => {
    if (!element) {
      return;
    }
    element.className = className ?? '';
    Object.assign(element.style, style, {position: 'absolute', pointerEvents});
  });

  // Place after each render; also now, in case deck.gl has already rendered
  useIsomorphicLayoutEffect(() => {
    if (!element) {
      return undefined;
    }
    const place = () => {
      element.hidden = !placeElement(element, bus.getDeck(), placement.current);
    };
    place();
    return bus.subscribe(place);
  }, [bus, element]);

  // Props that move the element apply right away, not at the next render
  useIsomorphicLayoutEffect(() => {
    if (element) {
      element.hidden = !placeElement(element, bus.getDeck(), placement.current);
    }
  }, [element, bus, viewId, position?.[0], position?.[1], position?.[2], center, behind]);

  useIsomorphicLayoutEffect(() => {
    if (!element) {
      return;
    }
    const content = (
      <HtmlViewContext.Provider value={viewId ?? null}>{children}</HtmlViewContext.Provider>
    );
    if (mounted.current) {
      mounted.current.update(content);
    } else {
      mounted.current = mountReactContent(element, content, Bridge);
    }
  });

  useEffect(
    () => () => {
      mounted.current?.unmount();
      mounted.current = null;
      element?.remove();
    },
    [element]
  );

  return null;
}
