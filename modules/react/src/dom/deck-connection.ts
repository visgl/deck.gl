// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createContext} from 'react';
import type {DeckProps, Viewport} from '@deck.gl/core';
import type {ReconcilerRoot} from '../reconciler/types';
import type {DeckGLRenderer} from '../shared/store';

/** Called after each frame deck.gl draws, and when the root's instance is created. */
type FrameListener = () => void;

/** A `Deck`, or an overlay that forwards its viewports and canvas. */
type ViewportSource = {
  getViewports?: () => Viewport[];
  getCanvas?: () => HTMLCanvasElement | null;
  /** On `Deck` only: the canvas of a view in multi-canvas mode. */
  getCanvasContext?: (viewId?: string) => {canvas?: unknown} | null;
  isInitialized?: boolean;
};

/** What the view state is read from: `Deck`, or the `Deck` inside an overlay. */
type ViewStateSource = {
  /** On `Deck`: resolves each view's view state. Protected in its types. */
  viewManager?: {getViewState: (viewId: string) => unknown} | null;
  /** On the overlays: the `Deck` they create. Private in their types. */
  _deck?: ViewStateSource | null;
};

/**
 * What `useDeck`, the view hooks and `<Html>` read from the enclosing `DeckGL`: its
 * `Deck` or overlay, its viewports, and a call after each frame deck.gl draws.
 */
export type DeckConnection = {
  /** The root's `Deck`, or its overlay on a map root. `null` before it exists. */
  getDeck: () => DeckGLRenderer | null;
  /** The viewports of the last frame, or an empty array before the first one. */
  getViewports: () => Viewport[];
  /** How many frames deck.gl has drawn, so a listener can tell a new frame from other calls. */
  getFrameNumber: () => number;
  /**
   * A view's view state in the last frame, or `null` before the first one or if the frame has no
   * such view.
   */
  getViewState: (viewId: string) => unknown;
  /**
   * The canvas a view draws into, or `null` before it exists. A view has its own canvas only in
   * `Deck`'s multi-canvas mode; otherwise it is the root's canvas, or the map's when interleaved.
   */
  getCanvas: (viewId?: string) => HTMLCanvasElement | null;
  /**
   * Where a canvas sits in its parent, and its size. The listeners called after one frame share
   * one read, so placing many `<Html>` elements does not lay the page out once for each.
   */
  getCanvasBox: (canvas: HTMLCanvasElement) => CanvasBox;
  /**
   * Calls `listener` after each frame deck.gl draws, before the browser shows it.
   * @returns A function that stops the calls.
   */
  subscribe: (listener: FrameListener) => () => void;
  /**
   * Calls the listeners. `DeckGL` calls it once it creates its `Deck` or overlay, since an overlay
   * draws only after it is added to a map, which a component may do with `useDeck`.
   */
  notify: () => void;
  /** Sets the root to read from, or `null` when the root goes away. */
  setRoot: (root: ReconcilerRoot | null) => void;
  /**
   * Wraps the app's `onAfterRender`, which `Deck` calls after each frame, so the frame's viewports
   * and view states are copied and the listeners are called. The app's callback still runs.
   * @param onAfterRender The app's callback, if any.
   */
  wrapAfterRender: (
    onAfterRender: DeckProps['onAfterRender'] | undefined
  ) => DeckProps['onAfterRender'];
};

/** Where a canvas sits in its parent, and its size, in CSS pixels. */
export type CanvasBox = {
  /** The canvas's left offset in its parent, or 0 when the parent does not position it. */
  offsetX: number;
  /** The canvas's top offset in its parent, or 0 when the parent does not position it. */
  offsetY: number;
  /** The canvas's width. */
  width: number;
  /** The canvas's height. */
  height: number;
};

/**
 * Reads a canvas's box. Each call makes the browser lay the page out if the DOM changed since
 * the last one.
 * @param canvas The canvas.
 * @returns Its offset in its parent, and its size.
 * @internal Exported for tests.
 */
export function readCanvasBox(canvas: HTMLCanvasElement): CanvasBox {
  // An external canvas can be offset in its parent
  const positioned = canvas.offsetParent === canvas.parentElement;
  return {
    offsetX: positioned ? canvas.offsetLeft : 0,
    offsetY: positioned ? canvas.offsetTop : 0,
    width: canvas.offsetWidth,
    height: canvas.offsetHeight
  };
}

/** The viewports and view states of one frame. */
type Frame = {
  /** The viewports deck.gl drew. */
  viewports: Viewport[];
  /** Each viewport's view state, by view id. */
  viewStates: Map<string, unknown>;
};

/**
 * Adds a viewport's padding to its view state. A view's `padding` prop is applied to the viewport,
 * not kept in the view state, and a base map needs it to center like deck.gl.
 * @param viewState The view state, if any.
 * @param viewport The viewport drawn with it.
 * @returns The view state, with `padding` when the viewport has one.
 */
function withPadding(viewState: unknown, viewport: Viewport): unknown {
  if (!viewState || !viewport.padding) {
    return viewState ?? null;
  }
  return {...(viewState as object), padding: viewport.padding};
}

/** The frame before deck.gl has drawn. */
const EMPTY_FRAME: Frame = {viewports: [], viewStates: new Map()};

/**
 * Creates the connection for one `DeckGL`.
 * @returns The connection.
 */
export function createDeckConnection(): DeckConnection {
  /** The listeners to call after each frame. */
  const listeners = new Set<FrameListener>();
  /** The root to read from. */
  let root: ReconcilerRoot | null = null;
  /**
   * The viewports and view states of the last frame. `Deck` moves a camera transition to its next
   * step right after drawing, before React renders, so the hooks read this copy, not `Deck`.
   */
  let frame: Frame = EMPTY_FRAME;

  /** How many frames deck.gl has drawn. */
  let frameNumber = 0;

  /** Copies the viewports and view states that deck.gl just drew. */
  const captureFrame = () => {
    frameNumber++;
    /** The root's `Deck` or overlay. */
    const instance = root?.store.getState().deckgl as
      | (ViewportSource & ViewStateSource)
      | null
      | undefined;
    // `Deck` has viewports once its device is ready; the overlays check that themselves
    if (!instance?.getViewports || instance.isInitialized === false) {
      frame = EMPTY_FRAME;
      return;
    }
    /** The viewports deck.gl drew. */
    const viewports = instance.getViewports();
    /** The view manager of the `Deck`, or of the overlay's `Deck`. */
    const viewManager = (instance._deck ?? instance).viewManager;
    frame = {
      viewports,
      viewStates: new Map(
        viewports.map(viewport => [
          viewport.id,
          withPadding(viewManager?.getViewState(viewport.id), viewport)
        ])
      )
    };
  };

  /**
   * The canvas boxes read while this frame's listeners run, so they share one read. Empty between
   * frames: nothing is kept from one frame to the next.
   */
  const frameBoxes = new Map<HTMLCanvasElement, CanvasBox>();
  /** Whether the listeners are being called. */
  let notifying = false;

  /** Calls every listener. */
  const notify = () => {
    notifying = true;
    try {
      for (const listener of [...listeners]) {
        listener();
      }
    } finally {
      notifying = false;
      frameBoxes.clear();
    }
  };

  return {
    getDeck: () => root?.store.getState().deckgl ?? null,
    getViewports: () => frame.viewports,
    getFrameNumber: () => frameNumber,
    getViewState: viewId => frame.viewStates.get(viewId) ?? null,
    getCanvas: viewId => {
      const instance = root?.store.getState().deckgl as ViewportSource | null | undefined;
      const viewCanvas = viewId ? instance?.getCanvasContext?.(viewId)?.canvas : null;
      if (typeof HTMLCanvasElement !== 'undefined' && viewCanvas instanceof HTMLCanvasElement) {
        return viewCanvas;
      }
      return instance?.getCanvas?.() ?? null;
    },
    getCanvasBox: canvas => {
      if (!notifying) {
        // Outside a frame, such as when an element mounts: read the canvas as it is now
        return readCanvasBox(canvas);
      }
      /** The box another listener read in this frame, if any. */
      let box = frameBoxes.get(canvas);
      if (!box) {
        box = readCanvasBox(canvas);
        frameBoxes.set(canvas, box);
      }
      return box;
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify,
    setRoot: nextRoot => {
      if (nextRoot !== root) {
        frame = EMPTY_FRAME;
      }
      root = nextRoot;
    },
    wrapAfterRender: onAfterRender => context => {
      captureFrame();
      onAfterRender?.(context);
      notify();
    }
  };
}

/** The connection of the enclosing `DeckGL`, or `null` outside one. */
export const DeckConnectionContext = createContext<DeckConnection | null>(null);
