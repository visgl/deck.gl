// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createContext} from 'react';
import type {Deck, DeckProps, Viewport} from '@deck.gl/core';
import type {ReconcilerRoot} from '../reconciler/types';

/** Called after each frame deck.gl draws. */
type FrameListener = () => void;

/** A `Deck`, or an overlay that forwards its viewports. */
type ViewportSource = {
  getViewports?: () => Viewport[];
  isInitialized?: boolean;
};

/**
 * What `useDeck`, `useViewport` and `useViewportListener` read from the enclosing `DeckGL`: its
 * `Deck`, its viewports, and a call after each frame deck.gl draws.
 */
export type DeckConnection = {
  /** The `Deck` of a standalone root, or `null` before it exists and on map roots. */
  getDeck: () => Deck | null;
  /** The viewports of the last frame, or an empty array before the first one. */
  getViewports: () => Viewport[];
  /**
   * Calls `listener` after each frame deck.gl draws, before the browser shows it.
   * @returns A function that stops the calls.
   */
  subscribe: (listener: FrameListener) => () => void;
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

  return {
    getDeck: () => {
      const state = root?.store.getState();
      // A map root's overlay keeps its `Deck` to itself, so changing it can't bypass the overlay
      return state && !state.isExternalOverlay ? ((state.deckgl as Deck | null) ?? null) : null;
    },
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
    setRoot: nextRoot => {
      root = nextRoot;
    },
    wrapAfterRender: onAfterRender => context => {
      onAfterRender?.(context);
      for (const listener of [...listeners]) {
        listener();
      }
    }
  };
}

/** The connection of the enclosing `DeckGL`, or `null` outside one. */
export const DeckConnectionContext = createContext<DeckConnection | null>(null);
