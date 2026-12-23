// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

import type {Deck, DeckProps, View} from '@deck.gl/core';
import type {ReactNode, Ref} from 'react';
import type {ReactContent} from '../dom/widget-content';

/** The `views` value a `Deck` accepts: one view, an array, or `null`. */
type ViewOrViews = View | View[] | null;

/**
 * Lifecycle notification that receives the root instance after configuration and
 * `null` during cleanup. Changing its identity does not reconfigure or unmount
 * the root, and a replacement callback is used for later notifications.
 */
export type OnDeckChange<Instance = Deck> = {
  // A method signature, as React's `RefCallback` uses, so a callback typed with a plain `Deck`
  // still fits a root whose views TypeScript infers from the `views` prop.
  bivarianceHack(instance: Instance | null): void;
}['bivarianceHack'];

/** Shared React-owned props for a concrete deck.gl renderer root. */
export type DeckGLRootProps<Instance, Props, MapT = never> = WithReactTooltip<Props> & {
  /** deck.gl elements, and components that render them. */
  children?: ReactNode;
  /** Lifecycle notification for the root-specific deck.gl instance and its cleanup. */
  onDeckChange?: OnDeckChange<Instance>;
  /**
   * React 19 ref that receives the root-specific deck.gl instance after configuration and
   * `null` on teardown. It is set before `onDeckChange` is called. A callback ref may
   * return a cleanup function, which runs instead of a `null` call.
   */
  ref?: Ref<Instance>;
} & ([MapT] extends [never] ? unknown : MapProp<MapT>);

/** The `map` prop of a root created with an `attach` option, such as `/mapbox` and `/maplibre`. */
export type MapProp<MapT> = {
  /**
   * The host map to attach the overlay to. The root attaches each overlay it creates, and
   * detaches it before replacing it, when `map` changes or becomes `null`, and on unmount.
   * Keep the map in React state so the root sees it change. Without `map`, attach the instance
   * from `onDeckChange` yourself.
   */
  map?: MapT | null;
};

/**
 * Props accepted by the standalone native React Fiber `DeckGL` root.
 *
 * Import a provider entry point or use `createDeckGL` for an external overlay;
 * the root package never selects one implicitly.
 */
export type DeckGLProps<ViewsT extends ViewOrViews = null> = DeckGLRootProps<
  Deck<ViewsT>,
  DeckProps<ViewsT>
>;

/**
 * Lets `getTooltip` return React content, either as the result or in its `element` field. Applies
 * to every root that has a `getTooltip` prop, including the map overlays.
 */
type WithReactTooltip<Props> = 'getTooltip' extends keyof Props
  ? Omit<Props, 'getTooltip'> & {
      getTooltip?: ((...args: Parameters<DeckGetTooltip>) => ReactTooltipResult) | null;
    }
  : Props;

/** `Deck`'s `getTooltip`. */
type DeckGetTooltip = NonNullable<DeckProps['getTooltip']>;
/** The object form of `Deck`'s `getTooltip` result. */
type DeckTooltipObject = Exclude<ReturnType<DeckGetTooltip>, string | null | undefined>;
/** What `DeckGL`'s `getTooltip` can return: anything `Deck`'s can, plus React content. */
type ReactTooltipResult =
  | ReturnType<DeckGetTooltip>
  | ReactContent
  | (Omit<DeckTooltipObject, 'element'> & {element?: DeckTooltipObject['element'] | ReactContent});
