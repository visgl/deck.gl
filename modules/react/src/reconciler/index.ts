// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

export {createRoot, unmountAtNode, roots} from './renderer';
export type {ReconcilerRoot} from './types';

/** @internal The DOM roots render it; the renderer recognizes errors it caught by its class. */
export {RootErrorBoundary as _RootErrorBoundary} from './error-boundary';

// @internal React widget UI. It keeps module state (mounted roots and renderers), so it lives in
// this entry, which the other CommonJS entries require instead of inlining their own copies.
export {
  createReactRenderedWidgetClass as _createReactRenderedWidgetClass,
  useWidgetRenderer as _useWidgetRenderer,
  WIDGET_RENDERER as _WIDGET_RENDERER,
  useWidgetContentProps as _useWidgetContentProps,
  useReactTooltip as _useReactTooltip
} from '../dom/widget-content';
// @internal React content in its own root, for `<Html>`. It shares the error boundary class
// above, so it lives in this entry too.
export {
  mountReactContent as _mountReactContent,
  useOptionalContextBridge as _useOptionalContextBridge,
  useRethrowContentError as _useRethrowContentError
} from '../dom/mount-react-content';
export type {MountedReactContent as _MountedReactContent} from '../dom/mount-react-content';
export type {
  ReactContent as _ReactContent,
  WidgetComponentProps as _WidgetComponentProps,
  WidgetRenderFunction as _WidgetRenderFunction
} from '../dom/widget-content';
