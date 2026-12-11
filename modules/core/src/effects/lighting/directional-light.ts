// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Vector3} from '@math.gl/core/matrix';
import log from '../../utils/log';
import type Layer from '../../lib/layer';
import type Viewport from '../../viewports/viewport';

/** Built-in white light in byte RGB. */
export const DEFAULT_DIRECTIONAL_LIGHT_COLOR = [255, 255, 255] as [number, number, number];
/** Default intensity of a directional light. */
const DEFAULT_LIGHT_INTENSITY = 1.0;
/** Default direction of a directional light, straight down in common space. */
const DEFAULT_LIGHT_DIRECTION = [0.0, 0.0, -1.0] as [number, number, number];

/** Counter for generated light ids. */
let idCount = 0;

/** Props for {@link DirectionalLight}. */
export type DirectionalLightOptions = {
  /** Unique id of the light. Generated when not supplied. */
  id?: string;
  /** Light color as RGB. Channels are 0–1 with Deck normalizedColors and 0–255 otherwise.
   * @default [255, 255, 255]
   */
  color?: [number, number, number];
  /** Light intensity, higher number is brighter
   * @default 1.0
   */
  intensity?: number;
  /** Light direction in the common space
   * @default [0.0, 0.0, -1.0]
   */
  direction?: [number, number, number];
  /** Render shadows cast by this light when it is part of a `LightingEffect`.
   * @default false
   */
  castShadows?: boolean;
  /** @deprecated Use `castShadows`. Removed in v11. */
  _shadow?: boolean;
};

/**
 * Resolves `castShadows`, mapping the deprecated `_shadow` alias when `castShadows` is not set.
 * Shared by every directional light class.
 */
export function getCastShadows(props: {castShadows?: boolean; _shadow?: boolean}): boolean {
  if (props._shadow !== undefined) {
    log.deprecated('_shadow', 'castShadows')();
  }
  return props.castShadows ?? props._shadow ?? false;
}

/** A light that shines from one direction with no falloff, like the sun. */
export class DirectionalLight {
  /** Unique id of the light. */
  id: string;
  /** Light color as RGB, in the Deck color convention. */
  color: [number, number, number];
  /** Light intensity. */
  intensity: number;
  /** Light type, used by `LightingEffect` to sort lights. */
  type = 'directional' as const;
  /** Normalized direction the light travels, in common space. */
  direction: [number, number, number];
  /** Whether this light casts shadows in `LightingEffect`. */
  castShadows: boolean;

  constructor(props: DirectionalLightOptions = {}) {
    const {color = DEFAULT_DIRECTIONAL_LIGHT_COLOR} = props;
    const {intensity = DEFAULT_LIGHT_INTENSITY} = props;
    const {direction = DEFAULT_LIGHT_DIRECTION} = props;

    this.id = props.id || `directional-${idCount++}`;
    this.color = color;
    this.intensity = intensity;
    this.type = 'directional';
    this.direction = new Vector3(direction).normalize().toArray() as [number, number, number];
    this.castShadows = getCastShadows(props);
  }

  /** @deprecated Use `castShadows`. Removed in v11. */
  get shadow(): boolean {
    return this.castShadows;
  }

  set shadow(value: boolean) {
    this.castShadows = value;
  }

  /** Returns the light as material shaders see it when drawing `layer`. */
  getProjectedLight(opts: {layer: Layer}): DirectionalLight {
    return this;
  }

  /** Returns the direction the light travels in `viewport`'s common space. */
  getProjectedDirection(viewport: Viewport): [number, number, number] {
    return this.direction;
  }
}
