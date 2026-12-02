// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createContext} from 'react';
import type {Deck, DeckProps} from '@deck.gl/core';
import type {ReconcilerRoot} from '../reconciler/types';

/** Called after each deck.gl render. */
type RenderListener = () => void;

/**
 * Connects components inside `DeckGL`, and React content they mount elsewhere, to the root's
 * deck.gl instance and its renders.
 */
export type DeckRenderBus = {
  /** The `Deck` the root renders with, or `null` before it exists. On a map root it is the overlay's. */
  getDeck: () => Deck | null;
  /**
   * Calls `listener` after each deck.gl render, in the same frame, before the browser paints.
   * @returns A function that stops the calls.
   */
  subscribe: (listener: RenderListener) => () => void;
  /** Binds the bus to the root it reads the instance from. */
  setRoot: (root: ReconcilerRoot | null) => void;
  /**
   * Wraps the app's `onAfterRender`, so the bus hears every render without replacing it.
   * @param onAfterRender The app's callback, or undefined.
   */
  wrapAfterRender: (
    onAfterRender: DeckProps['onAfterRender'] | undefined
  ) => DeckProps['onAfterRender'];
};

/**
 * Creates the render bus for one `DeckGL` root.
 * @returns The bus.
 */
export function createDeckRenderBus(): DeckRenderBus {
  const listeners = new Set<RenderListener>();
  let root: ReconcilerRoot | null = null;

  /**
   * Returns the root's Deck: the standalone root's own, or the overlay's on a map root.
   * @returns The Deck, or null before it exists.
   */
  function getDeck(): Deck | null {
    const instance = root?.store.getState().deckgl as unknown as
      | (Deck & {_deck?: undefined})
      | {_deck?: Deck}
      | null
      | undefined;
    if (!instance) {
      return null;
    }
    // Map roots hold an overlay, which keeps its Deck private.
    // TODO: a public accessor on MapboxOverlay, MapLibreOverlay and GoogleMapsOverlay.
    if ('_deck' in instance && instance._deck) {
      return instance._deck;
    }
    return 'getViewports' in instance ? (instance as Deck) : null;
  }

  /** Calls every listener after a deck.gl render. */
  function emit(): void {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  return {
    getDeck,
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setRoot: nextRoot => {
      root = nextRoot;
    },
    wrapAfterRender: onAfterRender => context => {
      onAfterRender?.(context);
      emit();
    }
  };
}

/** The render bus of the nearest `DeckGL` root. `null` outside one. */
export const DeckRenderContext = createContext<DeckRenderBus | null>(null);

/** The view an `<Html>` element is placed in, which `useViewport()` reads by default. */
export const HtmlViewContext = createContext<string | null>(null);
