// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {DeckProps} from '@deck.gl/core';

/**
 * Replaces `overlay.setProps` so that only layer updates reach the overlay. The base map owns the
 * camera, so view state and other deck props from the notebook are ignored.
 * Kept separate from the map setup so that it can be tested without loading a map library.
 */
export function forwardLayerUpdates<T extends {setProps(props: Pick<DeckProps, 'layers'>): void}>(
  overlay: T
) {
  const setOverlayProps = overlay.setProps.bind(overlay);
  overlay.setProps = function (props) {
    if (props.layers) {
      setOverlayProps({layers: props.layers});
    }
  };
  return overlay;
}

/** Calls `callback` when the overlay is finalized, before the overlay's own finalization. */
export function callOnFinalize<T extends {finalize(): void}>(overlay: T, callback: () => void) {
  const finalizeOverlay = overlay.finalize.bind(overlay);
  overlay.finalize = function () {
    callback();
    finalizeOverlay();
  };
  return overlay;
}
