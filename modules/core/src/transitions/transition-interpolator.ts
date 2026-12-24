// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {equals} from '@math.gl/core/matrix';
import assert from '../utils/assert';

/** Defaults for optional map camera props during comparison and interpolation. */
export const MAP_TRANSITION_DEFAULTS = {
  bearing: 0,
  pitch: 0,
  roll: 0,
  position: [0, 0, 0]
};

export default abstract class TransitionInterpolator {
  protected _propsToCompare: string[];
  protected _propsToExtract: string[];
  protected _requiredProps?: string[];
  /** Values to compare when either state omits an optional prop. */
  protected _propDefaults?: Record<string, number | number[]>;

  /**
   * @param opts {array|object}
   * @param opts.compare {array} - prop names used in equality check
   * @param opts.extract {array} - prop names needed for interpolation
   * @param opts.required {array} - prop names that must be supplied
   * alternatively, supply one list of prop names as `opts` if all of the above are the same.
   */
  constructor(opts: {compare: string[]; extract?: string[]; required?: string[]}) {
    const {compare, extract, required} = opts;

    this._propsToCompare = compare;
    this._propsToExtract = extract || compare;
    this._requiredProps = required;
  }

  /**
   * Compares the selected props using the interpolator's defaults for optional values.
   * @param currentProps {object} - a list of viewport props
   * @param nextProps {object} - a list of viewport props
   * @returns {bool} - true if two props are equivalent
   */
  arePropsEqual(currentProps: Record<string, any>, nextProps: Record<string, any>): boolean {
    for (const key of this._propsToCompare) {
      let currentValue = currentProps[key];
      let nextValue = nextProps[key];
      const defaultValue = this._propDefaults?.[key];
      if (defaultValue !== undefined && !this._requiredProps?.includes(key)) {
        currentValue ??= defaultValue;
        nextValue ??= defaultValue;
      } else if (!(key in currentProps) || !(key in nextProps)) {
        return false;
      }
      if (!equals(currentValue, nextValue)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Called before transition starts to validate/pre-process start and end props
   * @param startProps {object} - a list of starting viewport props
   * @param endProps {object} - a list of target viewport props
   * @returns {Object} {start, end} - start and end props to be passed
   *   to `interpolateProps`
   */
  initializeProps(
    startProps: Record<string, any>,
    endProps: Record<string, any>
  ): {
    start: Record<string, any>;
    end: Record<string, any>;
  } {
    const startViewStateProps = {};
    const endViewStateProps = {};

    for (const key of this._propsToExtract) {
      if (key in startProps || key in endProps) {
        startViewStateProps[key] = startProps[key];
        endViewStateProps[key] = endProps[key];
      }
    }

    this._checkRequiredProps(startViewStateProps);
    this._checkRequiredProps(endViewStateProps);

    return {start: startViewStateProps, end: endViewStateProps};
  }

  /**
   * Returns viewport props in transition
   * @param startProps {object} - a list of starting viewport props
   * @param endProps {object} - a list of target viewport props
   * @param t {number} - a time factor between [0, 1]
   * @returns {object} - a list of interpolated viewport props
   */
  abstract interpolateProps(
    startProps: Record<string, any>,
    endProps: Record<string, any>,
    t: number
  ): Record<string, any>;

  /**
   * Returns transition duration
   * @param startProps {object} - a list of starting viewport props
   * @param endProps {object} - a list of target viewport props
   * @returns {Number} - transition duration in milliseconds
   */
  getDuration(startProps: Record<string, any>, endProps: Record<string, any>): number {
    return endProps.transitionDuration;
  }

  _checkRequiredProps(props) {
    if (!this._requiredProps) {
      return;
    }

    this._requiredProps.forEach(propName => {
      const value = props[propName];
      assert(
        Number.isFinite(value) || Array.isArray(value),
        `${propName} is required for transition`
      );
    });
  }
}
