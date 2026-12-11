// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import View, {CommonViewState, CommonViewProps} from './view';
import GlobeViewport from '../viewports/globe-viewport';
import WebMercatorViewport from '../viewports/web-mercator-viewport';
import GlobeController from '../controllers/globe-controller';
import {MAX_LATITUDE} from '@math.gl/geospatial/web-mercator';
import type {Parameters} from '@luma.gl/core';

const GLOBE_VIEW_DEFAULT_PARAMETERS: Parameters = {
  cullMode: 'back'
};

export type GlobeViewState = {
  /** Longitude of the map center */
  longitude: number;
  /** Latitude of the map center */
  latitude: number;
  /** Zoom level */
  zoom: number;
  /** Bearing in degrees, clockwise from north. Default `0` */
  bearing?: number;
  /** Pitch in degrees. Default `0` */
  pitch?: number;
  /** Min zoom, default `0` */
  minZoom?: number;
  /** Max zoom, default `20` */
  maxZoom?: number;
  /** Min pitch, default `0` */
  minPitch?: number;
  /** Max pitch, default `60` */
  maxPitch?: number;
  /** Viewport center offsets from lng, lat in meters */
  position?: number[];
  /** The near plane position */
  nearZ?: number;
  /** The far plane position */
  farZ?: number;
} & CommonViewState;

export type GlobeViewProps = {
  /** Scaler for the near plane, 1 unit equals to the height of the viewport. Default to `0.1`. Overwrites the `near` parameter. */
  nearZMultiplier?: number;
  /** Scaler for the far plane, 1 unit equals to the distance from the camera to the top edge of the screen. Default to `1.01`. Overwrites the `far` parameter. */
  farZMultiplier?: number;
  /** Lowest visible elevation in meters when GlobeView uses WebMercatorViewport above zoom 12. */
  minimumElevation?: number;
  /** Distance of the camera relative to viewport height. Default `1.5`. */
  altitude?: number;
} & CommonViewProps<GlobeViewState>;

export default class GlobeView extends View<GlobeViewState, GlobeViewProps> {
  static displayName = 'GlobeView';

  constructor(props: GlobeViewProps = {}) {
    super({
      ...props,
      parameters: {
        ...GLOBE_VIEW_DEFAULT_PARAMETERS,
        ...props.parameters
      }
    });
  }

  getViewportType(viewState: GlobeViewState) {
    // Web Mercator clamps at MAX_LATITUDE, and its `position` handling diverges from
    // GlobeViewport beyond that, so keep the globe projection near the poles.
    const withinMercatorRange = Math.abs(viewState.latitude ?? 0) <= MAX_LATITUDE;
    return viewState.zoom > 12 && withinMercatorRange ? WebMercatorViewport : GlobeViewport;
  }

  get ControllerType() {
    return GlobeController;
  }
}
