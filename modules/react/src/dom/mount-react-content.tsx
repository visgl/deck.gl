// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createRoot, type Root} from 'react-dom/client';
import type {ContextBridge} from 'its-fine';
import type {ReactNode} from 'react';

/** React content mounted into a DOM element that React doesn't own. */
export type MountedReactContent = {
  /** Renders new content into the same root, so state inside the content survives. */
  update: (content: ReactNode) => void;
  /** Unmounts the content. Safe to call during a React commit, and more than once. */
  unmount: () => void;
};

/**
 * Renders React content into an element that React doesn't own, with the context of the tree
 * that captured `Bridge`. Children of `DeckGL` render in deck.gl's reconciler, which can't render
 * DOM or portals, so `<Html>` and widget content use their own `react-dom` root instead.
 *
 * @param element The element to render into. The caller owns it and removes it.
 * @param content The React content to render.
 * @param Bridge The context bridge from `its-fine`'s `useContextBridge()`, so contexts from the
 *   capturing tree, including ones above `DeckGL`, reach the content.
 * @returns Functions to update and unmount the content.
 */
export function mountReactContent(
  element: HTMLElement,
  content: ReactNode,
  Bridge: ContextBridge
): MountedReactContent {
  let root: Root | null = createRoot(element);
  root.render(<Bridge>{content}</Bridge>);

  return {
    update: next => {
      root?.render(<Bridge>{next}</Bridge>);
    },
    unmount: () => {
      const unmounting = root;
      root = null;
      // React warns when a root unmounts while another root is rendering, which is when layout
      // effect cleanups run, so unmount after the current task's microtasks.
      if (unmounting) {
        queueMicrotask(() => unmounting.unmount());
      }
    }
  };
}
