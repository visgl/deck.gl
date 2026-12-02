// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createRoot, type Root} from 'react-dom/client';
import {useContextBridge, type ContextBridge} from 'its-fine';
import {Fragment, useCallback, useState, type ReactNode} from 'react';
import {_RootErrorBoundary as RootErrorBoundary} from '../reconciler/index';

/** React content mounted into a DOM element that React doesn't own. */
export type MountedReactContent = {
  /** Renders new content into the same root, so state inside the content survives. */
  update: (content: ReactNode) => void;
  /** Unmounts the content. Safe to call during a React commit, and more than once. */
  unmount: () => void;
};

/** Passes children through, for trees with no context to bridge. */
const NoBridge = Fragment as ContextBridge;

/**
 * Captures the context bridge of the calling component. Children of `DeckGL` always have a
 * `FiberProvider` above them; a bare reconciler root doesn't, and then there is nothing to bridge.
 * `useFiber` throws after one `useContext` and before any other hook, so the hook order stays the
 * same for a given tree.
 */
export function useOptionalContextBridge(): ContextBridge {
  try {
    return useContextBridge();
  } catch {
    return NoBridge;
  }
}

/**
 * Returns an error handler for `mountReactContent`. An error it receives is rethrown when the
 * calling component renders, so it reaches the error boundaries around `DeckGL`, as errors from
 * `DeckGL`'s own children do. Without it, an error would only clear the separate root.
 */
export function useRethrowContentError(): (error: unknown) => void {
  const [caught, setCaught] = useState<{error: unknown} | null>(null);
  if (caught) {
    throw caught.error;
  }
  return useCallback((error: unknown) => setCaught({error}), []);
}

/** The root of each element, and whether its unmount is still pending. */
type RootEntry = {root: Root; unmountPending: boolean};

/**
 * Roots by element. An element can be mounted again before the deferred unmount of its previous
 * root has run, as in a Strict Mode effect replay: the new mount then takes over that root
 * instead of creating a second one that the pending unmount would clear.
 */
const roots = new WeakMap<HTMLElement, RootEntry>();

/**
 * Renders React content into an element that React doesn't own, with the context of the tree
 * that captured `Bridge`. Children of `DeckGL` render in deck.gl's reconciler, which can't render
 * DOM or portals, so `<Html>` and widget content use their own `react-dom` root instead.
 *
 * @param element The element to render into. The caller owns it and removes it.
 * @param content The React content to render.
 * @param Bridge The context bridge from `its-fine`'s `useContextBridge()`, so contexts from the
 *   capturing tree, including ones above `DeckGL`, reach the content.
 * @param onError Receives an error thrown while rendering the content, such as the handler from
 *   `useRethrowContentError()`. Without it, the error is reported and the content cleared.
 * @param key Identifies what is mounted. A mount that takes over a root with a different key
 *   starts a fresh tree, with no state or caught error from the previous one.
 * @returns Functions to update and unmount the content.
 */
export function mountReactContent(
  element: HTMLElement,
  content: ReactNode,
  Bridge: ContextBridge,
  onError?: (error: unknown) => void,
  key?: string
): MountedReactContent {
  let entry: RootEntry | undefined = roots.get(element);
  if (entry?.unmountPending) {
    entry.unmountPending = false;
  } else {
    entry = {root: createRoot(element), unmountPending: false};
    roots.set(element, entry);
  }
  const render = (next: ReactNode) =>
    entry!.root.render(
      <Fragment key={key}>
        {onError ? (
          <RootErrorBoundary onError={onError}>
            <Bridge>{next}</Bridge>
          </RootErrorBoundary>
        ) : (
          <Bridge>{next}</Bridge>
        )}
      </Fragment>
    );
  render(content);
  let active = true;

  return {
    update: next => {
      if (active) {
        render(next);
      }
    },
    unmount: () => {
      if (!active) {
        return;
      }
      active = false;
      const unmounting = entry!;
      unmounting.unmountPending = true;
      // React warns when a root unmounts while another root is rendering, which is when layout
      // effect cleanups run, so unmount after the current task's microtasks.
      queueMicrotask(() => {
        if (unmounting.unmountPending) {
          unmounting.unmountPending = false;
          unmounting.root.unmount();
          if (roots.get(element) === unmounting) {
            roots.delete(element);
          }
        }
      });
    }
  };
}
