// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import View from './view';
import {
  defaultProjectionEngine,
  getProjectionExecutionKey,
  isCRSDescriptor,
  resolveCRS
} from '../utils/crs';
import {deepEqual} from '../utils/deep-equal';
import type {
  CRSEngine,
  CRSDescriptor,
  TypeScriptCRSInput
} from '@math.gl/geospatial/projection-core';
import type {CommonViewProps, CommonViewState} from './view';
import CustomProjectionViewport from '../viewports/custom-projection-viewport';
import type {CustomProjectionViewportOptions} from '../viewports/custom-projection-viewport';
import CustomProjectionController from '../controllers/custom-projection-controller';

/** World-coordinate center and zoom with MapView-style pitch and bearing. */
export type CustomProjectionViewState = {
  /** Center in WGS84 longitude/latitude coordinates. Navigation fixes its Z component at zero. */
  center: [number, number, number];
  /** Zoom level; one increment doubles the scale. */
  zoom: number;
  /** Map pitch in degrees. Default 0. */
  pitch?: number;
  /** Map bearing in degrees. Default 0. */
  bearing?: number;
  /** Minimum zoom. Default -Infinity. */
  minZoom?: number;
  /** Maximum zoom. Default Infinity. */
  maxZoom?: number;
  /** Minimum pitch, constrained to [0, 85]. Default 0. */
  minPitch?: number;
  /** Maximum pitch, constrained to [minPitch, 85]. Default 85. */
  maxPitch?: number;
} & CommonViewState;
/** Configuration for a custom planar projection. */
export type CustomProjectionViewProps = CommonViewProps<CustomProjectionViewState> &
  Pick<CustomProjectionViewportOptions, 'orthographic'> & {
    /** Planar CRS definition or immutable prepared math.gl descriptor with a WGS84 converter. */
    crs: TypeScriptCRSInput | CRSDescriptor;
  };

/** A planar WGS84 view with a target CRS resolved by math.gl.
 * @experimental Exported as `_CustomProjectionView`; this API may change.
 */
export default class CustomProjectionView extends View<
  CustomProjectionViewState,
  CustomProjectionViewProps
> {
  static displayName = 'CustomProjectionView';
  // Private slots can hold async state even though View seals its public properties.
  /** Independent targets for a view shared by Deck instances with different engines. */
  #targets = new WeakMap<CRSEngine, CRSDescriptor | Promise<void>>();
  /** Standalone viewport calls use the most recently initialized engine. */
  #engine: CRSEngine = defaultProjectionEngine;
  constructor(props: CustomProjectionViewProps) {
    super(props);
  }
  /** Compare CRS definition contents while retaining ordinary View prop equality. */
  equals(view: this): boolean {
    if (this === view) return true;
    if (this.constructor !== view.constructor) return false;
    // Structured CRS definitions can nest more deeply than View's layout and controller props.
    // `id` is an own prop only when it was passed, so compare props with their resolved ids.
    const {crs, ...props} = {...this.props, id: this.id};
    const {crs: otherCrs, ...otherProps} = {...view.props, id: view.id};
    if (!deepEqual(props, otherProps, 2)) return false;
    if (isCRSDescriptor(crs)) {
      if (!isCRSDescriptor(otherCrs)) return false;
      try {
        return (
          getProjectionExecutionKey(crs) === getProjectionExecutionKey(otherCrs) &&
          deepEqual(crs.renderingBounds, otherCrs.renderingBounds, -1)
        );
      } catch {
        // Let initialize report an invalid descriptor through ViewManager.onError.
        return false;
      }
    }
    return !isCRSDescriptor(otherCrs) && deepEqual(crs, otherCrs, -1);
  }
  /** Resolve the target CRS once per engine. Standalone calls default to math.gl. */
  initialize({
    projectionEngine = defaultProjectionEngine
  }: {
    projectionEngine?: CRSEngine;
  } = {}): void | Promise<void> {
    this.#engine = projectionEngine;
    const target = this.#targets.get(projectionEngine);
    if (target) return target instanceof Promise ? target : undefined;
    const {crs} = this.props;
    const resolved = isCRSDescriptor(crs) ? crs : resolveCRS(crs, projectionEngine);
    const setCrs = (crs: CRSDescriptor | null) => {
      if (!crs || crs.coordinateFrame !== 'projected') {
        throw new Error('CustomProjectionView requires a projected CRS');
      }
      getProjectionExecutionKey(crs);
      this.#targets.set(projectionEngine, crs);
    };
    if (resolved instanceof Promise) {
      const pending = resolved.then(setCrs).catch(error => {
        this.#targets.delete(projectionEngine);
        throw error;
      });
      this.#targets.set(projectionEngine, pending);
      return pending;
    }
    setCrs(resolved);
  }
  getViewportType() {
    return CustomProjectionViewport;
  }
  get ControllerType() {
    return CustomProjectionController;
  }
  /** Use the specified engine, or the one most recently passed to initialize. */
  makeViewport(options: {
    width: number;
    height: number;
    viewState: CustomProjectionViewState;
    projectionEngine?: CRSEngine;
  }) {
    const target = this.#targets.get(options.projectionEngine ?? this.#engine);
    const viewState = this.filterViewState(options.viewState);
    const dimensions = this.getDimensions(options);
    if (!dimensions.width || !dimensions.height || !target || target instanceof Promise)
      return null;
    const {crs, ...viewportProps} = this.props;
    return new CustomProjectionViewport({
      ...viewState,
      ...viewportProps,
      // Spreading props drops the default `id`, which lives on the prototype
      id: this.id,
      ...dimensions,
      crs: target,
      padding: dimensions.padding
    });
  }
}
