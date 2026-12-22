// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Modeled on drei's <Html> (https://github.com/pmndrs/drei, MIT)

import * as React from 'react';
import {useContext, useMemo} from 'react';
import type {CSSProperties, ReactElement, ReactNode} from 'react';
import type {MapViewState, Viewport} from '@deck.gl/core';
import type {DeckConnection} from './deck-connection';
import {Dom, type DomNode, type MountedReactContent} from '@vis.gl/react-fiber';
import {
  MapViewContext,
  type MapView,
  type MapViewState as MapViewContextState
} from '@vis.gl/react-fiber/context';
import type {DeckGLRenderer} from '../shared/store';
import {
  HtmlViewContext,
  findViewport,
  useDeck,
  useDeckConnection,
  useViewState
} from './viewport-hooks';

/** The camera of a deck.gl view as `MapViewContext` publishes it, or `null` if it is not geographic. */
function toMapViewState(
  state: (MapViewState & {padding?: Viewport['padding']}) | null
): MapViewContextState | null {
  if (
    !state ||
    !Number.isFinite(state.longitude) ||
    !Number.isFinite(state.latitude) ||
    !Number.isFinite(state.zoom)
  ) {
    return null;
  }
  const {longitude, latitude, zoom, bearing = 0, pitch = 0, padding} = state;
  return {
    longitude,
    latitude,
    zoom,
    bearing,
    pitch,
    padding: padding
      ? {
          top: padding.top ?? 0,
          bottom: padding.bottom ?? 0,
          left: padding.left ?? 0,
          right: padding.right ?? 0
        }
      : undefined
  };
}

/**
 * A `MapView` for one deck.gl view. Its camera comes from the frames the connection captures, and
 * stays the same object until the view's viewport changes, as `useSyncExternalStore` needs.
 */
function createMapView(
  connection: DeckConnection,
  instance: DeckGLRenderer,
  viewId: string | undefined
): MapView {
  let lastViewport: Viewport | null = null;
  let lastState: MapViewContextState | null = null;
  return {
    hostType: 'deck',
    // Map overlays expose their underlying Deck through the same property used for view state. An
    // overlay removed from its map clears `_deck`; the overlay is the host then.
    get host() {
      return ('_deck' in instance ? instance._deck : null) ?? instance;
    },
    getViewState() {
      const viewport = findViewport(connection, viewId);
      if (viewport !== lastViewport) {
        lastViewport = viewport;
        lastState = viewport
          ? toMapViewState(
              connection.getViewState(viewport.id) as
                | (MapViewState & {padding?: Viewport['padding']})
                | null
            )
          : null;
      }
      return lastState;
    },
    subscribe: connection.subscribe
  };
}

/**
 * Publishes the view to `MapViewContext`. The `MapView` stays the same while the camera moves, so
 * this does not render again each frame: only the components that read the camera do.
 */
function MapViewProvider({children}: {children: ReactNode}) {
  const connection = useDeckConnection('Html');
  const instance = useDeck();
  const viewId = useContext(HtmlViewContext);
  const view = useMemo(
    () => (instance ? createMapView(connection, instance, viewId) : null),
    [connection, instance, viewId]
  );
  return <MapViewContext.Provider value={view}>{children}</MapViewContext.Provider>;
}

/**
 * React's `Activity`, from React 19.2. Read by a computed name, so bundlers don't report a missing
 * export on React 19.0 and 19.1.
 */
const Activity = (React as Partial<typeof React>)[('Activity' + '') as 'Activity'];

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
  children?: ReactNode | ((viewState: ViewStateT) => ReactNode);
  /**
   * Overrides the enclosing view component for placement and the view hooks inside `<Html>`.
   * Outside a view component, the element covers the whole canvas by default.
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
   * CSS `pointer-events` of the content. Default `'auto'`, so buttons and links work. The element
   * itself, which covers its view, never takes input: the canvas gets it everywhere but on the
   * content. Set `'none'` for content that should not block the canvas, such as a label.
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
 * What placement last did to an `<Html>`'s element, so a frame only touches the DOM for what
 * changed. Each `<Html>` owns one.
 * @internal Exported for tests.
 */
export type Placed = {
  /** The canvas the element was last ordered beside. */
  canvas: HTMLCanvasElement | null;
  /** Whether it was ordered before the canvas. */
  behind: boolean;
  /** The inline styles placement last wrote. */
  left: string;
  top: string;
  width: string;
  height: string;
  transform: string;
};

/** A style value no placement writes, so the next placement writes that style. */
const UNSET = '\0';

/**
 * Creates the state of an element that has not been placed.
 * @returns The state.
 * @internal Exported for tests.
 */
export function createPlaced(): Placed {
  return {
    canvas: null,
    behind: false,
    left: UNSET,
    top: UNSET,
    width: UNSET,
    height: UNSET,
    transform: UNSET
  };
}

/**
 * Makes the next placement write every style again. `<Html>` calls it after it applies the
 * `style` prop, which may have set one of the styles placement owns.
 * @param placed The element's last placement.
 */
function forgetPlacedStyles(placed: Placed): void {
  placed.left = placed.top = placed.width = placed.height = placed.transform = UNSET;
}

/**
 * Writes the styles that changed since the last placement.
 * @param element The element to style.
 * @param placed The element's last placement, updated in place.
 * @param next The styles the element should have.
 */
function writePlacedStyles(
  element: HTMLElement,
  placed: Placed,
  next: Pick<Placed, 'left' | 'top' | 'width' | 'height' | 'transform'>
): void {
  const style = element.style;
  for (const key of ['left', 'top', 'width', 'height', 'transform'] as const) {
    if (placed[key] !== next[key]) {
      style[key] = placed[key] = next[key];
    }
  }
}

/**
 * Puts the element beside the canvas its view draws into, and sizes and moves it there.
 * @param element The element `<Html>` renders into.
 * @param connection The connection of the enclosing `DeckGL`.
 * @param placement Where to put the element.
 * @param placed What the last call did to the element, updated in place. Default: nothing, so
 * the element is ordered and every style is written.
 * @returns Whether the element could be placed. It can't before deck.gl first draws the view.
 * @internal Exported for tests.
 */
export function placeElement(
  element: HTMLElement,
  connection: DeckConnection,
  placement: Placement,
  placed: Placed = createPlaced()
): boolean {
  const canvas = connection.getCanvas(placement.viewId);
  const container = canvas?.parentElement;
  if (!canvas || !container) {
    return false;
  }
  /** Whether the element should be before the canvas. */
  const behind = Boolean(placement.behind);
  if (placed.canvas === canvas && placed.behind === behind && element.parentElement === container) {
    // Already ordered beside this canvas. Nothing else moves the element, and checking its
    // order again on every frame walks its siblings, which is slow with many `<Html>` elements.
  } else if (behind) {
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
  placed.canvas = canvas;
  placed.behind = behind;

  /** The canvas's offset and size, read once per frame for every `<Html>` beside it. */
  const {offsetX, offsetY, width, height} = connection.getCanvasBox(canvas);
  const {viewId, position, center} = placement;
  if (position) {
    const viewport = findViewport(connection, viewId);
    if (!viewport) {
      return false;
    }
    const [x, y] = viewport.project(position);
    const centering = center ? ' translate(-50%, -50%)' : '';
    writePlacedStyles(element, placed, {
      left: `${offsetX}px`,
      top: `${offsetY}px`,
      width: '',
      height: '',
      transform: `translate3d(${viewport.x + x}px, ${viewport.y + y}px, 0)${centering}`
    });
    return true;
  }
  if (viewId) {
    const viewport = findViewport(connection, viewId);
    if (!viewport) {
      return false;
    }
    writePlacedStyles(element, placed, {
      left: `${offsetX + viewport.x}px`,
      top: `${offsetY + viewport.y}px`,
      width: `${viewport.width}px`,
      height: `${viewport.height}px`,
      transform: ''
    });
  } else {
    // Over the canvas, which may not fill its parent
    writePlacedStyles(element, placed, {
      left: `${offsetX}px`,
      top: `${offsetY}px`,
      width: `${width}px`,
      height: `${height}px`,
      transform: ''
    });
  }
  return true;
}

/**
 * Calls an `<Html>` render function with the view state of its view, inside the content's root.
 * @param props.render The render function.
 */
function ViewStateChildren<ViewStateT>({render}: {render: (viewState: ViewStateT) => ReactNode}) {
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
  ...props
}: HtmlProps<ViewStateT>): ReactElement {
  useDeckConnection('Html');
  return (
    <Dom {...props}>
      {typeof children === 'function' ? <ViewStateChildren render={children} /> : children}
    </Dom>
  );
}

/** Deck interprets the placement props forwarded by Html. A bare Dom only requests behind. */
export type HtmlDeclaration = DomNode & {props: Omit<HtmlProps, 'children'>};

export type HtmlRoot = {
  update(declaration: HtmlDeclaration, parentViewId?: string): void;
  hide(): void;
  unmount(): void;
};

/** Created by the reconciler on the first visible commit, never during speculative renders. */
export function createHtmlRoot(connection: DeckConnection): HtmlRoot {
  const element = document.createElement('div');
  element.setAttribute(HTML_HOST_ATTRIBUTE, '');
  // The content inherits pointer events without adding a layout box over the canvas.
  const wrapper = document.createElement('div');
  wrapper.style.display = 'contents';
  element.append(wrapper);

  const placed = createPlaced();
  let current: HtmlDeclaration | undefined;
  let placement: Placement = {};
  let mounted: MountedReactContent | undefined;
  let unsubscribe: (() => void) | undefined;
  let visible = false;

  function render(show: boolean) {
    visible = show;
    element.hidden = !show;
    // Hidden Activity children can still render. Wait for a usable viewport on first mount.
    if (!current || (!show && !mounted)) {
      return;
    }
    const content = (
      <HtmlViewContext.Provider value={placement.viewId}>
        <MapViewProvider>{current.content}</MapViewProvider>
      </HtmlViewContext.Provider>
    );
    // Before React 19.2, which has no `Activity`, hidden children stay rendered.
    const tree = Activity ? (
      <Activity mode={show ? 'visible' : 'hidden'}>{content}</Activity>
    ) : (
      content
    );
    if (mounted) {
      mounted.update(tree);
    } else {
      mounted = current.mount(wrapper, tree);
    }
  }

  function place(changed = false) {
    if (!current || !unsubscribe) {
      return;
    }
    const show =
      (placement.viewId !== undefined || connection.getViewports().length > 0) &&
      placeElement(element, connection, placement, placed);
    if (changed || show !== visible) {
      render(show);
    }
  }

  return {
    update(declaration, parentViewId) {
      const {props} = declaration;
      const viewId = props.viewId ?? parentViewId;
      if (current === declaration && placement.viewId === viewId && unsubscribe) {
        return;
      }
      unsubscribe ??= connection.subscribe(place);
      if (current !== declaration) {
        element.className = props.className ?? '';
        for (const key of Object.keys(current?.props.style ?? {})) {
          if (!props.style || !(key in props.style)) {
            (element.style as unknown as Record<string, string>)[key] = '';
          }
        }
        Object.assign(element.style, props.style, {position: 'absolute', pointerEvents: 'none'});
        wrapper.style.pointerEvents = props.pointerEvents ?? 'auto';
        forgetPlacedStyles(placed);
      }
      current = declaration;
      placement = {...props, viewId};
      place(true);
    },
    hide() {
      unsubscribe?.();
      unsubscribe = undefined;
      if (visible) {
        render(false);
      }
    },
    unmount() {
      unsubscribe?.();
      unsubscribe = undefined;
      mounted?.unmount();
      element.remove();
    }
  };
}
