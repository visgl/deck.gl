// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createContext} from 'react';
import type {DeckProps, Viewport} from '@deck.gl/core';
import type {ReconcilerRoot} from '../reconciler/types';
import type {DeckGLRenderer} from '../shared/store';

/** Called after each frame deck.gl draws, and when the root's instance is created. */
type FrameListener = () => void;

/** A `Deck`, or an overlay that forwards its viewports. */
type ViewportSource = {
  getViewports?: () => Viewport[];
  isInitialized?: boolean;
};

/**
 * What `useDeck`, `useViewport` and `useViewportListener` read from the enclosing `DeckGL`: its
 * `Deck` or overlay, its viewports, and a call after each frame deck.gl draws.
 */
export type DeckConnection = {
  /** The root's `Deck`, or its overlay on a map root. `null` before it exists. */
  getDeck: () => DeckGLRenderer | null;
  /** The viewports of the last frame, or an empty array before the first one. */
  getViewports: () => Viewport[];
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
   * Wraps the app's `onAfterRender`, which `Deck` calls after each frame, so the listeners are
   * called too. The app's callback still runs.
   * @param onAfterRender The app's callback, if any.
   */
  wrapAfterRender: (
    onAfterRender: DeckProps['onAfterRender'] | undefined
  ) => DeckProps['onAfterRender'];
};

/**
 * Creates the connection for one `DeckGL`.
 * @returns The connection.
 */
export function createDeckConnection(): DeckConnection {
  /** The listeners to call after each frame. */
  const listeners = new Set<FrameListener>();
  /** The root to read from. */
  let root: ReconcilerRoot | null = null;
  /** Calls every listener. */
  const notify = () => {
    for (const listener of [...listeners]) {
      listener();
    }
  };

  return {
    getDeck: () => root?.store.getState().deckgl ?? null,
    getViewports: () => {
      const instance = root?.store.getState().deckgl as ViewportSource | null | undefined;
      // `Deck` has viewports once its device is ready; the overlays check that themselves
      if (!instance?.getViewports || instance.isInitialized === false) {
        return [];
      }
      return instance.getViewports();
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify,
    setRoot: nextRoot => {
      root = nextRoot;
    },
    wrapAfterRender: onAfterRender => context => {
      onAfterRender?.(context);
      notify();
    }
  };
}

/** The connection of the enclosing `DeckGL`, or `null` outside one. */
export const DeckConnectionContext = createContext<DeckConnection | null>(null);
