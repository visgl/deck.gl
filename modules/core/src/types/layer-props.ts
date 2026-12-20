// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {DataType, RecordBatch, Table, Vector} from 'apache-arrow';
import type {CoordinateSystem} from '../lib/constants';
import type Layer from '../lib/layer';
import type LayerExtension from '../lib/layer-extension';
import type {GPUVector} from '@luma.gl/graph/api';
import type {BinaryAttribute} from '../lib/attribute/attribute';
import type {ConstructorOf, NumericArray, TypedArray} from './types';
import type {PickingInfo} from '../lib/picking/pick-info';
import type {MjolnirEvent} from 'mjolnir.js';

import type {Texture, TextureProps} from '@luma.gl/core';
import type {Buffer, Parameters} from '@luma.gl/core';
import type {Loader} from '@loaders.gl/core/loader-utils';
import type {LightingModuleSettings} from '../shaderlib/index';
import type {Matrix4Like} from '@math.gl/core/matrix';
import type {Expression} from '@math.gl/sql/expressions';
import type {SQLQuery} from '@math.gl/sql/parser';
import type {ArrowTableFunction} from '@math.gl/sql/arrow';

/** Additional Arrow functions available to SQL accessors. */
export type SQLFunctions = readonly ArrowTableFunction[];

/** Optional SQL parser methods supplied by the application to Deck. */
export type SQLParser = {
  /** Parses a SELECT query against the loaded layer table. */
  parseQuery?: (sql: string) => SQLQuery;
  /** Parses an SQL expression used by an Arrow accessor. */
  parseExpression?: (sql: string) => Expression;
};

/** Arrow table interface accepted by layers without requiring the optional Arrow peer. */
type ArrowTableData = {
  readonly numRows: number;
  readonly schema: {readonly fields: readonly unknown[]};
  get(index: number): unknown;
  getChild(name: string): unknown;
  attributes?: never;
  length?: never;
};

export type LayerData<T> =
  | ArrowTableData
  | Iterable<T>
  | {
      length: number;
      attributes?: Record<string, TypedArray | Buffer | BinaryAttribute | GPUVector>;
    };

export type AccessorContext<T> = {
  /** The index of the current iteration */
  index: number;
  /** The value of the `data` prop */
  data: LayerData<T>;
  /** A pre-allocated array. The accessor function can optionally fill data into this array and return it,
   * instead of creating a new array for every object. In some browsers this improves performance significantly
   * by reducing garbage collection. */
  target: number[];
};

/** Function that returns a value for each object. */
export type AccessorFunction<In, Out> = (
  /**
   * The current element in the data stream.
   *
   * If `data` is an array or an iterable, the element of the current iteration is used.
   * If `data` is a non-iterable object, this argument is always `null`.
   * */
  object: In,
  /** Contextual information of the current element. */
  objectInfo: AccessorContext<In>
) => Out;

/** Either a uniform value for all objects, or a function that returns a value for each object. */
export type Accessor<In, Out> = Out | AccessorFunction<In, Out>;

/** A row callback, Arrow column, or SQL expression on an opted-in accessor. */
export type ArrowAccessorFunction<In, Out, ArrowType extends DataType = DataType> =
  | AccessorFunction<In, Out>
  | Vector<ArrowType>
  | {readonly sql: string};

/** A constant or a row, Arrow, or SQL accessor. Direct GPU vectors use separate column props. */
export type ArrowAccessor<In, Out, ArrowType extends DataType = DataType> =
  | Out
  | ArrowAccessorFunction<In, Out, ArrowType>;

/** A position in the format of `[lng, lat, alt?]` or `[x, y, z?]` depending on the coordinate system.
 * See https://deck.gl/docs/developer-guide/coordinate-systems#positions
 */
export type Position =
  | Readonly<[number, number]>
  | Readonly<[number, number, number]>
  | Readonly<Float32Array>
  | Readonly<Float64Array>;

/** A color in the format of `[r, g, b, a?]` */
export type Color =
  | Readonly<[number, number, number]>
  | Readonly<[number, number, number, number]>
  | Readonly<Uint8Array>
  | Readonly<Uint8ClampedArray>;

export type Material = LightingModuleSettings['material'];

/** The unit of dimensions.
 * See https://deck.gl/docs/developer-guide/coordinate-systems#dimensions
 */
export type Unit = 'meters' | 'common' | 'pixels';

/** Rendering operation of the layer. */
export type Operation = 'draw' | 'mask' | 'terrain';

export type TextureSource =
  | Texture
  | TextureProps
  | HTMLImageElement
  | ImageData
  | HTMLCanvasElement
  | HTMLVideoElement
  | ImageBitmap;

/** Arrow result returned by loaders.gl. */
type ArrowTableResult = {readonly shape: 'arrow-table'; readonly data: ArrowTableData};

/** Stream chunks accepted by the layer's asynchronous data loading path. */
type LayerDataStream<T> = AsyncIterable<T[] | RecordBatch | Table>;

/**
 * Typical types that can be supplied to the `data` property. Can be either:
 * * An `Iterable` - a list of objects to visualize.
 * * A non-iterable - an object with a `length` field.
 * * A `Promise` whose resolved value will be used as the value of the `data` prop.
 * * An `AsyncIterable` yielding row arrays, Arrow record batches, or Arrow tables.
 * * `string` - a URL to load data from
 * * `null` - empty data
 */
export type LayerDataSource<DataType> =
  | LayerData<DataType>
  | string
  | LayerDataStream<DataType>
  | ArrowTableResult
  | Promise<LayerData<DataType> | ArrowTableResult | LayerDataStream<DataType>>
  | null;

/** Experimental SQL expressions for numeric layer props. */
export type QueryProps<Props> = {
  readonly [Key in keyof Props as Props[Key] extends number | undefined ? Key : never]?: string;
};

/** Reject unknown query targets even when constructors infer _queryProps as an extension prop. */
type LayerQueryProps<Props, Targets> = Targets &
  (Props extends {_queryProps: infer Queries}
    ? Partial<Record<Exclude<keyof Queries, keyof Targets>, never>>
    : {});

/** Base layer props, optionally including numeric targets supplied by a layer. */
export interface LayerProps<ExtraProps = {}> {
  /**
   * Unique identifier of the layer.
   */
  id: string;
  /**
   * The data to visualize.
   */
  data?: unknown;
  /** SQL executed on an Arrow table or URL supplied to `data`. Requires a SQL parser. */
  query?: string | null;
  /**
   * Experimental SQL aggregates for synchronous numeric props. Each expression
   * produces one finite value over the loaded Arrow table. Initial values are
   * ready before drawing. Enabling, changing or clearing a query on a rendered
   * layer follows the same transition rules as changing the target prop directly.
   */
  _queryProps?: LayerQueryProps<
    ExtraProps,
    QueryProps<Omit<this, '_queryProps'> & ExtraProps>
  > | null;
  /** Adds or overrides named Arrow functions for this layer’s SQL accessors. */
  sqlFunctions?: SQLFunctions | null;
  /**
   * Experimental loading mode. Defaults to `auto`: load URLs completely and append supplied streams.
   * `batched` streams and appends data; `snapshots` streams and replaces data with each Arrow result.
   */
  _dataLoadOptions?: 'auto' | 'batched' | 'snapshots';
  /** Experimental callback invoked with current data after each streamed batch is applied. */
  onDataProgress?: ((data: unknown, context: {propName: string; layer: Layer}) => void) | null;
  /**
   * Callback to determine if two data values are equal.
   */
  dataComparator?:
    | (<LayerDataT = LayerData<unknown>>(newData: LayerDataT, oldData?: LayerDataT) => boolean)
    | null;
  /**
   * Callback to determine the difference between two data values, in order to perform a partial update.
   */
  _dataDiff?:
    | (<LayerDataT = LayerData<unknown>>(
        newData: LayerDataT,
        oldData?: LayerDataT
      ) => {startRow: number; endRow?: number}[])
    | null;
  /**
   * Callback to manipulate remote data when it's fetched and parsed.
   */
  dataTransform?:
    | (<LayerDataT = LayerData<unknown>>(data: unknown, previousData?: LayerDataT) => LayerDataT)
    | null;
  /**
   * Custom implementation to fetch and parse content from URLs.
   */
  fetch?: (
    url: string,
    context: {
      propName: string;
      layer: Layer;
      loaders?: Loader[];
      loadOptions?: any;
      signal?: AbortSignal;
    }
  ) => any;
  /**
   * The dependencies used to trigger re-evaluation of functional accessors (get*).
   */
  updateTriggers?: Record<string, any>;
  /**
   * Rendering operation of the layer. `+` separated list of names.
   */
  operation?: Operation | `${Operation}+${Operation}`;
  /**
   * If the layer should be rendered. Default true.
   */
  visible?: boolean;
  /**
   * Whether the layer can cast shadows when a shadow effect is active. Default true.
   * When set on a composite layer, sublayers created with getSubLayerProps inherit it unless
   * they override it.
   */
  shadowEnabled?: boolean;
  /**
   * If the layer can be picked on pointer events. Default false.
   * Set to '3d' to enable depth picking for 3D coordinates.
   */
  pickable?: boolean | '3d';
  /**
   * Opacity of the layer, between 0 and 1. Default 1.
   */
  opacity?: number;
  /**
   * CRS identifier, PROJ string, PROJJSON or spatial reference accepted by math.gl,
   * describing positions after modelMatrix and coordinateOrigin.
   * `default` resolves to WGS84 in a geospatial view or cartesian in a non-geospatial view.
   * A CRS that requires asynchronous loading blocks layer initialization and updates until resolved.
   */
  coordinateSystem?: CoordinateSystem;
  /**
   * The coordinate origin of the data.
   */
  coordinateOrigin?: [number, number, number];
  /**
   * A 4x4 matrix to transform local coordianates to the world space.
   */
  modelMatrix?: Matrix4Like | null;
  /**
   * (Geospatial only) normalize geometries that cross the 180th meridian. Default false.
   */
  wrapLongitude?: boolean;
  /**
   * The format of positions, default 'XYZ'.
   */
  positionFormat?: 'XYZ' | 'XY';
  /**
   * The format of colors, default 'RGBA'.
   */
  colorFormat?: 'RGBA' | 'RGB';
  /**
   * Override the GPU parameters used to draw this layer.
   * See the luma.gl [GPU Parameters](https://luma.gl/docs/api-reference/core/parameters) documentation for supported parameters and values.
   * @deprecated Existing values are supported for compatibility. When drawing models directly,
   * use draw-scoped pipeline parameters.
   */
  parameters?: Parameters;
  /**
   * Create smooth transitions when prop values update.
   */
  transitions?: Record<string, any> | null;
  /**
   * Add additional functionalities to this layer.
   */
  extensions?: LayerExtension[];
  /**
   * Add support for additional data formats.
   */
  loaders?: Loader[];
  /**
   * Options to customize the behavior of loaders
   */
  loadOptions?: any;
  /**
   * Apply a layer-index depth bias to models that leave depth bias unset. Default true.
   */
  autoDepthBias?: boolean;
  /**
   * @deprecated Use `autoDepthBias: false` to opt out or set explicit depth bias in `parameters`.
   * Callback returning [factor, units] for the layer's depth-bias fallback.
   * Units are rounded to an integer.
   */
  getPolygonOffset?: ((params: {layerIndex: number}) => [number, number]) | null;

  /**
   * Enable GPU-based object highlighting. Default false.
   */
  autoHighlight?: boolean;
  /**
   * The index of the data object to highlight. If unspecified, the currently hoverred object is highlighted.
   */
  highlightedObjectIndex?: number | null;
  /**
   * The highlight color, in byte channels by default. Deck’s normalizedColors option
   * selects 0–1 plain-array inputs for top-level layers.
   */
  highlightColor?: number[] | ((pickingInfo: PickingInfo) => number[]);

  /**
   * Called when a new data input resolves, after query evaluation and data transformation.
   */
  onDataLoad?:
    | (<LayerDataT = LayerData<unknown>>(
        data: LayerDataT,
        context: {propName: string; layer: Layer}
      ) => void)
    | null;
  /**
   * Called when the layer encounters an error.
   */
  onError?: ((error: Error) => boolean | void) | null;
  /**
   * Called when the mouse enters/leaves an object of this layer.
   */
  onHover?: ((pickingInfo: PickingInfo, event: MjolnirEvent) => boolean | void) | null;
  /**
   * Called when the mouse clicks over an object of this layer.
   */
  onClick?: ((pickingInfo: PickingInfo, event: MjolnirEvent) => boolean | void) | null;
  /**
   * Called when the mouse starts dragging an object of this layer.
   */
  onDragStart?: ((pickingInfo: PickingInfo, event: MjolnirEvent) => boolean | void) | null;
  /**
   * Called when the mouse drags an object of this layer.
   */
  onDrag?: ((pickingInfo: PickingInfo, event: MjolnirEvent) => boolean | void) | null;
  /**
   * Called when the mouse releases an object of this layer.
   */
  onDragEnd?: ((pickingInfo: PickingInfo, event: MjolnirEvent) => boolean | void) | null;

  /** (Advanced) supply attribute size externally */
  numInstances?: number | null;

  /** (Advanced) supply variable-width attribute size externally */
  startIndices?: NumericArray | null;
}

export type CompositeLayerProps = LayerProps & {
  /** (Experimental) override sub layer props. Only works on a composite layer. */
  _subLayerProps?: {
    [subLayerId: string]: {
      type?: ConstructorOf<Layer>;
      [propName: string]: any;
    };
  } | null;
};
