// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createContext} from 'react';
import type {Deck, DeckProps, Viewport} from '@deck.gl/core';
import type {ReconcilerRoot} from '../reconciler/types';

/** Called after each deck.gl render. */
type RenderListener = () => void;

/** What the root's instance offers for reading viewports: `Deck`, or an overlay that forwards them. */
type ViewportSource = {
  getViewports?: () => Viewport[];
  isInitialized?: boolean;
};

/**
 * Lets components inside one `DeckGL` read its `Deck` and viewports, and hear each deck.gl render.
 */
export type DeckRenderBus = {
  /** The `Deck` of a standalone root, or `null` before it exists and on map roots. */
  getDeck: () => Deck | null;
  /** The viewports of the last render, or an empty array before the first one. */
  getViewports: () => Viewport[];
  /**
   * Calls `listener` after each deck.gl render, in the same frame.
   * @returns A function that stops the calls.
   */
  subscribe: (listener: RenderListener) => () => void;
  /** Sets the root the bus reads from, or `null` when the root goes away. */
  setRoot: (root: ReconcilerRoot | null) => void;
  /**
   * Wraps the app's `onAfterRender`, so the bus hears every render and the app's callback still
   * runs.
   * @param onAfterRender The app's callback, if any.
   */
  wrapAfterRender: (
    onAfterRender: DeckProps['onAfterRender'] | undefined
  ) => DeckProps['onAfterRender'];
};

/**
 * Creates the render bus for one `DeckGL`.
 * @returns The bus.
 */
export function createDeckRenderBus(): DeckRenderBus {
  /** The components listening for renders. */
  const listeners = new Set<RenderListener>();
  /** The root the bus reads from. */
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

/** The render bus of the enclosing `DeckGL`, or `null` outside one. */
export const DeckRenderContext = createContext<DeckRenderBus | null>(null);
