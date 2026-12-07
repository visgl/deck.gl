// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The views and effects that @deck.gl/core exports, as components that take their props.
import {
  _CustomProjectionView as DeckCustomProjectionView,
  FirstPersonView as DeckFirstPersonView,
  GlobeView as DeckGlobeView,
  LightingEffect as DeckLightingEffect,
  MapView as DeckMapView,
  OrbitView as DeckOrbitView,
  OrthographicView as DeckOrthographicView,
  PostProcessEffect as DeckPostProcessEffect
} from '@deck.gl/core';
import type {
  CustomProjectionViewProps,
  FirstPersonViewProps,
  GlobeViewProps,
  LightingEffectProps,
  MapViewProps,
  OrbitViewProps,
  OrthographicViewProps
} from '@deck.gl/core';
import type {ReactElement, ReactNode} from 'react';

import {renderEffect, renderView} from './factories';

/** An experimental planar view in the CRS given by `crs`. */
export function _CustomProjectionView({
  children,
  ...props
}: CustomProjectionViewProps & {children?: ReactNode}): ReactElement {
  return renderView(new DeckCustomProjectionView(props), children);
}

/** Renders `FirstPersonView` from `@deck.gl/core`; takes the view's props. Elements nested in it are not assigned to the view. */
export function FirstPersonView({
  children,
  ...props
}: FirstPersonViewProps & {children?: ReactNode}): ReactElement {
  return renderView(new DeckFirstPersonView(props), children);
}

/** Renders a globe with the supplied view props. */
export function GlobeView({
  children,
  ...props
}: GlobeViewProps & {children?: ReactNode}): ReactElement {
  return renderView(new DeckGlobeView(props), children);
}

/** @deprecated Use GlobeView. */
export const _GlobeView = GlobeView;

/** Renders `MapView` from `@deck.gl/core`; takes the view's props. Elements nested in it are not assigned to the view. */
export function MapView({children, ...props}: MapViewProps & {children?: ReactNode}): ReactElement {
  return renderView(new DeckMapView(props), children);
}

/** Renders `OrbitView` from `@deck.gl/core`; takes the view's props. Elements nested in it are not assigned to the view. */
export function OrbitView({
  children,
  ...props
}: OrbitViewProps & {children?: ReactNode}): ReactElement {
  return renderView(new DeckOrbitView(props), children);
}

/** Renders `OrthographicView` from `@deck.gl/core`; takes the view's props. Elements nested in it are not assigned to the view. */
export function OrthographicView({
  children,
  ...props
}: OrthographicViewProps & {children?: ReactNode}): ReactElement {
  return renderView(new DeckOrthographicView(props), children);
}

/** Lights are props, keyed by name: `<LightingEffect ambient={ambientLight} sun={sunLight} />`. */
export function LightingEffect(props: LightingEffectProps): ReactElement {
  return renderEffect(new DeckLightingEffect(props));
}

/** A luma.gl effect definition and its per-frame inputs. */
export type PostProcessEffectProps = {
  definition: ConstructorParameters<typeof DeckPostProcessEffect>[0];
} & NonNullable<ConstructorParameters<typeof DeckPostProcessEffect>[1]>;

/** Applies a luma.gl effect definition to Deck’s rendered layers. */
export function PostProcessEffect({definition, ...props}: PostProcessEffectProps): ReactElement {
  return renderEffect(new DeckPostProcessEffect(definition, props));
}
