// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import View, {CommonViewState, CommonViewProps} from './view';
import GlobeViewport from '../viewports/globe-viewport';
import {GLOBE_EARTH_RADIUS} from '../viewports/globe-util';
import WebMercatorViewport from '../viewports/web-mercator-viewport';
import GlobeController from '../controllers/globe-controller';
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
  /** Min zoom, default `0` */
  minZoom?: number;
  /** Max zoom, default `20` */
  maxZoom?: number;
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
  /**
   * Experimental. Keep the globe at every zoom level, with camera-relative projection in the
   * shaders for float64-like precision near the camera. When `false` (default), the view switches
   * to a Web Mercator viewport above zoom 12. Not for use with an interleaved or overlaid base map.
   */
  _cameraRelative?: boolean;
  /**
   * Experimental. Radius of the sphere in meters, for a body other than the Earth. Altitudes and
   * sizes in meters scale with it; positions in longitude and latitude do not change. Default
   * `6370972`. With another radius, the view keeps the globe at every zoom level, because a
   * Web Mercator viewport has the Earth's scale.
   */
  _radius?: number;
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
    const {_cameraRelative, _radius = GLOBE_EARTH_RADIUS} = this.props;
    if (_cameraRelative || _radius !== GLOBE_EARTH_RADIUS) {
      return GlobeViewport;
    }
    return viewState.zoom > 12 ? WebMercatorViewport : GlobeViewport;
  }

  get ControllerType() {
    return GlobeController;
  }
}
