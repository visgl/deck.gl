// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Modeled on drei's <Html> (https://github.com/pmndrs/drei, MIT)

import {useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore} from 'react';
import type {CSSProperties, ReactNode} from 'react';
import {useContextBridge} from 'its-fine';
import type {Deck, Viewport} from '@deck.gl/core';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import {DeckRenderContext, HtmlViewContext, type DeckRenderBus} from './deck-render-context';
import {
  mountReactContent,
  useRethrowContentError,
  type MountedReactContent
} from './mount-react-content';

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

/** Marks the elements `<Html>` creates, so placement can keep them in tree order. */
const HTML_HOST_ATTRIBUTE = 'data-deck-html';

/** Whether an element is one that `<Html>` created. */
function isHtmlHost(element: Element): boolean {
  return element.hasAttribute(HTML_HOST_ATTRIBUTE);
}

/**
 * Returns the canvas a view draws into: its presentation canvas in multi-canvas mode, otherwise
 * deck.gl's canvas.
 */
function getViewCanvas(deck: Deck, viewId: string | null | undefined): HTMLCanvasElement | null {
  const viewCanvas = viewId ? deck.getCanvasContext(viewId)?.canvas : null;
  return typeof HTMLCanvasElement !== 'undefined' && viewCanvas instanceof HTMLCanvasElement
    ? viewCanvas
    : deck.getCanvas();
}

/**
 * Places and sizes the element after a deck.gl render, beside the canvas its view draws into.
 * @returns Whether the element could be placed.
 * @internal Exported for tests.
 */
export function placeElement(
  element: HTMLElement,
  deck: Deck | null,
  placement: Placement
): boolean {
  const canvas = deck ? getViewCanvas(deck, placement.viewId) : null;
  const container = canvas?.parentElement;
  if (!deck || !canvas || !container) {
    return false;
  }
  if (placement.behind) {
    if (element.nextSibling !== canvas || element.parentElement !== container) {
      container.insertBefore(element, canvas);
    }
  } else if (
    element.parentElement !== container ||
    // Still before the canvas after `behind` was cleared
    canvas.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING
  ) {
    // Only a misplaced element moves. It goes after the `<Html>` elements that already follow
    // the canvas, so elements mounted in one commit keep their tree order, and before deck.gl's
    // widget containers, which stay on top.
    let anchor: Element = canvas;
    while (anchor.nextElementSibling && isHtmlHost(anchor.nextElementSibling)) {
      anchor = anchor.nextElementSibling;
    }
    anchor.after(element);
  }

  // The canvas can be offset in its parent, as an external canvas may be
  const offsetX = canvas.offsetParent === container ? canvas.offsetLeft : 0;
  const offsetY = canvas.offsetParent === container ? canvas.offsetTop : 0;
  const {viewId, position, center} = placement;
  const style = element.style;
  if (position) {
    const viewport = findViewport(deck, viewId ?? null);
    if (!viewport) {
      return false;
    }
    const [x, y] = viewport.project(position);
    style.left = `${offsetX}px`;
    style.top = `${offsetY}px`;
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
    style.left = `${offsetX + viewport.x}px`;
    style.top = `${offsetY + viewport.y}px`;
    style.width = `${viewport.width}px`;
    style.height = `${viewport.height}px`;
  } else {
    // Over the canvas: its parent's box, unless the canvas is offset in it
    const offset = offsetX !== 0 || offsetY !== 0;
    style.left = `${offsetX}px`;
    style.top = `${offsetY}px`;
    style.width = offset ? `${canvas.offsetWidth}px` : '100%';
    style.height = offset ? `${canvas.offsetHeight}px` : '100%';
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
  const onContentError = useRethrowContentError();
  const [element] = useState<HTMLDivElement | null>(() => {
    if (typeof document === 'undefined') {
      return null;
    }
    const host = document.createElement('div');
    host.setAttribute(HTML_HOST_ATTRIBUTE, '');
    return host;
  });
  const placement = useRef<Placement>({viewId, position, center, behind});
  placement.current = {viewId, position, center, behind};
  const mounted = useRef<MountedReactContent | null>(null);

  // The element's own styles. Keys removed from `style` are cleared.
  const appliedStyle = useRef<Partial<CSSStyleDeclaration>>({});
  useIsomorphicLayoutEffect(() => {
    if (!element) {
      return;
    }
    element.className = className ?? '';
    for (const key of Object.keys(appliedStyle.current)) {
      if (!style || !(key in style)) {
        (element.style as unknown as Record<string, string>)[key] = '';
      }
    }
    appliedStyle.current = {...style};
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
      mounted.current = mountReactContent(element, content, Bridge, onContentError);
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
