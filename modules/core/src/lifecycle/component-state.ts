// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {isAsyncIterable} from '../utils/iterable-utils';
import {
  COMPONENT_SYMBOL,
  PROP_TYPES_SYMBOL,
  ASYNC_ORIGINAL_SYMBOL,
  ASYNC_RESOLVED_SYMBOL,
  ASYNC_DEFAULTS_SYMBOL
} from './constants';
import type Component from './component';
import {PropType} from './prop-types';

/** Processes one chunk, returning null for chunks that do not publish data. */
export type StreamProcessor = (
  chunk: any
) => {value: unknown} | null | Promise<{value: unknown} | null>;

const EMPTY_PROPS = Object.freeze({});

/** Internal state of an async prop */
type AsyncPropState = {
  /** The prop type definition from component.defaultProps, if exists */
  type: PropType | null;
  /** Supplied prop value (can be url/promise, not visible to the component) */
  lastValue: any;
  /** Resolved prop value (valid data, can be "shown" to the component) */
  resolvedValue: any;
  /** How many loads have been issued */
  pendingLoadCount: number;
  /** Latest resolved load, (earlier loads will be ignored) */
  resolvedLoadCount: number;
};

export default class ComponentState<ComponentT extends Component> {
  /** The component that this state instance belongs to. `null` if this state has been finalized. */
  component: ComponentT | null;
  /** @internal Notify the current owner with the effective props before and after publication. */
  onEffectivePropsUpdated?(
    component: ComponentT,
    props: ComponentT['props'],
    oldProps: ComponentT['props']
  ): void;

  private asyncProps: Partial<Record<string, AsyncPropState>>;
  private oldProps: ComponentT['props'] | null;
  /** Prop overrides retained when the lifecycle owner changes. */
  private derivedProps: Partial<ComponentT['props']> | null = null;
  /** Overrides published while a layer temporarily exposes transition props. */
  private pendingOverrides?: Partial<ComponentT['props']> | null;
  /** @internal Delay publication until the current update or draw restores declarative props. */
  deferDerivedProps = false;
  private oldAsyncProps: ComponentT['props'] | null;

  constructor(component: ComponentT) {
    this.component = component;
    this.asyncProps = {}; // Prop values that the layer sees
    this.oldProps = null; // Last props before update
    this.oldAsyncProps = null; // Last props before update, with async values copied.
  }

  finalize() {
    for (const propName in this.asyncProps) {
      const asyncProp = this.asyncProps[propName];
      if (asyncProp && asyncProp.type && asyncProp.type.release) {
        // Release any resources created by transforms
        asyncProp.type.release(
          asyncProp.resolvedValue,
          asyncProp.type,
          this.component as Component
        );
      }
    }
    this.asyncProps = {};
    if (this.component && this.derivedProps) this.component.props = this.component._originalProps;
    this.derivedProps = null;
    this.pendingOverrides = undefined;
    this.component = null;
    this.resetOldProps();
  }

  /** @internal Replace the entire set of synchronous overrides, or clear them with null. */
  _setDerivedProps(overrides: Partial<ComponentT['props']> | null, notify = true): void {
    if (!this.component) return;
    const keys = Object.keys(overrides ?? {});
    const next = overrides && keys.length ? {...overrides} : null;
    if (this.deferDerivedProps) {
      this.pendingOverrides = next;
      return;
    }
    if (
      keys.length === Object.keys(this.derivedProps ?? {}).length &&
      keys.every(
        key =>
          Object.prototype.hasOwnProperty.call(this.derivedProps, key) &&
          Object.is(this.derivedProps?.[key], next?.[key])
      )
    )
      return;
    const {props: previous, _originalProps: props} = this.component;
    this.derivedProps = next;
    this.component.props = next ? this._applyDerivedProps(props, next) : props;
    this._onDerivedPropsChanged(previous);
    if (notify) this._notifyPropsUpdated(this.getPropsForDiff(previous));
  }

  /** @internal Publish the last write once declarative props have been restored. */
  flushDerivedProps(notify = true): void {
    this.deferDerivedProps = false;
    const next = this.pendingOverrides;
    this.pendingOverrides = undefined;
    if (next !== undefined) this._setDerivedProps(next, notify);
  }

  /** @internal Notify layers about caller changes masked by an override. */
  hasOverriddenChanges(props: ComponentT['props']): boolean {
    if (!this.derivedProps) return false;
    const previous = this.oldProps?.[COMPONENT_SYMBOL]?._originalProps;
    if (!previous) return false;
    // Both async getters read the same state after transfer. Compare their inputs instead.
    return Object.keys(this.derivedProps).some(key => {
      const before = previous[ASYNC_ORIGINAL_SYMBOL][key] ?? previous[key];
      const after = props[ASYNC_ORIGINAL_SYMBOL][key] ?? props[key];
      return !Object.is(before, after);
    });
  }

  /** @internal Compare against published overrides while retaining frozen async values. */
  getPropsForDiff(previous: ComponentT['props']): ComponentT['props'] {
    if (!this.oldAsyncProps) return previous;
    if (previous === this.oldProps) return this.oldAsyncProps;
    const descriptors = Object.getOwnPropertyDescriptors(this.oldAsyncProps);
    for (const key of Object.keys(descriptors)) {
      if (Object.prototype.hasOwnProperty.call(previous, key)) delete descriptors[key];
    }
    return Object.create(previous, descriptors);
  }

  /** @internal Avoid replaying transitions already started by a derived write. */
  onAsyncPropUpdated(_propName: string, _value: unknown): void {
    if (this.component) {
      this._notifyPropsUpdated(this.getPropsForDiff(this.component.props));
    }
  }

  /** Resolve ownership here because async work can outlive the initiating component. */
  private _notifyPropsUpdated(previous: ComponentT['props']): void {
    const {component} = this;
    if (component) {
      this.onEffectivePropsUpdated?.(component, component.props, previous);
    }
  }

  /** Publish a new snapshot only when the owner or override set changes. */
  private _applyDerivedProps(
    props: ComponentT['props'],
    overrides: Partial<ComponentT['props']>
  ): ComponentT['props'] {
    // Shadow immutable declarative props, including async getters, with owned values.
    const descriptors = Object.getOwnPropertyDescriptors(props);
    for (const key of Object.keys(overrides)) {
      Object.defineProperty(descriptors, key, {
        value: {value: overrides[key], enumerable: true},
        enumerable: true,
        configurable: true
      });
    }
    return Object.freeze(Object.create(Object.getPrototypeOf(props), descriptors));
  }

  /* Component-facing props API */

  getOldProps(): ComponentT['props'] | typeof EMPTY_PROPS {
    return this.oldAsyncProps || this.oldProps || EMPTY_PROPS;
  }

  resetOldProps() {
    this.oldAsyncProps = null;
    this.oldProps = this.component?.props ?? null;
  }

  // Checks if a prop is overridden
  hasAsyncProp(propName: string): boolean {
    return propName in this.asyncProps;
  }

  // Returns value of an overriden prop
  getAsyncProp(propName: string): any {
    const asyncProp = this.asyncProps[propName];
    return asyncProp && asyncProp.resolvedValue;
  }

  isAsyncPropLoading(propName?: string): boolean {
    if (propName) {
      const asyncProp = this.asyncProps[propName];
      return Boolean(
        asyncProp &&
          asyncProp.pendingLoadCount > 0 &&
          asyncProp.pendingLoadCount !== asyncProp.resolvedLoadCount
      );
    }
    for (const key in this.asyncProps) {
      if (this.isAsyncPropLoading(key)) {
        return true;
      }
    }
    return false;
  }

  // Without changing the original prop value, swap out the data resolution under the hood
  reloadAsyncProp(propName: string, value: any) {
    this._watchPromise(propName, Promise.resolve(value));
  }

  // Updates all async/overridden props (when new props come in)
  // Checks if urls have changed, starts loading, or removes override
  setAsyncProps(props: ComponentT['props'], refresh = false) {
    this.component = (props[COMPONENT_SYMBOL] as ComponentT) || this.component;

    if (this.derivedProps && this.component) {
      this.component.props = this._applyDerivedProps(
        this.component._originalProps,
        this.derivedProps
      );
    }

    // NOTE: prop param and default values are only support for testing
    const resolvedValues = props[ASYNC_RESOLVED_SYMBOL] || {};
    const originalValues = props[ASYNC_ORIGINAL_SYMBOL] || props;
    const defaultValues = props[ASYNC_DEFAULTS_SYMBOL] || {};

    // TODO - use async props from the layer's prop types
    for (const propName in resolvedValues) {
      this._createAsyncPropData(propName, defaultValues[propName]);
      // A request refresh must start from the input that preceded dataTransform.
      const value = refresh ? this.asyncProps[propName]!.lastValue : resolvedValues[propName];
      /** Whether this input finished resolving without waiting for a promise or stream. */
      const resolved = this._updateAsyncProp(propName, value);
      // A derived query can turn an in-memory input into a pending request.
      if (this.isAsyncPropLoading(propName)) {
        originalValues[propName] = value;
        delete resolvedValues[propName];
        continue;
      }
      // Use transformed value before notifying callbacks that read component props.
      resolvedValues[propName] = this.getAsyncProp(propName);
      if (resolved) {
        this._onResolve(propName, resolvedValues[propName]);
      }
    }

    for (const propName in originalValues) {
      const value = originalValues[propName];
      // Makes sure a record exists for this prop
      this._createAsyncPropData(propName, defaultValues[propName]);
      if (this._updateAsyncProp(propName, value)) {
        this._onResolve(propName, this.getAsyncProp(propName));
      }
    }
  }

  /** Reconcile any requests whose settings changed with the effective values. */
  protected _onDerivedPropsChanged(_previous: ComponentT['props']): void {}

  /* Placeholder methods for subclassing */

  protected _fetch(propName: string, url: string): any {
    return null;
  }

  /** Allows a URL-backed prop to reload when its loading options change. */
  protected _didAsyncRequestChange(_propName: string, _value: unknown): boolean {
    return false;
  }

  /** Prepares a non-URL input before resolving the async prop. */
  protected _prepareAsyncInput(_propName: string, value: unknown): unknown {
    return value;
  }

  /** Reports the accumulated value after an accepted streamed batch. */
  /** Normalizes a resolved value before applying its prop type. */
  protected _normalizeAsyncValue(_propName: string, value: unknown): unknown {
    return value;
  }

  /** Creates a processor with state scoped to this stream. */
  protected _createStreamProcessor(_propName: string, _isCurrent: () => boolean): StreamProcessor {
    let rows: unknown[] = [];
    return chunk => {
      rows = rows.concat(chunk);
      return {value: rows};
    };
  }

  protected _onProgress(propName: string, value: unknown) {} // eslint-disable-line @typescript-eslint/no-empty-function

  protected _onResolve(propName: string, value: any) {} // eslint-disable-line @typescript-eslint/no-empty-function

  protected _onError(propName: string, error: Error) {} // eslint-disable-line @typescript-eslint/no-empty-function

  // Intercept strings (URLs) and Promises and activates loading and prop rewriting
  /** Updates a prop and reports whether it resolved synchronously. */
  private _updateAsyncProp(propName: string, value: any): boolean {
    const requestChanged = this._didAsyncRequestChange(propName, value);
    if (!this._didAsyncInputValueChange(propName, value) && !requestChanged) {
      return false;
    }

    // interpret value string as url and start a new load tracked by a promise
    if (typeof value === 'string') {
      value = this._fetch(propName, value);
    } else {
      value = this._prepareAsyncInput(propName, value);
    }

    // interprets promise and track the "loading"
    if (value instanceof Promise) {
      this._watchPromise(propName, value);
      return false;
    }

    if (isAsyncIterable(value)) {
      this._resolveAsyncIterable(propName, value); // eslint-disable-line @typescript-eslint/no-floating-promises
      return false;
    }

    // else, normal, non-async value. Just store value for now
    this._setPropValue(propName, value);
    return true;
  }

  // Whenever async props are changing, we need to make a copy of oldProps
  // otherwise the prop rewriting will affect the value both in props and oldProps.
  // While the copy is relatively expensive, this only happens on load completion.
  private _freezeAsyncOldProps() {
    if (!this.oldAsyncProps && this.oldProps) {
      // 1. inherit all synchronous props from oldProps
      // 2. reconfigure the async prop descriptors to fixed values
      this.oldAsyncProps = Object.create(this.oldProps);
      for (const propName in this.asyncProps) {
        Object.defineProperty(this.oldAsyncProps, propName, {
          enumerable: true,
          value: this.oldProps[propName]
        });
      }
    }
  }

  // Checks if an input value actually changed (to avoid reloading/rewatching promises/urls)
  private _didAsyncInputValueChange(propName: string, value: any): boolean {
    // @ts-ignore
    const asyncProp: AsyncPropState = this.asyncProps[propName];
    if (value === asyncProp.resolvedValue || value === asyncProp.lastValue) {
      return false;
    }
    asyncProp.lastValue = value;
    return true;
  }

  // Set normal, non-async value
  private _setPropValue(propName: string, value: any) {
    // Save the current value before overwriting so that diffProps can access both
    this._freezeAsyncOldProps();

    const asyncProp = this.asyncProps[propName];
    if (asyncProp) {
      value = this._postProcessValue(asyncProp, this._normalizeAsyncValue(propName, value));
      asyncProp.resolvedValue = value;
      asyncProp.pendingLoadCount++;
      asyncProp.resolvedLoadCount = asyncProp.pendingLoadCount;
    }
  }

  // Set a just resolved async value, calling onAsyncPropUpdates if value changes asynchronously
  private _setAsyncPropValue(propName: string, value: any, loadCount: number) {
    // Only update if loadCount is larger or equal to resolvedLoadCount
    // otherwise a more recent load has already completed
    const asyncProp = this.asyncProps[propName];
    if (asyncProp && loadCount >= asyncProp.resolvedLoadCount && value !== undefined) {
      // Save the current value before overwriting so that diffProps can access both
      this._freezeAsyncOldProps();

      asyncProp.resolvedValue = value;
      asyncProp.resolvedLoadCount = loadCount;

      // Call callback to inform listener
      this.onAsyncPropUpdated(propName, value);
    }
  }

  // Tracks a promise, sets the prop when loaded, handles load count
  private _watchPromise(propName: string, promise: Promise<any>) {
    const asyncProp = this.asyncProps[propName];
    if (asyncProp) {
      asyncProp.pendingLoadCount++;
      const loadCount = asyncProp.pendingLoadCount;
      promise
        .then(data => {
          if (!this.component) {
            // This component state has been finalized
            return;
          }
          if (loadCount !== asyncProp.pendingLoadCount) {
            // A newer request superseded this one. Discard this result before
            // post processing, which would release the current value.
            return;
          }
          if (propName === 'data' && isAsyncIterable(data)) {
            return this._resolveAsyncIterable(propName, data, loadCount);
          }
          data = this._postProcessValue(asyncProp, this._normalizeAsyncValue(propName, data));
          this._setAsyncPropValue(propName, data, loadCount);
          if (this.component && loadCount === asyncProp.pendingLoadCount) {
            this._onResolve(propName, data);
          }
        })
        .catch(error => {
          if (this.component && loadCount === asyncProp.pendingLoadCount) {
            this._onError(propName, error);
          }
        });
    }
  }

  private async _resolveAsyncIterable(
    propName: string,
    iterable: AsyncIterable<any>,
    loadCount?: number
  ): Promise<void> {
    if (propName !== 'data') {
      // we only support data as async iterable
      this._setPropValue(propName, iterable);
      return;
    }

    const asyncProp = this.asyncProps[propName];
    if (!asyncProp) {
      return;
    }

    loadCount ??= ++asyncProp.pendingLoadCount;
    if (loadCount !== asyncProp.pendingLoadCount) {
      return;
    }
    const isCurrent = () => Boolean(this.component && loadCount === asyncProp.pendingLoadCount);
    let lastResult: unknown = [];
    let published = false;

    try {
      const processChunk = this._createStreamProcessor(propName, isCurrent);
      for await (const chunk of iterable) {
        if (!isCurrent()) {
          return;
        }
        const result = processChunk(chunk);
        const update = result instanceof Promise ? await result : result;
        if (!isCurrent()) {
          return;
        }
        if (update) {
          published = true;
          lastResult = update.value;
          this._setAsyncPropValue(propName, lastResult, loadCount);
          if (isCurrent()) {
            this._onProgress(propName, lastResult);
          }
        }
      }

      if (isCurrent() && !published) {
        this._setAsyncPropValue(propName, lastResult, loadCount);
      }
      if (isCurrent()) {
        this._onResolve(propName, lastResult);
      }
    } catch (error) {
      if (isCurrent()) {
        this._onError(propName, error as Error);
      }
    }
  }

  // Give the app a chance to post process the loaded data
  private _postProcessValue(asyncProp: AsyncPropState, value: any) {
    const propType = asyncProp.type;
    if (propType && this.component) {
      if (propType.release) {
        propType.release(asyncProp.resolvedValue, propType, this.component);
      }
      if (propType.transform) {
        return propType.transform(value, propType, this.component);
      }
    }
    return value;
  }

  // Creating an asyncProp record if needed
  private _createAsyncPropData(propName: string, defaultValue: any) {
    const asyncProp = this.asyncProps[propName];
    if (!asyncProp) {
      const propTypes = this.component && this.component.props[PROP_TYPES_SYMBOL];
      // assert(defaultValue !== undefined);
      this.asyncProps[propName] = {
        type: propTypes && propTypes[propName],
        lastValue: null,
        resolvedValue: defaultValue,
        pendingLoadCount: 0,
        resolvedLoadCount: 0
      };
    }
  }
}
