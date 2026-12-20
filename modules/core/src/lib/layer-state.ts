// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// deck.gl, MIT license
import type {ResolvedScale} from '@math.gl/core/color';
import type {CRSDescriptor} from '@math.gl/geospatial/projection-core';
import {compareLoaderOptions} from '@loaders.gl/core';
import {PROP_TYPES_SYMBOL} from '../lifecycle/constants';
import {deepEqual} from '../utils/deep-equal';
import ComponentState, {type StreamProcessor} from '../lifecycle/component-state';
import type {ArrowStreamProcessor} from '../arrow/arrow-stream-processor';
import {isArrowTable} from '../arrow/upstream-math/is-arrow-table';
import {unwrapLoaderArrowResult} from '../utils/loader-utils';

import Layer from './layer';
import type {Table, Vector} from 'apache-arrow';
import type {SQLFunctions, SQLParser} from '../types/layer-props';
import type AttributeManager from './attribute/attribute-manager';
import type Viewport from '../viewports/viewport';
import type {PickingInfo} from './picking/pick-info';
import type UniformTransitionManager from './uniform-transition-manager';

export type ChangeFlags = {
  // Primary changeFlags, can be strings stating reason for change
  dataChanged: string | false | {startRow: number; endRow?: number}[];
  propsChanged: string | false;
  updateTriggersChanged: Record<string, true> | false;
  extensionsChanged: boolean;
  viewportChanged: boolean;
  /** The viewport input-to-common conversion or its tessellation configuration changed. */
  projectionChanged: boolean;
  stateChanged: boolean;

  // Derived changeFlags
  propsOrDataChanged: boolean;
  somethingChanged: boolean;
};

export default class LayerState<LayerT extends Layer> extends ComponentState<LayerT> {
  /** Aggregate request shared by successive owners of this state. */
  private queryPropsRequest?: {
    /** Resolved data identity used to detect replacement tables. */
    source: unknown;
    /** Expression snapshot used to recognize equivalent requests on replacement layers. */
    queries: Record<string, string | undefined>;
    /** Functions in scope when the aggregate evaluation started. */
    functions: SQLFunctions;
    /** The first successful result establishes the starting values for transitions. */
    initial: boolean;
    /** Suppress transitions only while publishing the first successful result. */
    status: 'pending' | 'publishing' | 'settled';
  };

  /** Evaluation of SQL accessors for the current loaded data. */
  accessorQueries?: {
    source: unknown;
    expressions: Record<string, string>;
    parseExpression: SQLParser['parseExpression'];
    /** Effective function declarations used by this evaluation. */
    functions?: SQLFunctions;
    pending: boolean;
    table?: Table;
    columns?: Record<string, Vector>;
    /** Resolved scales for the colors currently applied to the layer. */
    scales?: Readonly<Record<string, ResolvedScale>>;
  };
  /** Options and parser used by the current data request. */
  private dataRequest?: {
    query?: string | null;
    mode?: LayerT['props']['_dataLoadOptions'];
    parser: SQLParser['parseQuery'];
    fetch?: Layer['props']['fetch'];
    loaders?: Layer['props']['loaders'];
    options: unknown;
  };

  /** Last hovered object, used to refresh highlight callbacks during layer updates. */
  hoverHighlightInfo: PickingInfo | null = null;
  /** Color convention used for the most recent picking module update. */
  normalizedHighlightColor = false;

  attributeManager: AttributeManager | null;
  needsRedraw: boolean;
  needsUpdate: boolean;
  /**
   * Sublayers rendered in a previous cycle
   */
  subLayers: Layer[] | null;
  /**
   * If the layer is using the shared instancedPickingColors buffer
   */
  usesPickingColorCache: boolean;
  /**
   * If the layer has a picking buffer
   * (rowIndexes, pickingColors or instancePickingColors)
   */
  hasPickingBuffer?: boolean;
  /**
   * Object indices temporarily excluded from builtin instance-index picking.
   * Used by pickMultipleObjects between picking passes.
   */
  disabledPickingIndices: number[];
  /**
   * Dirty flags of the layer's props and state
   */
  changeFlags!: ChangeFlags;

  /** CRS of the input positions after modelMatrix and coordinateOrigin. */
  sourceCrs: CRSDescriptor | null = null;
  /** CRS of packed attributes, after any CPU conversion. */
  packedCrs: CRSDescriptor | null = null;
  /** Source-CRS positions to the packed attribute CRS, excluding layer transforms. */
  preproject: ((position: number[]) => [number, number, number]) | null = null;
  /** Packed attribute positions back to the source CRS. */
  unpreproject: ((position: number[]) => [number, number, number]) | null = null;
  /** Input/target identity used to retain a conversion pair across camera changes. */
  preprojectionSignature: string | null = null;
  /** Packed position conversion changed since the last attribute update. */
  preprojectionChanged = false;
  /** Target geometry configuration, independent of the packed attribute CRS. */
  tessellationSignature: string | null = null;

  /** First eligible viewport, retained for attribute and sublayer updates. */
  viewport?: Viewport;

  uniformTransitions!: UniformTransitionManager;
  /** Populated during uniform transition to replace user-supplied values */
  propsInTransition?: LayerT['props'];

  constructor({
    attributeManager,
    layer
  }: {
    attributeManager: AttributeManager | null;
    layer: LayerT;
  }) {
    super(layer);
    this.attributeManager = attributeManager;
    this.needsRedraw = true;
    this.needsUpdate = true;
    this.subLayers = null;
    this.usesPickingColorCache = false;
    this.disabledPickingIndices = [];
  }

  get layer(): LayerT | null {
    return this.component;
  }

  /** Merges Deck and layer declarations by SQL name, with the layer taking precedence. */
  getSQLFunctions() {
    const layer = this.layer!;
    return Array.from(
      new Map(
        [...(layer.context.sqlFunctions ?? []), ...(layer.props.sqlFunctions ?? [])].map(fn => [
          fn.name.toUpperCase(),
          fn
        ])
      ).values()
    );
  }

  /** Keep attributes and aggregate values from the same input together. */
  get hasPendingQueries(): boolean {
    return Boolean(this.accessorQueries?.pending || this.queryPropsRequest?.status === 'pending');
  }

  /** The first aggregate establishes a target without animating from the caller default. */
  isInitialQueryProp(key: string): boolean {
    const request = this.queryPropsRequest;
    return Boolean(
      request?.initial && request.status === 'publishing' && Object.hasOwn(request.queries, key)
    );
  }

  /**
   * Start one aggregate evaluation per published table and SQL configuration.
   * Only this producer restricts targets to numeric props. ComponentState receives
   * resolved values and has no knowledge of SQL, pending requests or animation.
   * Recheck ownership on completion because layers can be replaced or finalized.
   */
  updateQueryProps(): void {
    const previous = this.queryPropsRequest;
    const layer = this.layer;
    if (!layer || (!previous && !layer.props._queryProps)) return;
    const {data, _queryProps: queries} = layer.props;
    if (
      !queries ||
      !Object.keys(queries).length ||
      data == null ||
      (Array.isArray(data) && data.length === 0) ||
      (this.isAsyncPropLoading('data') && !isArrowTable(unwrapLoaderArrowResult(data)))
    ) {
      if (previous) {
        this.queryPropsRequest = undefined;
        this.setDerivedProps(null);
      }
      return;
    }
    const functions = this.getSQLFunctions();
    if (
      previous &&
      previous.source === data &&
      deepEqual(previous.queries, queries, 1) &&
      deepEqual(previous.functions, functions, 1)
    )
      return;

    const request: NonNullable<typeof this.queryPropsRequest> = {
      source: data,
      queries: {...queries},
      functions,
      initial: previous?.initial ?? true,
      status: 'pending'
    };
    this.queryPropsRequest = request;
    const currentLayer = () => {
      const layer = this.layer;
      return this.queryPropsRequest === request &&
        layer?.props.data === data &&
        deepEqual(layer?.props._queryProps, queries, 1) &&
        deepEqual(this.getSQLFunctions(), functions, 1)
        ? layer
        : null;
    };
    void import('../arrow/query-props')
      .then(
        ({evaluateQueryProps}) =>
          currentLayer() && evaluateQueryProps(data, request.queries, functions)
      )
      .then(values => {
        request.status = 'settled';
        const layer = currentLayer();
        if (layer && values) {
          for (const name of Object.keys(values)) {
            const type = layer.props[PROP_TYPES_SYMBOL][name];
            if (type?.type !== 'number' || type.async) {
              throw new Error(`_queryProps.${name} requires a synchronous numeric prop`);
            }
          }
          // A transition can already be running, even if the result equals its target.
          if (request.initial) {
            for (const name of Object.keys(values)) {
              this.uniformTransitions.remove(name);
              // onInterrupt can synchronously replace the layer or its request.
              if (!currentLayer()) return;
            }
          }
          request.status = 'publishing';
          this.setDerivedProps(values as Partial<LayerT['props']>);
          request.initial = false;
          request.status = 'settled';
          layer.setNeedsUpdate();
        }
      })
      .catch(error => {
        request.status = 'settled';
        const layer = currentLayer();
        if (layer) {
          this.setDerivedProps(null);
          layer.setNeedsUpdate();
          layer.raiseError(error, 'evaluating _queryProps');
        }
      });
  }

  /* Override base Component methods with Layer-specific handling */

  /** Reloads the same layer's data if its query parser is replaced or installed. */
  refreshQueryParser(): void {
    const layer = this.layer;
    if (layer?.props.query && this.dataRequest?.parser !== layer.context.sqlParser?.parseQuery) {
      this.setAsyncProps(layer.props);
    }
  }

  /** Detects changes to the data request even when the original data is unchanged. */
  protected _didAsyncRequestChange(propName: string, value: unknown): boolean {
    if (propName !== 'data') {
      return false;
    }
    const layer = this.layer;
    const query = layer?.props.query;
    const isURL = typeof value === 'string';
    const mode = layer?.props._dataLoadOptions ?? 'auto';
    const request =
      layer && (query || (isURL && mode !== 'auto'))
        ? {
            query,
            mode: isURL && !query ? mode : undefined,
            parser: query ? layer.context.sqlParser?.parseQuery : undefined,
            fetch: isURL && query ? layer.props.fetch : undefined,
            loaders: isURL ? layer.props.loaders : undefined,
            options: isURL ? layer.getLoadOptions() : undefined
          }
        : undefined;
    const changed = !compareLoaderOptions(this.dataRequest, request);
    this.dataRequest = request;
    return changed;
  }

  /** Unwraps loader results before a layer sees its resolved data. */
  protected override _normalizeAsyncValue(propName: string, value: unknown): unknown {
    return propName === 'data' ? unwrapLoaderArrowResult(value) : value;
  }

  /** Accumulates row or Arrow chunks using the layer's current load options. */
  protected override _createStreamProcessor(
    propName: string,
    isCurrent: () => boolean
  ): StreamProcessor {
    if (propName !== 'data') {
      return super._createStreamProcessor(propName, isCurrent);
    }
    let data: any[] = [];
    let count = 0;
    let kind: 'rows' | 'arrow' | undefined;
    let arrowStream: ArrowStreamProcessor | undefined;

    return chunk => {
      if (chunk?.batchType === 'metadata' || chunk?.shape === 'metadata') {
        return null;
      }
      const {dataTransform, _dataLoadOptions = 'auto'} = this.layer!.props;
      const arrow = unwrapLoaderArrowResult(chunk);
      if (isArrowTable(arrow)) {
        if (kind === 'rows') {
          throw new Error('Cannot mix Arrow and row chunks');
        }
        kind = 'arrow';
        const snapshot = _dataLoadOptions === 'snapshots';
        if (arrowStream) {
          return {value: arrowStream(arrow, snapshot, dataTransform)};
        }
        return import('../arrow/arrow-stream-processor').then(({createArrowStreamProcessor}) => {
          if (!isCurrent()) {
            return null;
          }
          arrowStream = createArrowStreamProcessor();
          return {value: arrowStream(arrow, snapshot, dataTransform)};
        });
      }
      if (_dataLoadOptions === 'snapshots') {
        throw new Error('snapshots requires Arrow chunks');
      }
      if (kind === 'arrow') {
        throw new Error('Cannot mix Arrow and row chunks');
      }
      kind = 'rows';
      const rows =
        (chunk?.shape === 'object-row-table' ||
          chunk?.shape === 'array-row-table' ||
          chunk?.shape === 'unknown') &&
        Array.isArray(chunk.data)
          ? chunk.data
          : chunk;
      data = dataTransform ? dataTransform(rows, data) : data.concat(rows);
      // Used by the default _dataDiff function.
      Object.defineProperty(data, '__diff', {
        enumerable: false,
        value: [{startRow: count, endRow: data.length}]
      });
      count = data.length;
      return {value: data};
    };
  }

  protected _onProgress(propName: string, value: unknown) {
    const layer = this.layer;
    if (propName === 'data' && layer) {
      layer.props.onDataProgress?.(value, {propName, layer});
    }
  }

  /** Evaluates SQL against the original input before resolving the data prop. */
  protected _prepareAsyncInput(propName: string, value: unknown): unknown {
    const request = propName === 'data' ? this.dataRequest : undefined;
    if (!request?.query) {
      return value;
    }
    const {query, parser} = request;
    return Promise.resolve(value).then(async data => {
      const {queryLayerData} = await import('../arrow/data-query');
      return queryLayerData(data, query, undefined, undefined, parser);
    });
  }

  protected _fetch(propName, url: string) {
    const layer = this.layer;
    const request = propName === 'data' ? this.dataRequest : undefined;
    const fetch = layer?.props.fetch;
    if (request?.query && layer) {
      layer.context.resourceManager?.unsubscribe({consumerId: layer.id, requestId: propName});
      const {fetch: defaultFetch} = Layer.defaultProps as {fetch: {value: Layer['props']['fetch']}};
      if (fetch && fetch !== defaultFetch.value) {
        return this._prepareAsyncInput(propName, fetch(url, {propName, layer}));
      }
      const {query} = request;
      return import('../arrow/data-query').then(({queryLayerData}) =>
        queryLayerData(url, query, request.loaders, request.options, request.parser)
      );
    }
    if (fetch) {
      return fetch(url, {propName, layer});
    }
    return super._fetch(propName, url);
  }

  protected _onResolve(propName: string, value: any) {
    const layer = this.layer;
    if (layer) {
      const onDataLoad = layer.props.onDataLoad;
      if (propName === 'data' && onDataLoad) {
        onDataLoad(value, {propName, layer});
      }
    }
  }

  protected _onError(propName: string, error: Error) {
    const layer = this.layer;
    if (layer) {
      layer.raiseError(error, `loading ${propName} of ${this.layer}`);
    }
  }
}
