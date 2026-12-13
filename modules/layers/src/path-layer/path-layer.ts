// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ArrowAccessor, ArrowAccessorFunction} from '@deck.gl/core';
import {
  Layer,
  _GPUVectorModel as GPUVectorModel,
  WebMercatorViewport,
  project,
  project32,
  color,
  picking,
  UNIT,
  _deepEqual as deepEqual,
  _pathUniforms as pathUniforms,
  type _PathProps as PathProps,
  _pathShaderWGSL as shaderWGSL,
  _pathShaderPlugin as pathShaderPlugin
} from '@deck.gl/core';
import {Geometry} from '@luma.gl/engine';
import type {Model} from '@luma.gl/engine';
import PathTesselator, {PATH_POSITION_PADDING} from './path-tesselator';
import {getMetersPerUnit} from '../utils';

import vs from './path-layer-vertex.glsl';
import fs from './path-layer-fragment.glsl';

import type {
  LayerProps,
  LayerDataSource,
  Color,
  Accessor,
  AccessorFunction,
  Unit,
  UpdateParameters,
  GetPickingInfoParams,
  PickingInfo,
  DefaultProps,
  ProjectUniforms,
  Viewport
} from '@deck.gl/core';
import type {PathGeometry} from './path';
import type {GeographicClip} from '../utils/geographic-clip';
import {assertGeographicClipInput, resolveGeographicClip} from '../utils/geographic-clip';

type _PathLayerProps<DataT> = {
  data: LayerDataSource<DataT>;
  /** Sampled edge error in map meters for a projected or geocentric preprojecting viewport.
   * Zero disables refinement.
   * Requires normalized geometry, finite samples and pre-split projection seams.
   * Throws when math.gl refinement limits are exhausted.
   * @experimental
   * @default 0
   */
  _projectionTolerance?: number;
  /** Clip CPU-preprojected WGS84 paths. Use true for the view's seam and latitude band.
   * Pass an object to override these values.
   * @experimental
   * @default null
   */
  _geographicClip?: true | GeographicClip | null;
  /** Avoid grid splitting when a closed polygon outline is adaptively refined. @internal */
  _projectionNoCut?: boolean;
  /** The units of the line width, one of `'meters'`, `'common'`, and `'pixels'`
   * @default 'meters'
   */
  widthUnits?: Unit;
  /**
   * Path width multiplier.
   * @default 1
   */
  widthScale?: number;
  /**
   * The minimum path width in pixels. This prop can be used to prevent the path from getting too thin when zoomed out.
   * @default 0
   */
  widthMinPixels?: number;
  /**
   * The maximum path width in pixels. This prop can be used to prevent the path from getting too thick when zoomed in.
   * @default Number.MAX_SAFE_INTEGER
   */
  widthMaxPixels?: number;
  /**
   * Type of joint. If `true`, draw round joints. Otherwise draw miter joints.
   * @default false
   */
  jointRounded?: boolean;
  /**
   * Type of caps. If `true`, draw round caps. Otherwise draw square caps.
   * @default false
   */
  capRounded?: boolean;
  /**
   * The maximum extent of a joint in ratio to the stroke width. Only works if `jointRounded` is `false`.
   * @default 4
   */
  miterLimit?: number;
  /**
   * When enabled, computes edge coverage in the shader. When disabled, relies on render-target
   * multisampling. Shader-computed coverage can cause artifacts where a path overlaps itself. Only
   * the edges along the width of the path are smoothed - flat caps at the two ends are not.
   * @default false
   * @see https://luma.gl/docs/api-guide/gpu/gpu-antialiasing
   */
  antialiasing?: boolean;
  /**
   * If `true`, extrude the path in screen space (width always faces the camera).
   * If `false`, the width always faces up (z).
   * @default false
   */
  billboard?: boolean;
  /**
   * (Experimental) If `'loop'` or `'open'`, will skip normalizing the coordinates returned by `getPath` and instead assume all paths are to be loops or open paths.
   * When normalization is disabled, paths must be specified in the format of flat array. Open paths must contain at least 2 vertices and closed paths must contain at least 3 vertices.
   * @default null
   */
  _pathType?: null | 'loop' | 'open';
  /**
   * Path geometry accessor.
   */
  getPath?: ArrowAccessorFunction<DataT, PathGeometry>;
  /**
   * Path color accessor.
   * @default [0, 0, 0, 255]
   */
  getColor?: ArrowAccessor<DataT, Color | Color[]>;
  /**
   * Path width accessor.
   * @default 1
   */
  getWidth?: ArrowAccessor<DataT, number | number[]>;
  /**
   * @deprecated Use `jointRounded` and `capRounded` instead
   */
  rounded?: boolean;
};

export type PathLayerProps<DataT = unknown> = _PathLayerProps<DataT> & LayerProps;

const DEFAULT_COLOR = [0, 0, 0, 255] as const;

const defaultProps: DefaultProps<PathLayerProps> = {
  widthUnits: 'meters',
  widthScale: {type: 'number', min: 0, value: 1},
  widthMinPixels: {type: 'number', min: 0, value: 0},
  widthMaxPixels: {type: 'number', min: 0, value: Number.MAX_SAFE_INTEGER},
  jointRounded: false,
  capRounded: false,
  miterLimit: {type: 'number', min: 0, value: 4},
  antialiasing: false,
  billboard: false,
  _pathType: null,
  _projectionTolerance: {type: 'number', value: 0, min: 0},
  _geographicClip: {type: 'object', value: null, compare: 2},
  _projectionNoCut: false,

  getPath: {type: 'accessor', arrow: 'row', value: (object: any) => object.path},
  getColor: {type: 'accessor', arrow: 'row-color', value: DEFAULT_COLOR},
  getWidth: {type: 'accessor', arrow: 'row', value: 1},

  // deprecated props
  rounded: {deprecatedFor: ['jointRounded', 'capRounded']}
};

const ATTRIBUTE_TRANSITION = {
  enter: (value, chunk) => {
    return chunk.length ? chunk.subarray(chunk.length - value.length) : value;
  }
};

type PathProjectionScale = number[] | null;

function getPathProjectionScale(viewport: Viewport): PathProjectionScale {
  if (viewport.isGeospatial) {
    return null;
  }
  const {unitsPerMeter} = viewport.distanceScales;
  return [unitsPerMeter[0], unitsPerMeter[1], unitsPerMeter[2]];
}

function pathProjectionScalesEqual(
  left: PathProjectionScale | undefined,
  right: PathProjectionScale
): boolean {
  return (
    left === right ||
    Boolean(
      left &&
        right &&
        left.length === right.length &&
        left.every((value, index) => value === right[index])
    )
  );
}

/** Render lists of coordinate points as extruded polylines with mitering. */
export default class PathLayer<DataT = any, ExtraPropsT extends {} = {}> extends Layer<
  ExtraPropsT & Required<_PathLayerProps<DataT>>
> {
  static defaultProps = defaultProps;
  static layerName = 'PathLayer';

  state!: {
    model?: Model;
    pathTesselator: PathTesselator;
    subdivisionStep?: number;
    pathProjectionScale: PathProjectionScale;
  } & Layer['state'];

  getShaders() {
    const {antialiasing} = this.props;
    return super.getShaders({
      vs,
      fs,
      source: shaderWGSL,
      plugins: this.context.device.type === 'webgpu' ? [pathShaderPlugin] : [],
      defines: antialiasing ? {ANTIALIASING: 1} : {},
      modules: [project32, color, picking, pathUniforms]
    }); // 'project' module added by default.
  }

  get wrapLongitude(): boolean {
    return false;
  }

  getBounds(): [number[], number[]] | null {
    if (this.context.device.type === 'webgpu') {
      return null;
    }
    return this.getAttributeManager()?.getBounds(['vertexPositions']);
  }

  private getPathProjectionScale(viewport: Viewport): PathProjectionScale {
    const coordinateSystem = this.props.coordinateSystem;
    const hasDashMetrics = Boolean(this.getAttributeManager()?.getAttributes().instanceDashOffsets);
    if (!hasDashMetrics) {
      return null;
    }

    const trackViewportScale =
      viewport instanceof WebMercatorViewport &&
      viewport.zoom >= 12 &&
      // Offset coordinate systems use their fixed coordinateOrigin as the projection origin.
      // Absolute CRS inputs and Cartesian paths follow the viewport center instead.
      coordinateSystem !== 'meter-offsets' &&
      coordinateSystem !== 'lnglat-offsets';

    if (trackViewportScale) {
      const projectUniforms = project.getUniforms({
        viewport,
        coordinateSystem,
        sourceCrs: this.internalState!.sourceCrs,
        coordinateOrigin: this.props.coordinateOrigin,
        autoWrapLongitude: this.wrapLongitude
      }) as ProjectUniforms;
      return [
        viewport.projectionMode,
        projectUniforms.coordinateOrigin[1],
        projectUniforms.commonOrigin[1],
        ...projectUniforms.commonUnitsPerWorldUnit,
        ...projectUniforms.commonUnitsPerWorldUnit2,
        projectUniforms.commonUnitsPerMeter[2]
      ];
    }

    const projectionScale = getPathProjectionScale(viewport);
    return projectionScale
      ? [viewport.projectionMode, ...projectionScale]
      : [viewport.projectionMode];
  }

  shouldUpdateState(params: UpdateParameters<this>): boolean {
    const {viewport} = this.context;
    return (
      super.shouldUpdateState(params) ||
      this.state?.subdivisionStep !== this.getSubdivisionStep() ||
      !pathProjectionScalesEqual(
        this.state?.pathProjectionScale,
        this.getPathProjectionScale(viewport)
      )
    );
  }

  initializeState() {
    const noAlloc = true;
    const isWebGPU = this.context.device.type === 'webgpu';
    const attributeManager = this.getAttributeManager();
    /* eslint-disable max-len */
    attributeManager!.addInstanced({
      ...(isWebGPU
        ? {
            // WebGPU cannot express WebGL's vertexOffset window in one vertex buffer layout.
            // Pack each segment's [left, start, end, right] high and low position parts instead.
            pathPositions: {
              ...this.usePositionTransforms(),
              size: 24,
              type: 'float32',
              transition: false,
              accessor: 'getPath',
              // eslint-disable-next-line @typescript-eslint/unbound-method
              update: this.calculateWebGPUPositions,
              shaderAttributes: {
                instanceLeftPositions: {size: 3, elementOffset: 0},
                instanceStartPositions: {size: 3, elementOffset: 3},
                instanceEndPositions: {size: 3, elementOffset: 6},
                instanceRightPositions: {size: 3, elementOffset: 9},
                instanceLeftPositions64Low: {size: 3, elementOffset: 12},
                instanceStartPositions64Low: {size: 3, elementOffset: 15},
                instanceEndPositions64Low: {size: 3, elementOffset: 18},
                instanceRightPositions64Low: {size: 3, elementOffset: 21}
              },
              noAlloc
            }
          }
        : {
            vertexPositions: {
              ...this.usePositionTransforms(),
              size: 3,
              // Start filling buffer from 1 vertex in
              vertexOffset: 1,
              endPadding: PATH_POSITION_PADDING,
              type: 'float64',
              fp64: this.use64bitPositions(),
              transition: ATTRIBUTE_TRANSITION,
              accessor: 'getPath',
              // eslint-disable-next-line @typescript-eslint/unbound-method
              update: this.calculatePositions,
              noAlloc,
              shaderAttributes: {
                instanceLeftPositions: {
                  vertexOffset: 0
                },
                instanceStartPositions: {
                  vertexOffset: 1
                },
                instanceEndPositions: {
                  vertexOffset: 2
                },
                instanceRightPositions: {
                  vertexOffset: 3
                }
              }
            }
          }),
      instanceTypes: {
        size: 1,
        type: isWebGPU ? 'float32' : 'uint8',
        // eslint-disable-next-line @typescript-eslint/unbound-method
        update: this.calculateSegmentTypes,
        noAlloc
      },
      instanceStrokeWidths: {
        transform: null,
        size: 1,
        accessor: 'getWidth',
        transition: isWebGPU ? false : ATTRIBUTE_TRANSITION,
        defaultValue: 1,
        bufferGroup: 'path-instance-data'
      },
      instanceColors: {
        transform: null,
        size: this.props.colorFormat.length,
        type: 'unorm8',
        accessor: 'getColor',
        semanticType: 'color',
        transition: isWebGPU ? false : ATTRIBUTE_TRANSITION,
        defaultValue: DEFAULT_COLOR,
        bufferGroup: 'path-instance-data'
      },
      /** Source path row for each generated segment/joint instance. */
      rowIndexes: {
        size: 1,
        type: 'uint32',
        accessor: (object, {index}) => (object && object.__source ? object.__source.index : index),
        // AttributeManager only materializes buffer groups on WebGPU, so WebGL keeps its layout.
        bufferGroup: 'path-instance-data'
      }
    });
    /* eslint-enable max-len */

    this.setState({
      pathTesselator: new PathTesselator({
        fp64: this.use64bitPositions(),
        isWebGPU
      }),
      subdivisionStep: this.getSubdivisionStep(),
      pathProjectionScale: this.getPathProjectionScale(this.context.viewport)
    });
  }

  updateState(params: UpdateParameters<this>) {
    super.updateState(params);
    const {props, oldProps, changeFlags} = params;

    const attributeManager = this.getAttributeManager();
    // An inactive transform still forces CPU conversion of binary attributes.
    // Attach refinement validators only while refinement is enabled.
    // Transition attributes have separate settings; update the source descriptors.
    const attributes = attributeManager!.attributes;
    attributes.instanceStrokeWidths.settings.transform = props._projectionTolerance
      ? transformRefinedWidth
      : null;
    attributes.instanceColors.settings.transform = props._projectionTolerance
      ? transformRefinedColor
      : null;
    const {viewport} = this.context;
    const subdivisionStepChanged = this.state.subdivisionStep !== this.getSubdivisionStep();
    const pathProjectionScale = this.getPathProjectionScale(viewport);
    const pathProjectionScaleChanged = !pathProjectionScalesEqual(
      this.state.pathProjectionScale,
      pathProjectionScale
    );

    const getPathChanged =
      changeFlags.updateTriggersChanged &&
      (changeFlags.updateTriggersChanged.all || changeFlags.updateTriggersChanged.getPath);
    const {pathTesselator} = this.state;
    const geographicSource = this.state.sourceCrs?.signature === 'WGS84';
    const geographicClip =
      this.state.preproject && geographicSource
        ? resolveGeographicClip(props._geographicClip, viewport)
        : undefined;
    const geometryConfigurationChanged =
      changeFlags.projectionChanged ||
      (this.state.preproject &&
        (!deepEqual(props.modelMatrix, oldProps.modelMatrix, 1) ||
          !deepEqual(props.coordinateOrigin, oldProps.coordinateOrigin, 1))) ||
      getPathChanged ||
      props._projectionTolerance !== oldProps._projectionTolerance ||
      !deepEqual(geographicClip, pathTesselator.opts.geographicClip, 2) ||
      props._projectionNoCut !== oldProps._projectionNoCut ||
      props._pathType !== oldProps._pathType ||
      props.positionFormat !== oldProps.positionFormat ||
      props.wrapLongitude !== oldProps.wrapLongitude ||
      subdivisionStepChanged;
    const geometryChanged = changeFlags.dataChanged || geometryConfigurationChanged;

    if (geometryChanged) {
      const buffers = (props.data as any).attributes || {};
      const projectionToleranceScale = getMetersPerUnit(this.state.packedCrs);
      if (
        props._projectionTolerance &&
        (!projectionToleranceScale ||
          !this.usePositionTransforms().transform ||
          props._pathType ||
          (buffers.getPath && !ArrayBuffer.isView(buffers.getPath.value ?? buffers.getPath)) ||
          Object.keys(buffers).some(key => key !== 'getPath'))
      ) {
        throw new Error(
          'Projection refinement requires linear target units, normalized paths and per-object attributes'
        );
      }

      if (geographicClip) {
        assertGeographicClipInput({
          buffers,
          positionsKey: 'getPath',
          modelMatrix: props.modelMatrix,
          coordinateOrigin: props.coordinateOrigin
        });
      }
      pathTesselator.updateGeometry({
        data: props.data,
        geometryBuffer: buffers.getPath,
        buffers,
        normalize: !props._pathType,
        loop: props._pathType === 'loop',
        getGeometry: props.getPath as AccessorFunction<DataT, PathGeometry>,
        transform: this.usePositionTransforms().transform?.bind(this),
        positionFormat: props.positionFormat,
        // Longitude cutting assumes geographic input and cannot run on preprojected coordinates.
        wrapLongitude: props.wrapLongitude && !this.state.preproject && geographicSource,
        geographicClip,
        // Subdivision runs in accessor coordinates before the source CRS transform.
        resolution: props._projectionNoCut ? 0 : this.getSubdivisionStep(),
        projectionTolerance: props._projectionTolerance,
        projectionToleranceScale: projectionToleranceScale ?? undefined,
        // A partial data diff is only valid while normalization inputs remain unchanged.
        dataChanged: geometryConfigurationChanged ? undefined : changeFlags.dataChanged
      });
      this.setState({
        numInstances: pathTesselator.instanceCount,
        startIndices: pathTesselator.vertexStarts,
        subdivisionStep: this.getSubdivisionStep(),
        pathProjectionScale
      });
      if (!changeFlags.dataChanged || geometryConfigurationChanged) {
        // Base `layer.updateState` only invalidates all attributes on data change
        // Cover the rest of the scenarios here
        attributeManager!.invalidateAll();
      } else if (pathProjectionScaleChanged) {
        // A data diff invalidates only its row range, while projection scale affects every path.
        attributeManager!.invalidate('instanceDashOffsets');
      }
    } else if (pathProjectionScaleChanged) {
      this.setState({pathProjectionScale});
      attributeManager!.invalidate('instanceDashOffsets');
    }

    if (changeFlags.extensionsChanged || props.antialiasing !== oldProps.antialiasing) {
      this.state.model?.destroy();
      this.state.model = this._getModel();
      attributeManager!.invalidateAll();
    }
  }

  getPickingInfo(params: GetPickingInfoParams): PickingInfo {
    const info = super.getPickingInfo(params);
    const {index} = info;
    const data = this.props.data as any[];

    // Check if data comes from a composite layer, wrapped with getSubLayerRow
    if (data[0] && data[0].__source) {
      // index decoded from picking color refers to the source index
      info.object = data.find(d => d.__source.index === index);
    }
    return info;
  }

  /** Override base Layer method */
  disablePickingIndex(objectIndex: number) {
    const data = this.props.data as any[];

    // Check if data comes from a composite layer, wrapped with getSubLayerRow
    if (data[0] && data[0].__source) {
      // index decoded from picking color refers to the source index
      for (let i = 0; i < data.length; i++) {
        if (data[i].__source.index === objectIndex) {
          this._disablePickingIndex(i);
        }
      }
    } else {
      super.disablePickingIndex(objectIndex);
    }
  }

  draw(opts) {
    const {
      jointRounded,
      capRounded,
      billboard,
      miterLimit,
      widthUnits,
      widthScale,
      widthMinPixels,
      widthMaxPixels
    } = this.props;

    const model = this.state.model!;
    const pathProps: PathProps = {
      jointType: Number(jointRounded),
      capType: Number(capRounded),
      billboard,
      widthUnits: UNIT[widthUnits],
      widthScale,
      miterLimit,
      widthMinPixels,
      widthMaxPixels
    };
    model.shaderInputs.setProps({path: pathProps});
    model.draw(this.context.renderPass, this.getModelDrawOptions(model, opts));
  }

  protected _getModel(): Model {
    /*
     *       _
     *        "-_ 1                   3                       5
     *     _     "o---------------------o-------------------_-o
     *       -   / ""--..__              '.             _.-' /
     *   _     "@- - - - - ""--..__- - - - x - - - -_.@'    /
     *    "-_  /                   ""--..__ '.  _,-` :     /
     *       "o----------------------------""-o'    :     /
     *      0,2                            4 / '.  :     /
     *                                      /   '.:     /
     *                                     /     :'.   /
     *                                    /     :  ', /
     *                                   /     :     o
     */

    // biome-ignore format: preserve layout
    const SEGMENT_INDICES = [
      // start corner
      0, 1, 2,
      // body
      1, 4, 2,
      1, 3, 4,
      // end corner
      3, 5, 4
    ];

    // [0] position on segment - 0: start, 1: end
    // [1] side of path - -1: left, 0: center (joint), 1: right
    // biome-ignore format: preserve layout
    const SEGMENT_POSITIONS = [
      // bevel start corner
      0, 0,
      // start inner corner
      0, -1,
      // start outer corner
      0, 1,
      // end inner corner
      1, -1,
      // end outer corner
      1, 1,
      // bevel end corner
      1, 0
    ];

    return new GPUVectorModel(this.context.device, {
      ...this.getShaders(),
      id: this.props.id,
      bufferLayout: this.getAttributeManager()!.getBufferLayouts(),
      geometry: new Geometry({
        topology: 'triangle-list',
        attributes: {
          indices: new Uint16Array(SEGMENT_INDICES),
          positions: {value: new Float32Array(SEGMENT_POSITIONS), size: 2}
        }
      }),
      isInstanced: true
    });
  }

  protected calculatePositions(attribute) {
    const {pathTesselator} = this.state;

    attribute.startIndices = pathTesselator.vertexStarts;
    attribute.value = pathTesselator.get('positions');
  }

  protected calculateSegmentTypes(attribute) {
    const {pathTesselator} = this.state;

    attribute.startIndices = pathTesselator.vertexStarts;
    attribute.value = pathTesselator.get('segmentTypes');
  }

  protected calculateWebGPUPositions(attribute) {
    const {pathTesselator} = this.state;
    const value = pathTesselator.get('positions');

    if (!value) {
      attribute.value = null;
      return;
    }

    const numInstances = pathTesselator.instanceCount;
    const result = new Float32Array(numInstances * 24);
    // WebGL reads a padded neighbor window using `vertexOffset: 1`; this materializes
    // the same [-1, 0, 1, 2] access pattern explicitly for the WebGPU layout.
    const neighborOffsets = [-1, 0, 1, 2];

    for (let i = 0; i < numInstances; i++) {
      const targetIndex = i * 24;
      for (let vertexOffset = 0; vertexOffset < 4; vertexOffset++) {
        const sourceVertex = i + neighborOffsets[vertexOffset];
        const targetOffset = targetIndex + vertexOffset * 3;
        for (let j = 0; j < 3; j++) {
          const position =
            sourceVertex >= 0 && sourceVertex < numInstances ? value[sourceVertex * 3 + j] : 0;
          const highPart = Math.fround(position);
          result[targetOffset + j] = highPart;
          result[targetOffset + j + 12] = position - highPart;
        }
      }
    }

    attribute.startIndices = pathTesselator.vertexStarts;
    attribute.value = result;
  }
}

function transformRefinedWidth(this: PathLayer, value) {
  if (this.props._projectionTolerance && typeof value !== 'number') {
    throw new Error('Projection refinement requires per-object widths');
  }
  return value;
}

function transformRefinedColor(this: PathLayer, value) {
  if (this.props._projectionTolerance && (typeof value?.[0] === 'object' || value?.length > 4)) {
    throw new Error('Projection refinement requires per-object colors');
  }
  // RGB attributes must not treat a single RGBA color as packed vertex data.
  return this.props._projectionTolerance && this.props.colorFormat === 'RGB' && value?.length === 4
    ? value.slice(0, 3)
    : value;
}
