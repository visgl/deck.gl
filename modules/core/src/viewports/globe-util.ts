// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {clamp, Quaternion} from '@math.gl/core/matrix';
import {vec3} from '@math.gl/core/matrix';
import TransitionInterpolator from '../transitions/transition-interpolator';
import {MAX_LATITUDE} from '@math.gl/geospatial/web-mercator';
import {geocentric} from '@math.gl/geospatial/projection-projections-geocent';
import type {
  CRSConversion,
  CRSDescriptor,
  CRSRenderingScale
} from '@math.gl/geospatial/projection-core';

const DEGREES_TO_RADIANS = Math.PI / 180;
const RADIANS_TO_DEGREES = 180 / Math.PI;

// Retain the existing globe radius during the CRS transition.
export const GLOBE_EARTH_RADIUS = 6370972;
const DISTANCE_SCALE: CRSRenderingScale = [1, 1, 1];
const parameters = {proj: 'geocent', R: String(GLOBE_EARTH_RADIUS), datum: 'none'};
const projection = geocentric.create({
  semiMajorAxis: GLOBE_EARTH_RADIUS,
  semiMinorAxis: GLOBE_EARTH_RADIUS,
  eccentricitySquared: 0,
  parameters
});

function convert(transform: (coordinate: number[]) => number[]): CRSConversion {
  return ((coordinate, output?) => {
    const converted = transform(Array.from(coordinate));
    if (!output) return converted;
    for (let index = 0; index < converted.length; index++) output[index] = converted[index];
    return output;
  }) as CRSConversion;
}

/** Standard geocentric metre coordinates on the existing deck.gl sphere.
 * Common-space orientation and radius remain the responsibility of GlobeViewport.
 */
export const GLOBE_CRS: CRSDescriptor = {
  signature: `+proj=geocent +R=${GLOBE_EARTH_RADIUS} +datum=none`,
  coordinateFrame: 'geocentric',
  projection: 'geocent',
  parameters,
  ellipsoid: {semiMajorAxis: GLOBE_EARTH_RADIUS, semiMinorAxis: GLOBE_EARTH_RADIUS},
  axis: 'enu',
  xUnit: {name: 'meters', metersPerUnit: 1},
  yUnit: {name: 'meters', metersPerUnit: 1},
  zUnit: {name: 'meters', metersPerUnit: 1},
  lossy: false,
  renderingBounds: [
    [-GLOBE_EARTH_RADIUS, -GLOBE_EARTH_RADIUS, -GLOBE_EARTH_RADIUS],
    [GLOBE_EARTH_RADIUS, GLOBE_EARTH_RADIUS, GLOBE_EARTH_RADIUS]
  ],
  renderingScale: DISTANCE_SCALE,
  getRenderingScale: () => DISTANCE_SCALE,
  converter: {
    WGS84: {
      from: convert(coordinate => {
        const result = projection.forward3D!([
          coordinate[0] * DEGREES_TO_RADIANS,
          coordinate[1] * DEGREES_TO_RADIANS,
          coordinate[2] ?? 0
        ]);
        [coordinate[0], coordinate[1], coordinate[2]] = result;
        return coordinate;
      }),
      to: convert(coordinate => {
        const result = projection.inverse3D!([coordinate[0], coordinate[1], coordinate[2]]);
        coordinate[0] = result[0] / DEGREES_TO_RADIANS;
        coordinate[1] = result[1] / DEGREES_TO_RADIANS;
        coordinate[2] = result[2];
        return coordinate;
      }),
      normalize: convert(coordinate => {
        const longitude = coordinate[0];
        coordinate[0] =
          Math.abs(longitude) <= 180 ? longitude : ((((longitude + 180) % 360) + 360) % 360) - 180;
        coordinate[1] = Math.max(-90, Math.min(90, coordinate[1]));
        return coordinate;
      })
    }
  }
};

export function zoomAdjust(latitude: number, clampToPoles?: boolean): number {
  if (clampToPoles) {
    latitude = Math.max(Math.min(latitude, MAX_LATITUDE), -MAX_LATITUDE);
  }
  const scaleAdjust = Math.PI * Math.cos((latitude * Math.PI) / 180);
  return Math.log2(scaleAdjust);
}

type Vec3 = number[];

export type CameraFrame = {
  /** Unit-sphere position */
  position: Vec3;
  /** Camera up direction (tangent to sphere) */
  up: Vec3;
  /** Rotation axis for horizontal drag */
  axisHorizontal: Vec3;
  /** Rotation axis for vertical drag */
  axisVertical: Vec3;
  /** Longitude in degrees */
  longitude: number;
  /** Latitude in degrees */
  latitude: number;
  /** Bearing in degrees */
  bearing: number;
};

/**
 * Static utility methods for sphere geometry on the unit globe.
 * Used by GlobeState and the globe inertia interpolators.
 */
export class Globe {
  /** Convert (lng, lat) in degrees to a unit-sphere position */
  static toPosition(lng: number, lat: number): Vec3 {
    const phi = lat * DEGREES_TO_RADIANS;
    const lam = lng * DEGREES_TO_RADIANS;
    const cp = Math.cos(phi);
    return [cp * Math.cos(lam), cp * Math.sin(lam), Math.sin(phi)];
  }

  /** Convert a unit-sphere position to [lng, lat] in degrees */
  static toLngLat(v: Vec3): [number, number] {
    return [
      Math.atan2(v[1], v[0]) * RADIANS_TO_DEGREES,
      Math.asin(clamp(v[2], -1, 1)) * RADIANS_TO_DEGREES
    ];
  }

  /** North and East tangent vectors at a given (lng, lat) */
  static tangentBasis(lng: number, lat: number): {N: Vec3; E: Vec3} {
    const phi = lat * DEGREES_TO_RADIANS;
    const lam = lng * DEGREES_TO_RADIANS;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const sl = Math.sin(lam);
    const cl = Math.cos(lam);
    return {
      N: [-sp * cl, -sp * sl, cp],
      E: [-sl, cl, 0]
    };
  }

  /** Camera "up" direction on the unit sphere for a given bearing */
  static upVector(lng: number, lat: number, bearing: number): Vec3 {
    const {N, E} = Globe.tangentBasis(lng, lat);
    const b = bearing * DEGREES_TO_RADIANS;
    const cb = Math.cos(b);
    const sb = Math.sin(b);
    return [N[0] * cb + E[0] * sb, N[1] * cb + E[1] * sb, N[2] * cb + E[2] * sb];
  }

  /** Bearing (degrees) from a camera up vector at a given lng/lat */
  static bearing(upVector: Vec3, lng: number, lat: number): number {
    const {N, E} = Globe.tangentBasis(lng, lat);
    return Math.atan2(vec3.dot(upVector, E), vec3.dot(upVector, N)) * RADIANS_TO_DEGREES;
  }

  /** Camera frame for panning at a given position/bearing */
  static cameraFrame(lng: number, lat: number, bearing: number): CameraFrame {
    const position = Globe.toPosition(lng, lat);
    const up = Globe.upVector(lng, lat, bearing);
    const {N, E} = Globe.tangentBasis(lng, lat);
    const b = bearing * DEGREES_TO_RADIANS;
    const cb = Math.cos(b);
    const sb = Math.sin(b);
    const right: Vec3 = [E[0] * cb - N[0] * sb, E[1] * cb - N[1] * sb, E[2] * cb - N[2] * sb];
    return {
      position,
      up,
      axisHorizontal: vec3.cross([], position, right),
      axisVertical: vec3.cross([], position, up),
      longitude: lng,
      latitude: lat,
      bearing
    };
  }

  /** Angular distance in radians between two lng/lat points (great circle arc) */
  static angularDistance(
    a: {longitude: number; latitude: number},
    b: {longitude: number; latitude: number}
  ): number {
    const pa = Globe.toPosition(a.longitude, a.latitude);
    const pb = Globe.toPosition(b.longitude, b.latitude);
    return Math.acos(clamp(vec3.dot(pa, pb), -1, 1));
  }

  /** Normalized rotation axis of the great circle between two lng/lat points */
  static greatCircleAxis(
    a: {longitude: number; latitude: number},
    b: {longitude: number; latitude: number}
  ): Vec3 {
    const pa = Globe.toPosition(a.longitude, a.latitude);
    const pb = Globe.toPosition(b.longitude, b.latitude);
    return vec3.normalize([], vec3.cross([], pa, pb));
  }

  /** Rotate a vector around a unit axis by an angle (radians) using quaternions */
  static rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
    const q = new Quaternion().fromAxisRotation(axis, angle);
    return vec3.transformQuat([], v, q) as Vec3;
  }

  /**
   * Rotate a camera frame by horizontal/vertical angles (radians).
   * Returns a new frame with updated position, up, longitude, latitude,
   * and bearing. If lockBearing is true, preserve the input bearing and rebuild
   * the up vector at the new position to match it.
   */
  static rotateFrame(
    frame: CameraFrame,
    horizontalAngle: number,
    verticalAngle: number,
    lockBearing?: boolean
  ): CameraFrame {
    let position = Globe.rotate(frame.position, frame.axisHorizontal, horizontalAngle);
    position = Globe.rotate(position, frame.axisVertical, verticalAngle);
    const [longitude, latitude] = Globe.toLngLat(position);
    let up: Vec3;
    let bearing: number;
    if (lockBearing) {
      bearing = frame.bearing;
      up = Globe.upVector(longitude, latitude, bearing);
    } else {
      up = Globe.rotate(frame.up, frame.axisHorizontal, horizontalAngle);
      up = Globe.rotate(up, frame.axisVertical, verticalAngle);
      bearing = Globe.bearing(up, longitude, latitude);
    }

    return {
      ...frame, // preserve axes
      position,
      up,
      longitude,
      latitude,
      bearing
    };
  }

  /**
   * Rotate a camera frame so one globe position moves toward another.
   * The position and camera up vector share one rigid-body rotation, allowing
   * bearing to evolve continuously as the camera moves around the sphere.
   */
  static rotateFrameToMatch(
    frame: CameraFrame,
    currentCoordinates: [number, number],
    targetCoordinates: [number, number],
    strength: number = 1
  ): CameraFrame {
    const currentPosition = Globe.toPosition(...currentCoordinates);
    const targetPosition = Globe.toPosition(...targetCoordinates);
    let rotationAxis = vec3.cross([], currentPosition, targetPosition);
    const axisLength = vec3.len(rotationAxis);
    const cosine = clamp(vec3.dot(currentPosition, targetPosition), -1, 1);

    if (axisLength < 1e-12) {
      if (cosine > 0) {
        return frame;
      }
      rotationAxis = vec3.cross([], currentPosition, frame.up);
      if (vec3.len(rotationAxis) < 1e-12) {
        rotationAxis = vec3.cross([], currentPosition, frame.axisVertical);
      }
    }

    vec3.normalize(rotationAxis, rotationAxis);
    const angle = Math.atan2(axisLength, cosine) * clamp(strength, 0, 1);
    const position = Globe.rotate(frame.position, rotationAxis, angle);
    const up = Globe.rotate(frame.up, rotationAxis, angle);
    const [longitude, latitude] = Globe.toLngLat(position);

    return {
      ...frame,
      position,
      up,
      longitude,
      latitude,
      bearing: Globe.bearing(up, longitude, latitude)
    };
  }
}

// Exponential decay easing — models viscous friction on a spinning sphere.
const INERTIA_DECAY = 5;
const INERTIA_NORM = 1 / (1 - Math.exp(-INERTIA_DECAY));
export const GLOBE_INERTIA_EASING = (t: number) =>
  (1 - Math.exp(-INERTIA_DECAY * t)) * INERTIA_NORM;

/**
 * Inertia interpolator for the globe. Two modes:
 * - Linear (bearing locked): uses the constrained endpoint unless an unwrapped
 *   longitude is supplied to preserve a long turn across the antimeridian.
 * - Rotation (free bearing): rigid body spin around a fixed axis with
 *   bearing tracked via the up vector.
 */
export class GlobeInertiaInterpolator extends TransitionInterpolator {
  private _mode: 'linear' | 'rotation';
  private _targetLongitude?: number;
  private _axis?: number[];
  private _totalAngle?: number;
  private _startFrame!: CameraFrame;
  private _startZoom!: number;

  /** Omit the longitude override when the controller limits the turn to its bounds. */
  constructor(opts: {targetLongitude?: number} | {axis: number[]; totalAngle: number}) {
    const isRotation = 'axis' in opts;
    super({
      compare: ['longitude', 'latitude'],
      extract: isRotation
        ? ['longitude', 'latitude', 'zoom', 'bearing']
        : ['longitude', 'latitude', 'zoom'],
      required: ['longitude', 'latitude']
    });
    if (isRotation) {
      this._mode = 'rotation';
      this._axis = opts.axis;
      this._totalAngle = opts.totalAngle;
    } else {
      this._mode = 'linear';
      this._targetLongitude = opts.targetLongitude;
    }
  }

  initializeProps(
    startProps: Record<string, any>,
    endProps: Record<string, any>
  ): {start: Record<string, any>; end: Record<string, any>} {
    const result = super.initializeProps(startProps, endProps);
    this._startZoom = startProps.zoom;
    if (this._mode === 'rotation') {
      this._startFrame = {
        ...Globe.cameraFrame(startProps.longitude, startProps.latitude, startProps.bearing || 0),
        axisHorizontal: this._axis!
      };
    } else if (this._targetLongitude !== undefined) {
      result.end.longitude = this._targetLongitude;
    }
    return result;
  }

  interpolateProps(
    startProps: Record<string, any>,
    endProps: Record<string, any>,
    t: number
  ): Record<string, any> {
    if (this._mode === 'rotation') {
      const {longitude, latitude, bearing} = Globe.rotateFrame(
        this._startFrame,
        this._totalAngle! * t,
        0
      );
      const zoom =
        this._startZoom + zoomAdjust(latitude, true) - zoomAdjust(this._startFrame.latitude, true);
      return {bearing, longitude, latitude, zoom};
    }
    const longitude = startProps.longitude + (endProps.longitude - startProps.longitude) * t;
    const latitude = startProps.latitude + (endProps.latitude - startProps.latitude) * t;
    const zoom =
      this._startZoom + zoomAdjust(latitude, true) - zoomAdjust(startProps.latitude, true);
    return {longitude, latitude, zoom};
  }
}
