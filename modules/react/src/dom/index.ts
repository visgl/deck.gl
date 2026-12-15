// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

export {createDeckGL, DeckGL} from './components';
export {useAfterRender, useDeck, useProjection, useViewState} from './viewport-hooks';
export type {Frame, Projection} from './viewport-hooks';
export {Html} from './html';
export type {HtmlProps} from './html';
/**
 * Re-export public types from the package root.
 *
 * This supports:
 * ```ts
 * import {type DeckGLProps} from '@deck.gl/react';
 * ```
 */
export type {DeckGLRootProps, DeckGLProps, OnDeckChange} from '../types/index';
export {
  createEffectComponent,
  createLayerComponent,
  createViewComponent,
  createWidgetComponent
} from '../wrappers/factories';
export type {MapLayerProps, WidgetComponentOptions} from '../wrappers/factories';
