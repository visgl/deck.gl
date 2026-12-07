// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Modeled on drei's <Html> (https://github.com/pmndrs/drei, MIT)

import {Activity, useEffect, useRef, useState} from 'react';
import type {CSSProperties, ReactNode} from 'react';
import type {MapViewState} from '@deck.gl/core';
import {useIsomorphicLayoutEffect} from '../shared/use-isomorphic-layout-effect';
import type {DeckConnection} from './deck-connection';
// Through the reconciler entry, so the CommonJS bundles share one copy
import {
  _mountReactContent as mountReactContent,
  _useOptionalContextBridge as useOptionalContextBridge,
  _useRethrowContentError as useRethrowContentError,
  type _MountedReactContent as MountedReactContent
} from '../reconciler/index';
import {
  HtmlViewContext,
  findViewport,
  useDeckConnection,
  useViewState,
  type SizedViewState
} from './viewport-hooks';

/**
 * Props of `<Html>`.
 * @typeParam ViewStateT The view state type of `viewId`'s view, which a render function child
 * receives. Default: `MapViewState`.
 */
export type HtmlProps<ViewStateT = MapViewState> = {
  /**
   * React content. Renders in its own root, with the context of the tree around `<Html>`. A
   * function receives the view state of the view, as `useViewState` returns it, and renders again
   * when the camera changes. It renders once deck.gl has drawn the view.
   */
  children?: ReactNode | ((viewState: SizedViewState<ViewStateT>) => ReactNode);
  /**
   * Places the element in this view's area. Default: over the whole canvas. The view hooks inside
   * `<Html>` use this view too.
   */
  viewId?: string;
  /**
   * Pins the element's top-left corner to a position in the view's coordinates, such as
   * `[longitude, latitude]` or `[longitude, latitude, altitude]`. It moves with the camera.
   */
  position?: number[];
  /** With `position`, centers the element on the position instead. */
  center?: boolean;
  /**
   * Puts the element before the canvas, so deck.gl draws over it, for a base map that follows a
   * deck.gl view. The element has no z-index, so a map's controls, which have one, stay above the
   * canvas.
   */
  behind?: boolean;
  /**
   * CSS `pointer-events` of the element. Default `'none'`, so the canvas keeps getting input. Give
   * interactive content `pointer-events: auto`, as widgets do.
   */
  pointerEvents?: CSSProperties['pointerEvents'];
  /** Class name of the element. */
  className?: string;
  /** More inline styles of the element. `<Html>` sets its position and size. */
  style?: Partial<CSSStyleDeclaration>;
};

/** The props that place the element, read after each frame without a React render. */
type Placement = Pick<HtmlProps, 'viewId' | 'position' | 'center' | 'behind'>;

/** Marks the elements `<Html>` creates, so placement keeps them in mount order. */
const HTML_HOST_ATTRIBUTE = 'data-deck-html';

/** Whether an element is one that `<Html>` created. */
function isHtmlHost(element: Element): boolean {
  return element.hasAttribute(HTML_HOST_ATTRIBUTE);
}

/**
 * Puts the element beside the canvas its view draws into, and sizes and moves it there.
 * @param element The element `<Html>` renders into.
 * @param connection The connection of the enclosing `DeckGL`.
 * @param placement Where to put the element.
 * @returns Whether the element could be placed. It can't before deck.gl first draws the view.
 * @internal Exported for tests.
 */
export function placeElement(
  element: HTMLElement,
  connection: DeckConnection,
  placement: Placement
): boolean {
  const canvas = connection.getCanvas(placement.viewId);
  const container = canvas?.parentElement;
  if (!canvas || !container) {
    return false;
  }
  if (placement.behind) {
    // Placed when only other `<Html>` elements lie between it and the canvas. Checking for the
    // canvas right after it would move each of two `behind` elements on every frame.
    let next = element.parentElement === container ? element.nextElementSibling : null;
    while (next && next !== canvas && isHtmlHost(next)) {
      next = next.nextElementSibling;
    }
    if (next !== canvas) {
      container.insertBefore(element, canvas);
    }
  } else if (
    element.parentElement !== container ||
    // Still before the canvas after `behind` was turned off
    canvas.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING
  ) {
    // Only a misplaced element moves. It goes after the `<Html>` elements that already follow the
    // canvas, so elements keep the order they were mounted in, and before deck.gl's widget
    // container, which stays on top.
    let anchor: Element = canvas;
    while (anchor.nextElementSibling && isHtmlHost(anchor.nextElementSibling)) {
      anchor = anchor.nextElementSibling;
    }
    anchor.after(element);
  }

  // An external canvas can be offset in its parent
  const offsetX = canvas.offsetParent === container ? canvas.offsetLeft : 0;
  const offsetY = canvas.offsetParent === container ? canvas.offsetTop : 0;
  const {viewId, position, center} = placement;
  const style = element.style;
  if (position) {
    const viewport = findViewport(connection, viewId);
    if (!viewport) {
      return false;
    }
    const [x, y] = viewport.project(position);
    style.left = `${offsetX}px`;
    style.top = `${offsetY}px`;
    style.width = '';
    style.height = '';
    const centering = center ? ' translate(-50%, -50%)' : '';
    style.transform = `translate3d(${viewport.x + x}px, ${viewport.y + y}px, 0)${centering}`;
    return true;
  }
  if (viewId) {
    const viewport = findViewport(connection, viewId);
    if (!viewport) {
      return false;
    }
    style.left = `${offsetX + viewport.x}px`;
    style.top = `${offsetY + viewport.y}px`;
    style.width = `${viewport.width}px`;
    style.height = `${viewport.height}px`;
  } else {
    // Over the canvas, which may not fill its parent
    style.left = `${offsetX}px`;
    style.top = `${offsetY}px`;
    style.width = `${canvas.offsetWidth}px`;
    style.height = `${canvas.offsetHeight}px`;
  }
  style.transform = '';
  return true;
}

/**
 * Calls an `<Html>` render function with the view state of its view, inside the content's root.
 * @param props.render The render function.
 */
function ViewStateChildren<ViewStateT>({
  render
}: {
  render: (viewState: SizedViewState<ViewStateT>) => ReactNode;
}) {
  const viewState = useViewState<ViewStateT>();
  return viewState ? render(viewState) : null;
}

/**
 * Renders HTML inside `DeckGL`: over the canvas, in one view's area, pinned to a position, or
 * behind the canvas. Its children render with `react-dom` into an element beside the canvas, with
 * the context of the tree around `<Html>`. The element is placed after each frame deck.gl draws,
 * so it moves with the camera in the same frame. Experimental.
 */
export function Html<ViewStateT = MapViewState>({
  children,
  viewId,
  position,
  center,
  behind,
  pointerEvents = 'none',
  className,
  style
}: HtmlProps<ViewStateT>): null {
  const connection = useDeckConnection('Html');
  const Bridge = useOptionalContextBridge();
  const onContentError = useRethrowContentError();
  /** The element the children render into. Created once, and never on the server. */
  const [element] = useState<HTMLDivElement | null>(() => {
    if (typeof document === 'undefined') {
      return null;
    }
    const host = document.createElement('div');
    host.setAttribute(HTML_HOST_ATTRIBUTE, '');
    return host;
  });
  /** The latest placement props, for placing after a frame. */
  const placement = useRef<Placement>({viewId, position, center, behind});
  /** The mounted children. */
  const mounted = useRef<MountedReactContent | null>(null);
  /** The styles last applied from `style`, so removed keys can be cleared. */
  const appliedStyle = useRef<Partial<CSSStyleDeclaration>>({});
  /** The latest children, with the view context. */
  const content = useRef<ReactNode>(null);
  /** False while a Suspense boundary hides the tree around `<Html>`. */
  const revealed = useRef(true);
  /** Whether the children render visible, which needs a placed element and a shown tree. */
  const shown = useRef(false);

  /** Renders the latest children, hidden in an `Activity` while the element is hidden. */
  const renderContent = () => {
    const tree = <Activity mode={shown.current ? 'visible' : 'hidden'}>{content.current}</Activity>;
    if (mounted.current) {
      mounted.current.update(tree);
    } else if (element) {
      mounted.current = mountReactContent(element, tree, Bridge, onContentError);
    }
  };

  /**
   * Places the element and hides it when it can't be placed. While it is hidden, the children are
   * in a hidden `Activity`: React cleans up their effects and runs them again once they are shown,
   * so content that measures itself never reads the hidden element's empty box.
   */
  const place = () => {
    if (!element) {
      return;
    }
    const placed = revealed.current && placeElement(element, connection, placement.current);
    element.hidden = !placed;
    if (placed !== shown.current) {
      shown.current = placed;
      renderContent();
    }
  };

  useIsomorphicLayoutEffect(() => {
    placement.current = {viewId, position, center, behind};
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
    // Place now too: a prop that moves the element applies without waiting for a frame
    place();
  });

  // Place after each frame. React also runs this cleanup when a Suspense boundary hides the tree
  // around `<Html>`. The element and its children are outside that tree, so React can't hide
  // them: hide them here. The effect runs again when the tree is shown.
  useIsomorphicLayoutEffect(() => {
    if (!element) {
      return undefined;
    }
    revealed.current = true;
    place();
    const unsubscribe = connection.subscribe(place);
    return () => {
      unsubscribe();
      revealed.current = false;
      place();
    };
  }, [connection, element]);

  useIsomorphicLayoutEffect(() => {
    content.current = (
      <HtmlViewContext.Provider value={viewId}>
        {typeof children === 'function' ? <ViewStateChildren render={children} /> : children}
      </HtmlViewContext.Provider>
    );
    renderContent();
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
