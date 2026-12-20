// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

import type {DeckProps, Effect, Layer, View, Widget} from '@deck.gl/core';
import type {HtmlDeclaration, HtmlRoot} from '../dom/html';
import type {DeckGLRenderer, Store} from '../shared/index';
import type {
  Container as FiberContainer,
  Instance as FiberInstance,
  ChildSet as FiberChildSet,
  ReconcilerRoot as FiberRoot
} from '@vis.gl/react-fiber';

/** Deck state retained across commits of a single React tree. */
export interface Container extends FiberContainer {
  /** Canvas or overlay element identifying this root. */
  readonly element: RootElement;
  /** Overlay factory bound to this element for the lifetime of the root. */
  readonly createExternalOverlay?: CreateExternalOverlay;

  /** Root store managing deck.gl state */
  store: Store;

  /**
   * Layers, views and widgets from the most recently committed JSX tree. A prop-only update can
   * reconfigure the root without a new commit, so configuration reapplies these.
   *
   * @internal
   */
  jsxDescriptors?: JsxDescriptors;

  /** Creates a positioned host for each DOM boundary inside DeckGL. */
  createHtmlRoot?: () => HtmlRoot;
  /** DOM roots keyed by the mounted Dom component, independent of its enclosing view ID. */
  htmlRoots?: Map<string, HtmlRoot>;

  /**
   * Whether the last update sent `views`. The root sends `null` once after its last view is
   * removed, then leaves deck.gl's views alone.
   *
   * @internal
   */
  sentViews?: boolean;

  /**
   * The duplicate-id warnings of the last update sent to deck.gl, so that the next update reports
   * only new ones.
   *
   * @internal
   */
  duplicateIdWarnings?: ReadonlySet<string>;

  /**
   * A `configure` to run when the root next commits, before its children reach deck.gl. `DeckGL`
   * sets it so that its props and the children rendered with them arrive in one commit.
   *
   * @internal
   */
  pendingConfigure?: (() => void) | null;
}

/**
 * Effects, layers, views and widgets collected from one committed JSX tree, in depth-first order.
 *
 * @internal
 */
export interface JsxDescriptors {
  /** Effects from `deckEffect` elements. */
  effects: Effect[];
  /** Layers from `deckLayer` elements and layer components. */
  layers: Layer[];
  /** Views from `deckView` elements and view components. */
  views: View[];
  /** Widgets from `deckWidget` elements and widget components. */
  widgets: Widget[];
}

// A DOM boundary participates in the host tree but never enters Deck's descriptor lists.
export class HtmlNode {
  constructor(readonly declaration: HtmlDeclaration) {}
}

export type DeckDescriptor = Layer | View | Widget | Effect;
export type DeckNode = DeckDescriptor | HtmlNode;
export type Instance = FiberInstance<DeckNode>;
export type ChildSet = FiberChildSet<DeckNode>;

/**
 * Valid DOM elements for mounting the reconciler root.
 *
 * The reconciler can mount to either a canvas (for standalone deck.gl)
 * or a div (for MapboxOverlay integration with external renderers).
 */
export type RootElement = HTMLCanvasElement | HTMLDivElement;

/**
 * Internal configuration accepted by the reconciler.
 *
 * Public entry points specialize this broad shape before it reaches the
 * renderer. The renderer forwards it unchanged to the Deck or external-overlay
 * constructor and to later `setProps` calls.
 *
 * @internal
 */
export type DeckGLConfiguration = DeckProps<View | View[] | null>;

/** @internal Factory bound to an external-overlay root at creation time. */
export type CreateExternalOverlay = (props: DeckGLConfiguration) => DeckGLRenderer;

/** @internal Immutable reconciler-root capability configuration. */
export interface RootOptions {
  /** Creates the overlay for map roots instead of a standalone `Deck`. */
  createExternalOverlay?: CreateExternalOverlay;
  /** Sends JSX views to the external overlay. See `CreateDeckGLOptions.forwardViews`. */
  forwardViews?: boolean;
}

/**
 * Deck.gl View configuration.
 *
 * Accepts a single View, multiple Views, or null for default MapView.
 * Views control camera positioning and viewport configuration.
 */
export type ViewOrViews = View | View[] | null;

/**
 * Reconciler root instance with rendering methods.
 *
 * Created by createRoot, provides methods to configure deck.gl and render
 * React elements into the deck.gl scene. Follows React 18 createRoot API.
 */
export interface ReconcilerRoot extends FiberRoot<Container> {
  /** Root store managing deck.gl state */
  store: Store;

  /** Configures the underlying Deck or externally owned overlay instance. */
  configure: (props: DeckGLConfiguration) => void;

  /**
   * @internal Runs `apply` when the root next commits, before its children reach deck.gl. A later
   * call replaces an `apply` that has not run yet.
   */
  configureOnCommit: (apply: () => void) => void;

  /** @internal Whether this root was created for an external overlay control. */
  isExternalOverlay: boolean;
}
