// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {DirectionalLight} from './directional-light';
import {getSunDirection} from '@math.gl/earth/sun';

import type Layer from '../../lib/layer';
import type Viewport from '../../viewports/viewport';

/** Props for {@link SunLight}. */
export type SunLightOptions = {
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
  /**
   * The time at which to position the sun. Either a Date object or a timestamp (milliseconds elapsed since unix time 0)
   */
  timestamp: number | Date;
  /** Render shadows cast by this light when it is part of a `LightingEffect`.
   * @default false
   */
  castShadows?: boolean;
  /** @deprecated Use `castShadows`. Removed in v11. */
  _shadow?: boolean;
};

/** A directional light whose direction follows the sun at `timestamp` for the current view. */
export default class SunLight extends DirectionalLight {
  /** The time at which to position the sun. */
  timestamp: number | Date;

  constructor(opts: SunLightOptions) {
    super(opts);

    this.timestamp = opts.timestamp;
  }

  /** Returns the light with its direction projected for the layer's viewport. */
  getProjectedLight({layer}: {layer: Layer}): DirectionalLight {
    this.direction = this.getProjectedDirection(layer.context.viewport);
    return this;
  }

  /** Returns the sun direction in `viewport`'s common space, rotated to the globe on `GlobeView`. */
  getProjectedDirection(viewport: Viewport): [number, number, number] {
    const isGlobe = viewport.crs?.coordinateFrame === 'geocentric';

    if (isGlobe) {
      // Rotate vector to align with the direction of the globe projection (up at lon:0,lat:0 is [0, -1, 0])
      const [x, y, z] = getSunDirection(this.timestamp, 0, 0);
      return [x, -z, y];
    }
    // @ts-expect-error longitude and latitude are not defined on all viewports
    const {latitude, longitude} = viewport;
    return getSunDirection(this.timestamp, latitude, longitude) as [number, number, number];
  }
}
