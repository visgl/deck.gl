// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import MapController from './map-controller';
import {MapState, MapStateProps} from './map-controller';
import type {ControllerProps, InteractionState} from './controller';

/**
 * Controller that extends MapController with terrain-aware behavior.
 * The camera smoothly follows terrain elevation during pan/zoom.
 */
export default class TerrainController extends MapController {
  /** Cached terrain altitude from depth picking at viewport center (smoothed) */
  private _terrainAltitude?: number = undefined;
  /** Raw (unsmoothed) terrain altitude from latest pick */
  private _terrainAltitudeTarget?: number = undefined;
  /** rAF handle for periodic terrain altitude picking */
  private _pickFrameId: number | null = null;
  /** Only one center readback may be in flight. */
  private _pickPending = false;
  /** Timestamp of last pick */
  private _lastPickTime: number = 0;

  setProps(
    props: ControllerProps &
      MapStateProps & {
        rotationPivot?: 'center' | '2d' | '3d';
        getAltitude?: (pos: [number, number]) => number | undefined;
      }
  ) {
    super.setProps({rotationPivot: '3d', ...props});

    // Periodically pick terrain altitude at the viewport center using rAF.
    // Keeps the altitude cache warm so interactions don't need expensive
    // synchronous GPU readbacks. rAF naturally pauses when tab is backgrounded.
    if (this._pickFrameId === null) {
      const loop = () => {
        this._pickFrameId = requestAnimationFrame(loop);
        const now = Date.now();
        if (now - this._lastPickTime > 500 && !this._pickPending && !this.isDragging()) {
          this._lastPickTime = now;
          void this._pickTerrainCenterAltitude();
        }
      };
      this._pickFrameId = requestAnimationFrame(loop);
    }
  }

  finalize() {
    if (this._pickFrameId !== null) {
      cancelAnimationFrame(this._pickFrameId);
      this._pickFrameId = null;
    }
    super.finalize();
  }

  protected updateViewport(
    newControllerState: MapState,
    extraProps: Record<string, any> | null = null,
    interactionState: InteractionState = {}
  ): void {
    // Not initialized yet — pass through to MapController
    if (this._terrainAltitude === undefined) {
      super.updateViewport(newControllerState, extraProps, interactionState);
      return;
    }

    // Smoothly blend toward target altitude
    const SMOOTHING = 0.05;
    this._terrainAltitude += (this._terrainAltitudeTarget! - this._terrainAltitude) * SMOOTHING;

    const viewportProps = newControllerState.getViewportProps();
    const pos = viewportProps.position || [0, 0, 0];
    extraProps = {
      ...extraProps,
      position: [pos[0], pos[1], this._terrainAltitude]
    };

    super.updateViewport(newControllerState, extraProps, interactionState);
  }

  /** Pick the center outside React render so the initial rebase can update view state. */
  private async _pickTerrainCenterAltitude(): Promise<void> {
    const props = this.props;
    const x = props.x + props.width / 2;
    const y = props.y + props.height / 2;
    const pending = this.pickPositionAsync?.(x, y);
    let coordinate: number[] | null | undefined;
    if (pending) {
      this._pickPending = true;
      try {
        coordinate = (await pending)?.coordinate;
      } finally {
        this._pickPending = false;
      }
      if (this._pickFrameId === null || this.isDragging()) {
        return;
      }
    } else {
      coordinate = this.pickPosition?.(x, y)?.coordinate;
    }
    if (!coordinate || !Number.isFinite(coordinate[2])) {
      return;
    }
    // The first sample emits a view state change, which would interrupt an active transition.
    if (this._terrainAltitude === undefined && this.transitionManager.getViewportInTransition()) {
      return;
    }
    // Off-center zoom shifts the target. Keep the sample only while it is still in view.
    if (props !== this.props) {
      const viewport = this.makeViewport(this.props);
      const [px, py, depth] = viewport.project(coordinate);
      if (
        Math.abs(depth) > 1 ||
        !viewport.containsPixel({x: px + viewport.x, y: py + viewport.y})
      ) {
        return;
      }
    }
    const altitude = coordinate[2];
    this._terrainAltitudeTarget = altitude;
    if (this._terrainAltitude !== undefined) {
      return;
    }
    this._terrainAltitude = altitude;
    // The camera can keep moving while the pick is pending. Rebase the current view.
    const state = {makeViewport: this.makeViewport, ...this.props, ...this.state};
    const rebaseProps = this._rebaseViewport(altitude, new this.ControllerState(state as any));
    if (rebaseProps) {
      // Keep internal state consistent with the rebased view after a React round-trip.
      super.updateViewport(new this.ControllerState({...state, ...rebaseProps} as any));
    }
  }

  /** Keep the camera in place when moving the current target to the sampled altitude. */
  private _rebaseViewport(
    altitude: number,
    newControllerState: MapState
  ): Record<string, any> | null {
    const viewportProps = newControllerState.getViewportProps();
    // A recreated controller can receive a view state already adjusted to the terrain.
    const [x, y, currentAltitude] = viewportProps.position || [0, 0, 0];
    if (altitude === currentAltitude) {
      return null;
    }

    const oldViewport = this.makeViewport(viewportProps);
    const cameraZ = oldViewport.cameraPosition[2];
    const oldHeight = cameraZ - oldViewport.center[2];
    const newHeight = cameraZ - altitude * oldViewport.distanceScales.unitsPerMeter[2];
    if (oldHeight <= 0 || newHeight <= 0) {
      return null;
    }

    const zoomDelta = Math.log2(oldHeight / newHeight);
    const newZoom = viewportProps.zoom + zoomDelta;
    const position = [x, y, altitude];
    const newViewport = this.makeViewport({
      ...viewportProps,
      zoom: newZoom,
      position
    });
    const {width, height} = viewportProps;
    const screenCenter: [number, number] = [width / 2, height / 2];
    const worldPoint = oldViewport.unproject(screenCenter, {targetZ: altitude});
    if (
      worldPoint &&
      'panByPosition3D' in newViewport &&
      typeof newViewport.panByPosition3D === 'function'
    ) {
      const adjusted = newViewport.panByPosition3D(worldPoint, screenCenter);
      return {position, zoom: newZoom, ...adjusted};
    }
    return null;
  }
}
