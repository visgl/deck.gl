// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {FixedSizeList, Float, Int} from 'apache-arrow';

import {
  Layer,
  project32,
  color,
  picking,
  UNIT,
  UpdateParameters,
  LayerProps,
  LayerDataSource,
  Unit,
  Position,
  ArrowAccessor,
  Color,
  DefaultProps,
  type _ColumnDefinition as ColumnDefinition,
  _GPUVectorModel as DeckGPUVectorModel
} from '@deck.gl/core';

import {GPUVectorModel} from '@luma.gl/engine';
import {
  DEFAULT_COLOR,
  ArcLayerColumns,
  hasArcColumns,
  type ArcColumnProps
} from './arc-layer-columns';

import {arcUniforms, ArcProps} from './arc-layer-uniforms';
import {shaderWGSL} from './arc-layer.wgsl';
import vs from './arc-layer-vertex.glsl';
import fs from './arc-layer-fragment.glsl';

const defaultSourcePosition = (row: any) => row.sourcePosition;
const defaultTargetPosition = (row: any) => row.targetPosition;

const defaultProps: DefaultProps<ArcLayerProps> = {
  sourcePositions: {type: 'object', value: null, optional: true},
  targetPositions: {type: 'object', value: null, optional: true},
  sourceColors: {type: 'object', value: null, optional: true},
  targetColors: {type: 'object', value: null, optional: true},
  widths: {type: 'object', value: null, optional: true},
  heights: {type: 'object', value: null, optional: true},
  tilts: {type: 'object', value: null, optional: true},
  getSourcePosition: {
    type: 'accessor',
    arrow: true,
    constantTypes: ['array'],
    value: defaultSourcePosition
  },
  getTargetPosition: {
    type: 'accessor',
    arrow: true,
    constantTypes: ['array'],
    value: defaultTargetPosition
  },
  getSourceColor: {type: 'accessor', arrow: true, value: DEFAULT_COLOR},
  getTargetColor: {type: 'accessor', arrow: true, value: DEFAULT_COLOR},
  getWidth: {type: 'accessor', arrow: true, value: 1},
  getHeight: {type: 'accessor', arrow: true, value: 1},
  getTilt: {type: 'accessor', arrow: true, value: 0},

  heightMode: 'relative',
  greatCircle: false,
  numSegments: {type: 'number', value: 50, min: 1},

  widthUnits: 'pixels',
  widthScale: {type: 'number', value: 1, min: 0},
  widthMinPixels: {type: 'number', value: 0, min: 0},
  widthMaxPixels: {type: 'number', value: Number.MAX_SAFE_INTEGER, min: 0},
  antialiasing: false
};

/** All properties supported by ArcLayer. */
export type ArcLayerProps<DataT = unknown> = _ArcLayerProps<DataT> & LayerProps;

/** Properties added by ArcLayer. */
type _ArcLayerProps<DataT> = ArcColumnProps & {
  data: LayerDataSource<DataT>;
  /**
   * If `true`, create the arc along the shortest path on the earth surface.
   * @default false
   */
  greatCircle?: boolean;
  /** Interprets getHeight as a distance multiplier or a fixed midpoint rise above the endpoint baseline.
   * @default 'relative'
   */
  heightMode?: 'relative' | 'absolute';

  /**
   * The number of segments used to draw each arc.
   * @default 50
   */
  numSegments?: number;

  /**
   * The units of the line width, one of `'meters'`, `'common'`, and `'pixels'`
   * @default 'pixels'
   */
  widthUnits?: Unit;

  /**
   * The scaling multiplier for the width of each line.
   * @default 1
   */
  widthScale?: number;

  /**
   * The minimum line width in pixels.
   * @default 0
   */
  widthMinPixels?: number;

  /**
   * The maximum line width in pixels.
   * @default Number.MAX_SAFE_INTEGER
   */
  widthMaxPixels?: number;

  /**
   * When enabled, computes edge coverage in the shader. When disabled, relies on render-target
   * multisampling. Shader-computed coverage can cause artifacts where arcs overlap. Only the edges
   * along the width of the arc are smoothed - the two ends are not.
   * @default false
   * @see https://luma.gl/docs/api-guide/gpu/gpu-antialiasing
   */
  antialiasing?: boolean;

  /**
   * Method called to retrieve the source position of each object.
   * Accepts a constant, row callback, or numeric Arrow column.
   * @default object => object.sourcePosition
   */
  getSourcePosition?: ArrowAccessor<DataT, Position, FixedSizeList<Int | Float>>;

  /**
   * Method called to retrieve the target position of each object.
   * Accepts a constant, row callback, or numeric Arrow column.
   * @default object => object.targetPosition
   */
  getTargetPosition?: ArrowAccessor<DataT, Position, FixedSizeList<Int | Float>>;

  /**
   * The rgba color is in the format of `[r, g, b, [a]]`.
   * Accepts a constant, row callback, or numeric Arrow column.
   * @default [0, 0, 0, 255]
   */
  getSourceColor?: ArrowAccessor<DataT, Color, FixedSizeList<Int | Float>>;

  /**
   * The rgba color is in the format of `[r, g, b, [a]]`.
   * Accepts a constant, row callback, or numeric Arrow column.
   * @default [0, 0, 0, 255]
   */
  getTargetColor?: ArrowAccessor<DataT, Color, FixedSizeList<Int | Float>>;

  /**
   * The line width of each object, in units specified by `widthUnits`.
   * Accepts a constant, row callback, or numeric Arrow column.
   * @default 1
   */
  getWidth?: ArrowAccessor<DataT, number, Int | Float>;

  /**
   * Height multiplier in relative mode, or signed midpoint rise in absolute mode.
   * Accepts a constant, row callback, or numeric Arrow column.
   * @default 1
   */
  getHeight?: ArrowAccessor<DataT, number, Int | Float>;

  /**
   * Use to tilt the arc to the side if you have multiple arcs with the same source and target positions.
   * Accepts a constant, row callback, or numeric Arrow column.
   * @default 0
   */
  getTilt?: ArrowAccessor<DataT, number, Int | Float>;
};

/** Render raised arcs joining pairs of source and target coordinates. */
export default class ArcLayer<DataT = any, ExtraPropsT extends {} = {}> extends Layer<
  ExtraPropsT & Required<_ArcLayerProps<DataT>>
> {
  static layerName = 'ArcLayer';
  static defaultProps = defaultProps;

  state!: {
    model?: GPUVectorModel;
    columns?: ArcLayerColumns;
  } & Layer['state'];

  /** Bypasses attribute generation while Arrow columns drive the model. */
  protected _getAttributeManager() {
    return this.hasColumns() ? null : super._getAttributeManager();
  }

  getNumInstances(): number {
    return this.state?.columns && !Number.isFinite(this.props.numInstances)
      ? this.state.columns.length
      : super.getNumInstances();
  }

  get isLoaded(): boolean {
    return !this.state?.columns?.loading && super.isLoaded;
  }

  finalizeState(context) {
    this.state.columns?.destroy();
    super.finalizeState(context);
  }

  getBounds(): [number[], number[]] | null {
    if (this.state?.columns) return this.state.columns.getBounds();
    return this.getAttributeManager()?.getBounds([
      'instanceSourcePositions',
      'instanceTargetPositions'
    ]);
  }

  getShaders() {
    const {antialiasing} = this.props;
    return super.getShaders({
      vs,
      fs,
      source: shaderWGSL,
      defines: antialiasing ? {ANTIALIASING: 1} : {},
      modules: [project32, color, picking, arcUniforms]
    }); // 'project' module added by default.
  }

  // This layer has its own wrapLongitude logic
  get wrapLongitude() {
    return false;
  }

  initializeState() {
    if (this.hasColumns()) {
      if (this.props.extensions.length)
        throw new Error('Arc Arrow columns do not support extensions');
      return;
    }
    this.initializeAccessorAttributes();
  }

  /** Registers instance attributes for the accessor model, including after a mode switch. */
  protected initializeAccessorAttributes() {
    const attributeManager = this.getAttributeManager()!;

    /* eslint-disable max-len */
    attributeManager.addInstanced({
      instanceSourcePositions: {
        size: 3,
        type: 'float64',
        fp64: this.use64bitPositions(),
        ...this.usePositionTransforms(),
        transition: true,
        accessor: 'getSourcePosition'
      },
      instanceTargetPositions: {
        size: 3,
        type: 'float64',
        fp64: this.use64bitPositions(),
        ...this.usePositionTransforms(),
        transition: true,
        accessor: 'getTargetPosition'
      },
      instanceSourceColors: {
        size: this.props.colorFormat.length,
        type: 'unorm8',
        transition: true,
        accessor: 'getSourceColor',
        semanticType: 'color',
        defaultValue: DEFAULT_COLOR,
        bufferGroup: 'arc-instance-data'
      },
      instanceTargetColors: {
        size: this.props.colorFormat.length,
        type: 'unorm8',
        transition: true,
        accessor: 'getTargetColor',
        semanticType: 'color',
        defaultValue: DEFAULT_COLOR,
        bufferGroup: 'arc-instance-data'
      },
      instanceWidths: {
        size: 1,
        transition: true,
        accessor: 'getWidth',
        defaultValue: 1,
        bufferGroup: 'arc-instance-data'
      },
      instanceHeights: {
        size: 1,
        transition: true,
        accessor: 'getHeight',
        defaultValue: 1,
        bufferGroup: 'arc-instance-data'
      },
      instanceTilts: {
        size: 1,
        transition: true,
        accessor: 'getTilt',
        defaultValue: 0,
        bufferGroup: 'arc-instance-data'
      }
    });
    /* eslint-enable max-len */
  }

  updateState(params: UpdateParameters<this>): void {
    if (this.hasColumns()) {
      this.updateColumnState(params);
      return;
    }
    this.restoreAccessorState();
    super.updateState(params);
    const {props, oldProps, changeFlags} = params;
    if (changeFlags.extensionsChanged || props.antialiasing !== oldProps.antialiasing) {
      this.state.model?.destroy();
      this.state.model = this._getModel();
      this.getAttributeManager()!.invalidateAll();
    }
  }

  /** Restores the accessor model and attributes after removing the Arrow columns. */
  private restoreAccessorState(): void {
    if (this.state.columns) {
      this.state.columns.destroy();
      this.state.columns = undefined;
      this.internalState!.attributeManager = super._getAttributeManager();
      this.initializeAccessorAttributes();
      this.state.model?.destroy();
      this.state.model = this._getModel();
    }
  }

  /** Adds instance columns for subclass shaders when ArcLayer uses the Arrow path. */
  protected getExtraColumnDefinitions(): Readonly<Record<string, ColumnDefinition>> | undefined {
    return undefined;
  }

  /** Selects the same column definitions for initialization and updates. */
  private hasColumns(): boolean {
    return hasArcColumns(this.props, this.getExtraColumnDefinitions());
  }

  /** Updates the model and schedules conversion while Arrow columns are active. */
  private updateColumnState(params: UpdateParameters<this>): void {
    if (this.props.extensions.length)
      throw new Error('Arc Arrow columns do not support extensions');
    const entering = !this.state.columns;
    if (entering) {
      this.internalState!.attributeManager?.finalize();
      this.internalState!.attributeManager = null;
      this.state.columns = new ArcLayerColumns(
        this.context.device,
        this.getExtraColumnDefinitions()
      );
    }
    if (
      entering ||
      params.changeFlags.extensionsChanged ||
      params.props.antialiasing !== params.oldProps.antialiasing
    ) {
      this.state.model?.destroy();
      this.state.model = this._getModel();
    }
    void this.state.columns!.updateIfNeeded(params, {
      normalizedColors: this.usesNormalizedColors(),
      dataLoading: this.internalState!.isAsyncPropLoading('data'),
      changed: () => {
        this.setState({});
        this.setNeedsUpdate();
      },
      failed: error => this.raiseError(error, 'converting Arrow columns'),
      positionOptions: {
        transform: this.usePositionTransforms().transform?.bind(this),
        fp64: this.use64bitPositions(),
        requireRows:
          (!this.props.sourcePositions && this.props.getSourcePosition === defaultSourcePosition) ||
          (!this.props.targetPositions && this.props.getTargetPosition === defaultTargetPosition)
      }
    });
  }

  draw(opts) {
    const {
      widthUnits,
      widthScale,
      widthMinPixels,
      widthMaxPixels,
      greatCircle,
      wrapLongitude,
      numSegments
    } = this.props;
    const arcProps: ArcProps = {
      absoluteHeight: this.props.heightMode === 'absolute',
      numSegments,
      rowIndexOffset: 0,
      widthUnits: UNIT[widthUnits],
      widthScale,
      widthMinPixels,
      widthMaxPixels,
      greatCircle,
      useShortestPath:
        wrapLongitude && !this.state.preproject && this.state.sourceCrs?.signature === 'WGS84'
    };

    const model = this.state.model!;
    model.shaderInputs.setProps({arc: arcProps});
    model.setVertexCount(numSegments * 2);
    if (this.state.columns)
      this.state.columns.draw(
        model,
        this.context.renderPass,
        offset => model.shaderInputs.setProps({arc: {rowIndexOffset: offset}}),
        this.getModelDrawOptions(model, opts),
        this.getNumInstances()
      );
    else model.draw(this.context.renderPass, this.getModelDrawOptions(model, opts));
  }

  protected _getModel(): GPUVectorModel {
    const ModelClass = this.state.columns ? GPUVectorModel : DeckGPUVectorModel;
    return new ModelClass(this.context.device, {
      ...this.getShaders(),
      id: this.props.id,
      bufferLayout:
        this.state.columns?.getBufferLayouts() ?? this.getAttributeManager()!.getBufferLayouts(),
      topology: 'triangle-strip',
      enforceMatchingVectorLengths: Boolean(this.state.columns),
      inferDrawCount: this.state.columns ? 'instance' : 'no',
      isInstanced: true
    });
  }
}
