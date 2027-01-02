// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {clamp} from '@math.gl/core/matrix';
import {MAX_LATITUDE} from '@math.gl/geospatial/web-mercator';
import Controller, {type ControllerProps} from './controller';
import {applyRubberBand, getMaxBoundsExtents, getMaxBoundsRect} from './utils';

import {MapState, MapStateProps} from './map-controller';
import type {MapStateInternal} from './map-controller';
import {CONSTRAINT_AROUND, type ConstraintAround, type ConstraintContext} from './view-state';
import {mod} from '../utils/math-utils';
import LinearInterpolator from '../transitions/linear-interpolator';
import GlobeViewport, {zoomAdjust, GLOBE_RADIUS} from '../viewports/globe-viewport';
import {
  Globe,
  type CameraFrame,
  GLOBE_INERTIA_EASING,
  GlobeInertiaInterpolator
} from '../viewports/globe-util';

import type {MjolnirGestureEvent} from 'mjolnir.js';

const DEGREES_TO_RADIANS = Math.PI / 180;
const RADIANS_TO_DEGREES = 180 / Math.PI;
/** Maximum elastic overshoot in zoom levels. */
const ZOOM_RUBBER_BAND_RANGE = 1;

/** Returns the longitude equivalent to `longitude` that is within half a turn of `reference`. */
function alignLongitude(longitude: number, reference: number): number {
  return reference + mod(longitude - reference + 180, 360) - 180;
}

/**
 * Whether `maxBounds` limits longitude. Longitudes then stay on the bounds' numeric interval
 * instead of wrapping at ±180°, so an overshoot keeps its side of the bounds.
 */
function hasLongitudeBounds(maxBounds: MapStateProps['maxBounds']): boolean {
  return Boolean(maxBounds && maxBounds[1][0] - maxBounds[0][0] < 360);
}

/** Whether a spin could cross a geographic limit before reaching its endpoint. */
function limitsRotation(maxBounds: MapStateProps['maxBounds']): boolean {
  return Boolean(
    maxBounds && (hasLongitudeBounds(maxBounds) || maxBounds[0][1] > -90 || maxBounds[1][1] < 90)
  );
}

/**
 * Stop map gestures at the Mercator limit. A camera placed closer to a pole by the app
 * or by ball navigation can move away from the pole without jumping to the limit.
 */
function constrainMapLatitude(latitude: number, startLatitude: number): number {
  return clamp(
    latitude,
    Math.min(-MAX_LATITUDE, startLatitude),
    Math.max(MAX_LATITUDE, startLatitude)
  );
}

function degreesToPixels(angle: number, zoom: number = 0): number {
  const radians = Math.min(180, angle) * DEGREES_TO_RADIANS;
  const size = GLOBE_RADIUS * 2 * Math.sin(radians / 2);
  return size * Math.pow(2, zoom);
}

function pixelsToDegrees(pixels: number, zoom: number = 0): number {
  const size = pixels / Math.pow(2, zoom);
  const radians = Math.asin(Math.min(1, size / GLOBE_RADIUS / 2)) * 2;
  return radians * RADIANS_TO_DEGREES;
}

/** Globe-specific geometry captured at the start of a pan. */
type GlobeStateInternal = MapStateInternal & {
  /** Initial pointer position in screen pixels. */
  startPanPos?: [number, number];
  /** Camera frame and rotation axes at the start of the gesture. */
  startPanCameraFrame?: CameraFrame;
  /** Angular movement in radians per screen pixel. */
  startPanAngularRate?: number;
  /** Unwrapped longitude before bounds and resistance were applied to the last drag sample. */
  panLongitude?: number;
};

/** Maps globe gestures to camera positions and orientations. */
class GlobeState extends MapState {
  constructor(
    options: MapStateProps &
      GlobeStateInternal & {
        makeViewport: (props: Record<string, any>) => any;
        constraintContext?: ConstraintContext;
      }
  ) {
    const {
      startPanPos,
      startPanCameraFrame,
      startPanAngularRate,
      panLongitude,
      ...mapStateOptions
    } = options;
    // Resolve app positions on the bounds' interval, including longitudes several turns
    // away. On [170, 190], -169 means 191. Drag samples and transition frames already
    // carry their unwrapped side of the bounds, even when an overshoot passes 180°.
    const {maxBounds, longitude, constraintContext} = mapStateOptions;
    const resolveLongitude =
      panLongitude == null && (!constraintContext || constraintContext.mode === 'hard');
    if (resolveLongitude && maxBounds && hasLongitudeBounds(maxBounds)) {
      const midpoint = (maxBounds[0][0] + maxBounds[1][0]) / 2;
      if (Math.abs(longitude - midpoint) > 180) {
        mapStateOptions.longitude = alignLongitude(longitude, midpoint);
      }
    }
    mapStateOptions.normalize = false;
    super(mapStateOptions);

    const state = this.getState() as GlobeStateInternal;
    if (startPanPos !== undefined) state.startPanPos = startPanPos;
    if (startPanCameraFrame !== undefined) state.startPanCameraFrame = startPanCameraFrame;
    if (startPanAngularRate !== undefined) state.startPanAngularRate = startPanAngularRate;
    if (panLongitude !== undefined) state.panLongitude = panLongitude;
  }

  /** Choose pan axes from the navigation mode at the start of the gesture. */
  panStart({pos}: {pos: [number, number]}, constraintContext?: ConstraintContext): GlobeState {
    const {latitude, longitude, zoom, bearing = 0} = this.getViewportProps();
    const cameraFrame = Globe.cameraFrame(longitude, latitude, bearing);
    if (this.getViewportProps().navigation === 'map') {
      // Use geographic axes for locked navigation, including deliberately rotated maps.
      cameraFrame.axisHorizontal = [0, 0, 1];
      cameraFrame.axisVertical = Globe.cameraFrame(longitude, latitude, 0).axisVertical;
    }

    // Radians of arc per pixel, derived from zoom scale
    const scale = Math.pow(2, zoom - zoomAdjust(latitude, true));
    const angularRate = (0.25 / scale) * DEGREES_TO_RADIANS;

    return this._getUpdatedState(
      {
        startPanPos: pos,
        startPanCameraFrame: cameraFrame,
        startPanAngularRate: angularRate,
        panLongitude: longitude,
        startZoom: zoom
      },
      constraintContext
    ) as GlobeState;
  }

  /** Project the pointer displacement onto the map or rotate the full camera frame. */
  pan(
    {pos, startPos}: {pos: [number, number]; startPos?: [number, number]},
    constraintContext?: ConstraintContext
  ): GlobeState {
    const state = this.getState() as GlobeStateInternal;
    const startPanPos = state.startPanPos || startPos;
    if (!startPanPos) return this;

    const frame = state.startPanCameraFrame;
    const rate = state.startPanAngularRate;
    const startZoom = state.startZoom ?? this.getViewportProps().zoom;
    if (!frame || !rate) {
      return this;
    }

    const deltaX = startPanPos[0] - pos[0];
    const deltaY = startPanPos[1] - pos[1];
    const lockBearing = this.getViewportProps().navigation === 'map';
    let horizontalAngle = deltaX * rate;
    let verticalAngle = -deltaY * rate;
    if (lockBearing) {
      const bearing = frame.bearing * DEGREES_TO_RADIANS;
      // Resolve screen movement into geographic angles; compensate for smaller latitude circles.
      horizontalAngle =
        ((deltaX * Math.cos(bearing) - deltaY * Math.sin(bearing)) * rate) /
        Math.max(Math.cos(frame.latitude * DEGREES_TO_RADIANS), 0.25);
      const verticalDelta = -(deltaX * Math.sin(bearing) + deltaY * Math.cos(bearing)) * rate;
      const targetLatitude = frame.latitude + verticalDelta * RADIANS_TO_DEGREES;
      verticalAngle =
        (constrainMapLatitude(targetLatitude, frame.latitude) - frame.latitude) *
        DEGREES_TO_RADIANS;
    }
    const rotated = Globe.rotateFrame(frame, horizontalAngle, verticalAngle, lockBearing);
    const latitude = lockBearing
      ? constrainMapLatitude(rotated.latitude, frame.latitude)
      : rotated.latitude;
    const zoom = startZoom + zoomAdjust(latitude, true) - zoomAdjust(frame.latitude, true);

    // A rotated camera can move west during a positive horizontal rotation.
    // Follow successive geographic positions, even while the displayed value is clamped.
    const longitude = alignLongitude(rotated.longitude, state.panLongitude ?? frame.longitude);
    return this._getUpdatedState(
      {
        longitude,
        panLongitude: longitude,
        latitude,
        bearing: rotated.bearing,
        zoom
      },
      constraintContext
    ) as GlobeState;
  }

  /** Release the stored camera frame and gesture origin. */
  panEnd(constraintContext?: ConstraintContext): GlobeState {
    return this._getUpdatedState(
      {
        startPanPos: null,
        startPanCameraFrame: null,
        startPanAngularRate: null,
        panLongitude: null,
        startZoom: null
      },
      constraintContext
    ) as GlobeState;
  }

  /** Pan relative to the viewport center for keyboard navigation. */
  _panFromCenter(offset: [number, number], constraintContext?: ConstraintContext): GlobeState {
    const {width, height} = this.getViewportProps();
    const center: [number, number] = [width / 2, height / 2];
    return this.panStart({pos: center}, constraintContext)
      .pan({pos: [center[0] + offset[0], center[1] + offset[1]]}, constraintContext)
      .panEnd(constraintContext);
  }

  /** Apply the selected zoom anchor and enforce geographic bounds. */
  applyConstraints(
    props: Required<MapStateProps>,
    constraintContext?: ConstraintContext
  ): Required<MapStateProps> {
    const internalProps = props as typeof props & ConstraintAround;
    const constraintAround = internalProps[CONSTRAINT_AROUND];
    delete internalProps[CONSTRAINT_AROUND];
    const {latitude, maxBounds} = props;
    // Transition frames keep their values, so a rebound can start from the overshoot
    const preserve = constraintContext?.mode === 'preserve';
    const elastic = props.rubberBand && constraintContext?.mode === 'elastic';

    if (!preserve) {
      const zoom = this._constrainZoom(props.zoom, props);
      props.zoom = elastic ? applyRubberBand(props.zoom, zoom, ZOOM_RUBBER_BAND_RANGE) : zoom;
    }

    if (constraintAround) {
      const viewport = this.makeViewport(props);
      const {position, screenPosition} = constraintAround;
      if (!(viewport instanceof GlobeViewport) || props.navigation === 'map') {
        Object.assign(props, viewport.panByPosition(position, screenPosition));
      } else {
        const anchorStrength = viewport.getZoomAnchorStrength(screenPosition);
        if (anchorStrength > 0) {
          const currentCoordinates = viewport.unproject(screenPosition);
          const cameraFrame = Globe.cameraFrame(
            props.longitude,
            props.latitude,
            props.bearing || 0
          );
          const rotatedFrame = Globe.rotateFrameToMatch(
            cameraFrame,
            [currentCoordinates[0], currentCoordinates[1]],
            [position[0], position[1]],
            anchorStrength
          );
          props.longitude = alignLongitude(rotatedFrame.longitude, props.longitude);
          props.latitude = rotatedFrame.latitude;
          props.bearing = rotatedFrame.bearing;
        }
      }
    }

    if (!hasLongitudeBounds(maxBounds) && (props.longitude < -180 || props.longitude > 180)) {
      props.longitude = mod(props.longitude + 180, 360) - 180;
    }
    if (props.bearing < -180 || props.bearing > 180) {
      props.bearing = mod(props.bearing + 180, 360) - 180;
    }
    props.latitude = clamp(props.latitude, -90, 90);
    props.pitch = clamp(props.pitch, props.minPitch, props.maxPitch);

    const requestedLongitude = props.longitude;
    const requestedLatitude = props.latitude;
    const maxBoundsRect =
      maxBounds && !preserve
        ? getMaxBoundsRect(props.width, props.height, props.maxBoundsPadding)
        : null;
    if (maxBounds && maxBoundsRect) {
      // A negative target dimension is inverted and therefore has no legal interval.
      if (maxBoundsRect.width >= 0 && hasLongitudeBounds(maxBounds)) {
        props.longitude = clamp(props.longitude, maxBounds[0][0], maxBounds[1][0]);
      }
      if (maxBoundsRect.height >= 0) {
        props.latitude = clamp(props.latitude, maxBounds[0][1], maxBounds[1][1]);
      }
    }

    if (maxBounds && maxBoundsRect) {
      const viewport = this.makeViewport({...props, bearing: 0, pitch: 0});
      const screenExtents = getMaxBoundsExtents(
        viewport,
        [props.longitude, props.latitude],
        maxBoundsRect
      );
      // Match the viewport scale even if a fling would carry the camera over a pole.
      const effectiveZoom = props.zoom - zoomAdjust(latitude, true);
      const lngSpan = maxBounds[1][0] - maxBounds[0][0];
      const latSpan = maxBounds[1][1] - maxBounds[0][1];
      if (maxBoundsRect.height >= 0 && latSpan > 0 && latSpan < 180) {
        const heightDegrees = Math.min(
          pixelsToDegrees(maxBoundsRect.height, effectiveZoom),
          latSpan
        );
        const bottomDegrees = maxBoundsRect.height
          ? (heightDegrees * screenExtents.bottom) / maxBoundsRect.height
          : pixelsToDegrees(screenExtents.bottom, effectiveZoom);
        const topDegrees = maxBoundsRect.height
          ? (heightDegrees * screenExtents.top) / maxBoundsRect.height
          : pixelsToDegrees(screenExtents.top, effectiveZoom);
        props.latitude = clamp(
          props.latitude,
          maxBounds[0][1] + bottomDegrees,
          maxBounds[1][1] - topDegrees
        );
      }
      if (maxBoundsRect.width >= 0 && lngSpan > 0 && lngSpan < 360) {
        const widthDegrees = Math.min(
          pixelsToDegrees(
            maxBoundsRect.width / Math.cos(props.latitude * DEGREES_TO_RADIANS),
            effectiveZoom
          ),
          lngSpan
        );
        const leftDegrees = maxBoundsRect.width
          ? (widthDegrees * screenExtents.left) / maxBoundsRect.width
          : pixelsToDegrees(
              screenExtents.left / Math.cos(props.latitude * DEGREES_TO_RADIANS),
              effectiveZoom
            );
        const rightDegrees = maxBoundsRect.width
          ? (widthDegrees * screenExtents.right) / maxBoundsRect.width
          : pixelsToDegrees(
              screenExtents.right / Math.cos(props.latitude * DEGREES_TO_RADIANS),
              effectiveZoom
            );
        props.longitude = clamp(
          props.longitude,
          maxBounds[0][0] + leftDegrees,
          maxBounds[1][0] - rightDegrees
        );
      }
      if (elastic) {
        // Resist an overshoot over half the target size, as MapController does
        props.longitude = applyRubberBand(
          requestedLongitude,
          props.longitude,
          pixelsToDegrees(
            Math.max(0, maxBoundsRect.width) /
              2 /
              Math.max(Math.cos(requestedLatitude * DEGREES_TO_RADIANS), 1e-6),
            effectiveZoom
          )
        );
        props.latitude = applyRubberBand(
          requestedLatitude,
          props.latitude,
          pixelsToDegrees(Math.max(0, maxBoundsRect.height) / 2, effectiveZoom)
        );
      }
    }
    // maxBounds may extend past the globe's coordinate range.
    props.latitude = clamp(props.latitude, -90, 90);
    if (props.latitude !== latitude) {
      props.zoom += zoomAdjust(props.latitude, true) - zoomAdjust(latitude, true);
    }

    return props;
  }

  /** Keeps transitions inside the allowed longitude interval, even for wide bounds. */
  shortestPathFrom(viewState: MapState): MapStateProps {
    const props = super.shortestPathFrom(viewState);
    if (hasLongitudeBounds(props.maxBounds)) {
      // Longitude is on the bounds' interval, so the direct path stays inside them
      props.longitude = this.getViewportProps().longitude;
    }
    return props;
  }

  _constrainZoom(zoom: number, props?: Required<MapStateProps>): number {
    props ||= this.getViewportProps();
    const {maxZoom, maxBounds} = props;
    let {minZoom} = props;

    const shouldApplyMaxBounds = maxBounds !== null && props.width > 0 && props.height > 0;
    if (shouldApplyMaxBounds) {
      const maxBoundsRect = getMaxBoundsRect(props.width, props.height, props.maxBoundsPadding);
      const minLatitude = maxBounds[0][1];
      const maxLatitude = maxBounds[1][1];
      const fitLatitude =
        Math.sign(minLatitude) === Math.sign(maxLatitude)
          ? Math.min(Math.abs(minLatitude), Math.abs(maxLatitude))
          : 0;
      const ZOOM0 = zoomAdjust(0);
      const w =
        degreesToPixels(maxBounds[1][0] - maxBounds[0][0]) *
        Math.cos(fitLatitude * DEGREES_TO_RADIANS);
      const h = degreesToPixels(maxBounds[1][1] - maxBounds[0][1]);
      if (maxBoundsRect.width > 0 && w > 0) {
        minZoom = Math.max(minZoom, Math.log2(maxBoundsRect.width / w) + ZOOM0);
      }
      if (maxBoundsRect.height > 0 && h > 0) {
        minZoom = Math.max(minZoom, Math.log2(maxBoundsRect.height / h) + ZOOM0);
      }
      if (minZoom > maxZoom) minZoom = maxZoom;
    }

    const zoomAdjustment = zoomAdjust(props.latitude, true) - zoomAdjust(0, true);
    return clamp(zoom, minZoom + zoomAdjustment, maxZoom + zoomAdjustment);
  }
}

/** Handles map-style navigation and free rotation on a GlobeView. */
export default class GlobeController extends Controller<MapState> {
  ControllerState = GlobeState;

  transition = {
    transitionDuration: 300,
    transitionInterpolator: new LinearInterpolator({
      transitionProps: {
        compare: ['longitude', 'latitude', 'zoom', 'bearing', 'pitch'],
        required: ['longitude', 'latitude', 'zoom']
      }
    })
  };

  dragMode: 'pan' | 'rotate' = 'pan';

  /** Recent positions used to estimate pan velocity on release. */
  private _panHistory: Array<{longitude: number; latitude: number; timestamp: number}> = [];

  /** Update navigation policy without retaining gestures or inertia from the previous mode. */
  setProps(props: ControllerProps & MapStateProps): void {
    // Match GlobeState's default when ViewManager leaves controller options out of the
    // camera. Otherwise undefined vs null looks like an overshoot and cancels inertia.
    props.maxBounds ??= null;
    const previous = this.props as ControllerProps & MapStateProps;
    if (!previous || (props.navigation ?? 'map') === (previous.navigation ?? 'map')) {
      super.setProps(props);
      return;
    }

    // A controlled app can still hold a fling's destination when navigation changes.
    // Cancel at the displayed frame, preserving any explicit camera edits in this update.
    const displayed = this.transitionManager.getViewportInTransition();
    const oldViewState =
      displayed ??
      new this.ControllerState({...previous, makeViewport: this.makeViewport}).getViewportProps();
    props = {...props, transitionDuration: 0};
    if (displayed) {
      for (const key of ['longitude', 'latitude', 'zoom', 'bearing', 'pitch'] as const) {
        if (props[key] === previous[key]) {
          props[key] = displayed[key];
        }
      }
    }
    this._panHistory = [];
    this._cancelInteraction();
    super.setProps(props);
    this.updateViewport(
      new this.ControllerState({
        ...props,
        makeViewport: this.makeViewport,
        // A displayed overshoot stays on its side of the bounds when changing modes.
        constraintContext:
          displayed && displayed.longitude === props.longitude ? {mode: 'rebound'} : undefined
      }),
      {transitionDuration: 0},
      {},
      oldViewState
    );
  }

  protected _onPanStart(event: MjolnirGestureEvent): boolean {
    this._panHistory = [];
    return super._onPanStart(event);
  }

  protected _onMultiPanStart(event: MjolnirGestureEvent): boolean {
    this._panHistory = [];
    return super._onMultiPanStart(event);
  }

  /** Track each pan sample and apply resistance during the drag. */
  protected _onPanMove(event: MjolnirGestureEvent): boolean {
    if (!this.dragPan) {
      return false;
    }
    const pos = this.getCenter(event);
    const newControllerState = this.controllerState.pan(
      {pos},
      this._getConstraintContext('pan', 'update')
    );
    this.updateViewport(
      newControllerState,
      {transitionDuration: 0},
      {
        isDragging: true,
        isPanning: true
      }
    );

    const {longitude, latitude} = newControllerState.getViewportProps();
    this._panHistory.push({longitude, latitude, timestamp: Date.now()});
    if (this._panHistory.length > 5) {
      this._panHistory.shift();
    }

    return true;
  }

  /** Continue a released pan in its original navigation mode. */
  protected _onPanMoveEnd(event: MjolnirGestureEvent): boolean {
    const constraintContext = this._getConstraintContext('pan', 'end');
    const settledState = this.controllerState.panEnd(constraintContext);
    const reboundTransition = this._getReboundTransition(constraintContext, settledState);
    if (reboundTransition) {
      this._panHistory = [];
      this.updateViewport(settledState, reboundTransition, {isDragging: false, isPanning: true});
      return true;
    }
    const {inertia} = this;
    if (this.dragPan && inertia && this._panHistory.length >= 2) {
      const first = this._panHistory[0];
      const last = this._panHistory[this._panHistory.length - 1];
      const dt = last.timestamp - first.timestamp;

      if (dt > 0) {
        const viewportProps = this.controllerState.getViewportProps();
        // Compute velocity from the actual positions the globe was at
        const angularDistance = Globe.angularDistance(first, last);
        const angularVelocity = angularDistance / dt;

        if (angularVelocity > 1e-6) {
          const {navigation, maxBounds} = viewportProps;
          let interpolator: GlobeInertiaInterpolator;
          let endLongitude: number;
          let endLatitude: number;

          if (navigation === 'map' || limitsRotation(maxBounds)) {
            // With bounds, extrapolate the signed movement before constraining the target.
            // A full spin could pass a pole and put the endpoint behind the release point.
            const longitudeDelta = mod(last.longitude - first.longitude + 180, 360) - 180;
            const latitudeDelta = last.latitude - first.latitude;
            endLongitude = viewportProps.longitude + (longitudeDelta * inertia) / (2 * dt);
            const latitude = viewportProps.latitude + (latitudeDelta * inertia) / (2 * dt);
            endLatitude =
              navigation === 'map'
                ? constrainMapLatitude(latitude, viewportProps.latitude)
                : clamp(latitude, -90, 90);
            if (maxBounds && hasLongitudeBounds(maxBounds)) {
              // Clamp before handing the target to the transition. A long fling could
              // otherwise be mistaken for a wrapped app position on the opposite edge.
              endLongitude = clamp(endLongitude, maxBounds[0][0], maxBounds[1][0]);
              interpolator = new GlobeInertiaInterpolator({});
            } else {
              interpolator = new GlobeInertiaInterpolator({targetLongitude: endLongitude});
            }
          } else {
            // Spin around one fixed axis so position and up stay in the same
            // rigid camera frame through poles and across the antimeridian.
            const totalAngle = (angularVelocity * inertia) / 2;
            const axis = Globe.greatCircleAxis(first, last);
            const currentFrame = Globe.cameraFrame(
              viewportProps.longitude,
              viewportProps.latitude,
              viewportProps.bearing || 0
            );
            const endFrame = Globe.rotateFrame(
              {...currentFrame, axisHorizontal: axis},
              totalAngle,
              0
            );
            endLongitude = endFrame.longitude;
            endLatitude = clamp(endFrame.latitude, -90, 90);
            interpolator = new GlobeInertiaInterpolator({axis, totalAngle});
          }

          this.updateViewport(
            settledState,
            {
              transitionInterpolator: interpolator,
              transitionDuration: inertia,
              transitionEasing: GLOBE_INERTIA_EASING,
              longitude: endLongitude,
              latitude: endLatitude,
              zoom:
                viewportProps.zoom +
                zoomAdjust(endLatitude, true) -
                zoomAdjust(viewportProps.latitude, true)
            },
            {
              isDragging: false,
              isPanning: true
            }
          );
          this._panHistory = [];
          return true;
        }
      }
    }

    this._panHistory = [];
    this.updateViewport(settledState, null, {
      isDragging: false,
      isPanning: false
    });
    return true;
  }
}
