// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  ACCESSOR_QUERIES_SYMBOL,
  ROW_ACCESSOR_COLUMNS_SYMBOL,
  COMPONENT_SYMBOL,
  PROP_TYPES_SYMBOL,
  ASYNC_ORIGINAL_SYMBOL,
  ASYNC_RESOLVED_SYMBOL,
  ASYNC_DEFAULTS_SYMBOL
} from './constants';
import type {Vector} from 'apache-arrow';
import {PropType} from './prop-types';
import type ComponentState from './component-state';
import {createProps} from './create-props';

let counter = 0;

export type StatefulComponentProps<PropsT extends {}> = PropsT & {
  id: string;
  [COMPONENT_SYMBOL]: Component<PropsT>;
  [ACCESSOR_QUERIES_SYMBOL]?: Record<string, {sql: string; column?: Vector}>;
  [ROW_ACCESSOR_COLUMNS_SYMBOL]?: Record<string, Vector>;
  [PROP_TYPES_SYMBOL]: Record<string, PropType>;
  [ASYNC_DEFAULTS_SYMBOL]: Partial<PropsT>;
  [ASYNC_ORIGINAL_SYMBOL]: Partial<PropsT>;
  [ASYNC_RESOLVED_SYMBOL]: Partial<PropsT>;
};

export default class Component<PropsT extends {} = {}> {
  static componentName: string = 'Component';
  static defaultProps: Readonly<{}> = {};

  id: string;
  /** Values currently exposed to lifecycle methods and other consumers. */
  props: StatefulComponentProps<PropsT>;
  /** @internal Caller props retained for cloning and clearing derived values. */
  readonly _originalProps: StatefulComponentProps<PropsT>;
  count: number;
  /** State attached by the lifecycle owner during initialization. */
  internalState: ComponentState<this> | null = null;

  constructor(...propObjects: Partial<PropsT>[]) {
    // Merge supplied props with default props and freeze them.
    /* eslint-disable prefer-spread */
    this.props = this._originalProps = createProps<PropsT>(this, propObjects);
    /* eslint-enable prefer-spread */

    this.id = this.props.id; // The layer's id, used for matching with layers from last render cycle
    this.count = counter++; // Keep track of how many layer instances you are generating
  }

  /**
   * @internal Replace effective prop values without changing caller inputs or starting new loads.
   * Calls during update or draw take effect on the following update.
   * Pass null to clear overrides. Requires initialized lifecycle state.
   */
  protected _setDerivedProps(overrides: Partial<PropsT> | null): void {
    this.internalState?._setDerivedProps(overrides as Partial<this['props']> | null);
  }

  // clone this layer with modified props
  clone(newProps: Partial<PropsT>) {
    const props = this._originalProps;

    // Async props cannot be copied with Object.assign, copy them separately
    const asyncProps: Partial<PropsT> = {};

    // See async props definition in create-props.js
    for (const key in props[ASYNC_DEFAULTS_SYMBOL]) {
      if (key in props[ASYNC_RESOLVED_SYMBOL]) {
        asyncProps[key] = props[ASYNC_RESOLVED_SYMBOL][key];
      } else if (key in props[ASYNC_ORIGINAL_SYMBOL]) {
        asyncProps[key] = props[ASYNC_ORIGINAL_SYMBOL][key];
      }
    }

    const queries = props[ACCESSOR_QUERIES_SYMBOL];
    for (const name in queries) {
      asyncProps[name] = {sql: queries[name].sql};
    }

    // Some custom layer implementation may not support multiple arguments in the constructor
    // @ts-ignore
    return new this.constructor({
      ...props,
      ...props[ROW_ACCESSOR_COLUMNS_SYMBOL],
      ...asyncProps,
      ...newProps
    });
  }
}
