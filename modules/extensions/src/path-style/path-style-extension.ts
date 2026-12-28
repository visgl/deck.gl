// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {getPathStylePlugin, getSDFDashPlugin} from './shaders.wgsl';
import {
  LayerExtension,
  WebMercatorViewport,
  createIterable,
  log,
  project,
  _deepEqual as deepEqual
} from '@deck.gl/core';
import {vec3} from '@math.gl/core/matrix';
import {vec4} from '@math.gl/core/matrix';
import type {NumericArray, TypedArray} from '@math.gl/core/matrix';
import {
  dashInjections,
  Defines,
  offsetInjections,
  pathStylePipelineInjections,
  scatterplotDashInjections,
  textBackgroundDashInjections
} from './shaders.glsl';

import type {
  Accessor,
  Attribute,
  Layer,
  LayerContext,
  ProjectUniforms,
  UpdateParameters
} from '@deck.gl/core';

const defaultProps = {
  getDashArray: {type: 'accessor', value: [0, 0]},
  _getDashSourceDistances: {type: 'accessor', value: null, constantTypes: ['array']},
  getOffset: {type: 'accessor', value: 0},
  dashJustified: false,
  dashGapPickable: false,
  dashUnits: 'widths'
};

/**
 * What `getDashArray` is measured in.
 *
 * `'widths'` is relative to half the stroke width and is the historical behavior, so a dash
 * scales with the line. `'pixels'` uses nominal zoom-stable projected pixels: exact for flat or
 * orthographic paths and approximate under pitch, perspective, or elevation. `'meters'` uses the
 * local projection scale, while `'common'` uses deck.gl common-coordinate-space units.
 */
export type DashUnits = 'widths' | 'pixels' | 'meters' | 'common';

/** Keep in sync with the branch in the dash vertex shader. */
const DASH_UNITS: Record<DashUnits, number> = {
  widths: 0,
  pixels: 1,
  meters: 2,
  common: 3
};

type PathStyleProps = {
  dashAlignMode: number;
  dashGapPickable: boolean;
  dashUnits: number;
};

type SDFDashStyleProps = {
  dashGapPickable: boolean;
};

export type PathStyleExtensionProps<DataT = any> = {
  /**
   * Accessor for the dash array to draw each path with: `[dashSize, gapSize]` in the units
   * selected by `dashUnits`. By default those units are relative to *half* the path width,
   * so `[4, 5]` on a path 10 pixels wide draws 20 pixel dashes separated by 25 pixel gaps.
   * Requires the `dash` option to be on.
   */
  getDashArray?: Accessor<DataT, Readonly<[number, number]>>;
  /**
   * Experimental. Supply one cumulative distance in meters per path vertex.
   * @default null
   */
  _getDashSourceDistances?: Accessor<DataT, NumericArray>;
  /**
   * Accessor for the offset to draw each path with, relative to the width of the path.
   * Negative offset is to the left hand side, and positive offset is to the right hand side.
   * @default 0
   */
  getOffset?: Accessor<DataT, number>;
  /**
   * If `true`, adjust gaps for the dashes to align at both ends.
   * @default false
   */
  dashJustified?: boolean;
  /**
   * If `true`, gaps between solid strokes are pickable. If `false`, only the solid strokes are pickable.
   * @default false
   */
  dashGapPickable?: boolean;
  /**
   * What `getDashArray` is measured in. `'widths'` is relative to half the stroke width, so a
   * dash scales with the line. `'pixels'` uses nominal zoom-stable projected pixels, which are
   * exact for flat or orthographic paths and approximate under pitch, perspective, or elevation.
   * `'meters'` uses the local projection scale and `'common'` uses deck.gl common space.
   * Only applies to `PathLayer` and composite layers that render paths; scatterplot outlines
   * and text backgrounds continue to interpret dash arrays relative to their stroke width.
   * @default 'widths'
   */
  dashUnits?: DashUnits;
};

/** How the dash pattern is positioned along a path. */
export type DashMode = 'segment' | 'path';

/** Options for configuring a {@link PathStyleExtension}. */
export type PathStyleExtensionOptions = {
  /**
   * Add capability to render dashed lines.
   * @default false
   */
  dash?: boolean;
  /**
   * Add capability to offset lines.
   * @default false
   */
  offset?: boolean;
  /**
   * How the dash pattern is positioned along a path. `'path'` keeps dashes continuous across
   * rendered segments, at the cost of a vertex attribute and a CPU pass over the geometry.
   * @default 'segment'
   */
  dashMode?: DashMode;
  /**
   * Experimental. Use source distances for dash phase and spacing. Requires `dashMode: 'path'`.
   * @default false
   */
  _dashSourceDistance?: boolean;
  /**
   * Improve dash rendering quality in certain circumstances. Note that this option introduces additional performance overhead.
   * @deprecated Use `dashMode: 'path'` instead.
   * @default false
   */
  highPrecisionDash?: boolean;
};

type ResolvedPathStyleExtensionOptions = Required<PathStyleExtensionOptions>;

type LayerType = 'path' | 'scatterplot' | 'textBackground';

/** PathLayer tessellation data used to measure dash distances. */
type PathDashTessellation = {
  /** Index of the first tessellated vertex in each row. */
  vertexStarts: number[];
  /** Number of tessellated vertices. */
  instanceCount: number;
  /** Whether the tessellator normalizes paths. */
  normalize: boolean;
  /** Whether the tessellator packs positions for WebGPU. */
  opts?: {isWebGPU?: boolean};
  /** Reads packed tessellated positions. */
  get(name: 'positions'): TypedArray | null;
  /** Lists rendered segment indices in path order. */
  getPathSegmentIndices(row: number): number[];
};

const PATH_STYLE_ATTRIBUTES = ['instanceDashArrays', 'instanceDashOffsets', 'instanceOffsets'];

function dashMetricsProjectionPropsChanged({
  props,
  oldProps,
  changeFlags
}: UpdateParameters<Layer<PathStyleExtensionProps>>): boolean {
  // Data, accessors, and tessellation configuration invalidate through AttributeManager and
  // PathLayer. PathLayer separately tracks viewport projection scale. These are the remaining
  // layer props consumed by the project uniforms used to calculate dash metrics. Core owns
  // CRS comparison and reports it through projectionChanged.
  return (
    !deepEqual(props.modelMatrix, oldProps.modelMatrix, 2) ||
    changeFlags.projectionChanged ||
    !deepEqual(props.coordinateOrigin, oldProps.coordinateOrigin, 1)
  );
}

/** Update triggers cover functions. A new constant has no trigger, because the attribute has an updater. */
function constantSourceDistancesChanged({
  props: {_getDashSourceDistances: distances},
  oldProps: {_getDashSourceDistances: oldDistances}
}: UpdateParameters<Layer<PathStyleExtensionProps>>): boolean {
  return (
    distances !== oldDistances &&
    (typeof distances !== 'function' || typeof oldDistances !== 'function') &&
    !deepEqual(distances, oldDistances, 1)
  );
}

function projectRenderedPathPosition(
  layer: Layer<PathStyleExtensionProps>,
  position: number[],
  projectUniforms: ProjectUniforms
): [number, number, number] {
  const viewport = layer.context.viewport;
  if (!(viewport instanceof WebMercatorViewport) || viewport.zoom < 12) {
    return layer.projectPosition(
      position,
      layer.state.preproject
        ? {
            // Tessellated positions have already consumed source conversion and transforms.
            sourceCrs: layer.internalState!.packedCrs!,
            modelMatrix: null,
            coordinateOrigin: [0, 0, 0],
            autoOffset: false
          }
        : {autoOffset: false}
    );
  }

  // High-zoom Web Mercator shaders use a center-relative Taylor projection for precision.
  // Layer#projectPosition deliberately returns the exact, viewport-independent projection,
  // so reproduce project_position here to keep CPU phase continuous with each GPU segment.
  const positionWorld = vec4.transformMat4(
    [],
    [position[0], position[1], position[2] || 0, 1],
    projectUniforms.modelMatrix
  );
  switch (layer.props.coordinateSystem) {
    case 'meter-offsets':
    case 'lnglat-offsets':
      // Offset attributes are already relative to the shader's geographic origin.
      break;
    default:
      if (
        layer.internalState!.packedCrs?.signature === 'WGS84' &&
        Math.abs(positionWorld[1] - projectUniforms.coordinateOrigin[1]) > 0.25
      ) {
        let longitude = positionWorld[0];
        if (projectUniforms.wrapLongitude) {
          longitude = ((((longitude + 180) % 360) + 360) % 360) - 180;
        }
        const commonPosition = viewport.projectPosition([longitude, positionWorld[1], 0]);
        return [
          commonPosition[0] - projectUniforms.commonOrigin[0],
          commonPosition[1] - projectUniforms.commonOrigin[1],
          positionWorld[2] * projectUniforms.commonUnitsPerMeter[2]
        ];
      }
      vec3.sub(positionWorld, positionWorld, projectUniforms.coordinateOrigin);
  }

  const deltaLatitude = positionWorld[1];
  const scale = vec3.scaleAndAdd(
    [],
    projectUniforms.commonUnitsPerWorldUnit,
    projectUniforms.commonUnitsPerWorldUnit2,
    deltaLatitude
  );
  return vec3.multiply([], positionWorld, scale) as [number, number, number];
}

/** Position of the scalar source distances in a binary attribute, in array elements. */
type BinaryDistances = {value: TypedArray; offset: number; stride: number; vertexCount: number};

function getBinaryDistances(
  attribute?: TypedArray | {value: TypedArray; size?: number; offset?: number; stride?: number}
): BinaryDistances | undefined {
  const {value, size, offset, stride} = ArrayBuffer.isView(attribute)
    ? {value: attribute}
    : ({...attribute} as Partial<Exclude<typeof attribute, TypedArray | undefined>>);
  if (!ArrayBuffer.isView(value)) {
    return undefined;
  }
  const firstElement = (offset || 0) / value.BYTES_PER_ELEMENT;
  const elementStride = stride ? stride / value.BYTES_PER_ELEMENT : size || 1;
  return {
    value,
    offset: firstElement,
    stride: elementStride,
    vertexCount: Math.max(0, Math.ceil((value.length - firstElement) / elementStride))
  };
}

/** Returns the source distances of the vertices from `start` to `end`. */
function readBinaryDistances(
  {value, offset, stride}: BinaryDistances,
  start: number,
  end: number
): NumericArray {
  return stride === 1
    ? value.subarray(offset + start, offset + end)
    : Array.from({length: end - start}, (_, i) => value[offset + (start + i) * stride]);
}

/** Adds selected features to the `PathLayer`, `ScatterplotLayer`, `TextBackgroundLayer`, and composite layers that render them. */
export default class PathStyleExtension extends LayerExtension<ResolvedPathStyleExtensionOptions> {
  static defaultProps = defaultProps;
  static extensionName = 'PathStyleExtension';

  constructor({
    dash = false,
    offset = false,
    dashMode,
    _dashSourceDistance = false,
    highPrecisionDash = false
  }: PathStyleExtensionOptions = {}) {
    const resolvedDashMode: DashMode = dashMode ?? (highPrecisionDash ? 'path' : 'segment');
    if (_dashSourceDistance && resolvedDashMode !== 'path') {
      throw new Error("PathStyleExtension: _dashSourceDistance requires dashMode: 'path'.");
    }
    super({
      dash: dash || highPrecisionDash || dashMode !== undefined,
      offset,
      dashMode: resolvedDashMode,
      _dashSourceDistance,
      highPrecisionDash: resolvedDashMode === 'path'
    });
  }

  private getLayerType(layer: Layer): LayerType | null {
    if ('pathTesselator' in layer.state) {
      return 'path';
    }
    const layerName = (layer.constructor as any).layerName;
    if (layerName === 'ScatterplotLayer') {
      return 'scatterplot';
    }
    if (layerName === 'TextBackgroundLayer') {
      return 'textBackground';
    }
    return null;
  }

  private synchronizeAttributes(layer: Layer<PathStyleExtensionProps>): boolean {
    const attributeManager = layer.getAttributeManager();
    const layerType = this.getLayerType(layer);
    if (!attributeManager || !layerType) {
      return false;
    }

    const attributes = attributeManager.getAttributes();
    const desiredAttributes = new Set<string>();
    if (this.opts.dash) {
      desiredAttributes.add('instanceDashArrays');
    }
    if (layerType === 'path' && this.opts.dash && this.opts.dashMode === 'path') {
      desiredAttributes.add('instanceDashOffsets');
    }
    if (layerType === 'path' && this.opts.offset) {
      desiredAttributes.add('instanceOffsets');
    }

    const dashMetricsSize = this.opts._dashSourceDistance ? 3 : 2;
    let topologyChanged = false;
    for (const attributeName of PATH_STYLE_ATTRIBUTES) {
      const attribute = attributes[attributeName];
      if (
        attribute &&
        (!desiredAttributes.has(attributeName) ||
          (attributeName === 'instanceDashOffsets' && attribute.size !== dashMetricsSize))
      ) {
        attributeManager.remove([attributeName]);
        topologyChanged = true;
      }
    }

    if (desiredAttributes.has('instanceDashArrays') && !attributes.instanceDashArrays) {
      attributeManager.addInstanced({
        instanceDashArrays: {size: 2, accessor: 'getDashArray'}
      });
      topologyChanged = true;
    }
    if (
      desiredAttributes.has('instanceDashOffsets') &&
      attributes.instanceDashOffsets?.size !== dashMetricsSize
    ) {
      attributeManager.addInstanced({
        instanceDashOffsets: {
          size: dashMetricsSize,
          // An accessor array registers triggers and leaves binary sources to the updater.
          accessor: this.opts._dashSourceDistance
            ? ['getPath', '_getDashSourceDistances']
            : ['getPath'],
          // eslint-disable-next-line @typescript-eslint/unbound-method
          update: this.opts._dashSourceDistance
            ? this.calculateSourceDashMetrics
            : this.calculateDashMetrics
        }
      });
      topologyChanged = true;
    }
    if (desiredAttributes.has('instanceOffsets') && !attributes.instanceOffsets) {
      attributeManager.addInstanced({
        instanceOffsets: {size: 1, accessor: 'getOffset'}
      });
      topologyChanged = true;
    }

    return topologyChanged;
  }

  isEnabled(layer: Layer<PathStyleExtensionProps>): boolean {
    return this.getLayerType(layer) !== null;
  }

  getShaders(this: Layer<PathStyleExtensionProps>, extension: this): any {
    const layerType = extension.getLayerType(this);
    if (!layerType) {
      return null;
    }

    if (layerType === 'scatterplot' || layerType === 'textBackground') {
      if (!extension.opts.dash) {
        return null;
      }
      const injections =
        layerType === 'scatterplot' ? scatterplotDashInjections : textBackgroundDashInjections;
      return {plugins: [getSDFDashPlugin(layerType === 'textBackground', injections)]};
    }

    // PathLayer: one ordered coordinate stage plus capability-specific declarations and setup.
    const defines: Defines = {};
    if (extension.opts.dash) {
      defines.DASH_ENABLED = true;
      if (extension.opts.dashMode === 'path') {
        defines.DASH_MODE_PATH = true;
        if (extension.opts._dashSourceDistance) {
          defines.DASH_SOURCE_DISTANCE = true;
        }
      }
    }
    if (extension.opts.offset) {
      defines.PATH_STYLE_OFFSET = true;
    }

    const {dash, offset} = extension.opts;
    const injections = {
      ...((dash || offset) && pathStylePipelineInjections),
      ...(dash && dashInjections),
      ...(offset && offsetInjections)
    };
    return {defines, plugins: [getPathStylePlugin(defines, injections)]};
  }

  initializeState(this: Layer<PathStyleExtensionProps>, context: LayerContext, extension: this) {
    extension.synchronizeAttributes(this);
  }

  updateState(
    this: Layer<PathStyleExtensionProps>,
    params: UpdateParameters<Layer<PathStyleExtensionProps>>,
    extension: this
  ) {
    if (!extension.isEnabled(this)) {
      return;
    }

    if (params.changeFlags.extensionsChanged) {
      const topologyChanged = extension.synchronizeAttributes(this);
      const attributeManager = this.getAttributeManager();
      if (attributeManager && topologyChanged) {
        // PathLayer recreates its model before extension updateState runs. Refresh the new
        // model's layout after adding or removing extension-owned attributes, then ensure all
        // managed buffers are rebound to the recreated vertex array.
        attributeManager.invalidateAll();
        for (const model of this.getModels()) {
          model.setBufferLayout(attributeManager.getBufferLayouts(model));
        }
      }
    }

    if (extension.opts.dash) {
      const layerType = extension.getLayerType(this);
      if (
        layerType === 'path' &&
        extension.opts.dashMode === 'path' &&
        (((!extension.opts._dashSourceDistance || this.state.hasRenderedDashFallback) &&
          dashMetricsProjectionPropsChanged(params)) ||
          (extension.opts._dashSourceDistance && constantSourceDistancesChanged(params)))
      ) {
        this.getAttributeManager()?.invalidate('instanceDashOffsets');
      }
      if (layerType === 'scatterplot' || layerType === 'textBackground') {
        const pathStyleProps: SDFDashStyleProps = {
          dashGapPickable: Boolean(this.props.dashGapPickable)
        };
        this.setShaderModuleProps({pathStyle: pathStyleProps});
      } else {
        const pathStyleProps: PathStyleProps = {
          dashAlignMode: this.props.dashJustified ? 1 : 0,
          dashGapPickable: Boolean(this.props.dashGapPickable),
          dashUnits: DASH_UNITS[this.props.dashUnits ?? 'widths']
        };
        this.setShaderModuleProps({pathStyle: pathStyleProps});
      }
    }
  }

  /**
   * Writes the segment start, row end, and segment length in source meters.
   * Uses rendered dash metrics if the source distances do not match the tessellated row.
   */
  private calculateSourceDashMetrics(
    this: Layer<PathStyleExtensionProps>,
    attribute: Attribute,
    {startRow, endRow}: {startRow: number; endRow: number}
  ): void {
    const {data, _getDashSourceDistances: getDistances} = this.props;
    const pathTesselator = this.state.pathTesselator as PathDashTessellation;
    const {vertexStarts, instanceCount} = pathTesselator;
    const {
      startIndices,
      attributes,
      length: rowCount
    } = data as {
      startIndices?: NumericArray;
      attributes?: {
        _getDashSourceDistances?:
          | TypedArray
          | {value: TypedArray; size?: number; offset?: number; stride?: number};
      };
      length: number;
    };
    const binaryAttribute = attributes?._getDashSourceDistances;
    const binaryDistances = getBinaryDistances(binaryAttribute);

    const {iterable, objectInfo} = createIterable(data, startRow, endRow);
    const output = attribute.value as Float32Array;
    const {size} = attribute;
    let writeRenderedDashMetrics:
      | ReturnType<typeof PathStyleExtension.createRenderedDashMetricsWriter>
      | undefined;
    // A partial update can leave fallback rows outside its range.
    if (startRow === 0 && endRow >= vertexStarts.length - 1) {
      this.state.hasRenderedDashFallback = false;
    }
    attribute.startIndices = vertexStarts;
    for (const object of iterable) {
      const row = ++objectInfo.index;
      const rowStart = vertexStarts[row];
      const rowEnd = vertexStarts[row + 1] ?? instanceCount;
      const vertexCount = rowEnd - rowStart;
      if (vertexCount === 0) {
        continue;
      }
      let distances: NumericArray | undefined;
      if (binaryDistances && startIndices) {
        const start = startIndices[row];
        const end = startIndices[row + 1] ?? binaryDistances.vertexCount;
        if (
          start >= 0 &&
          end >= start &&
          end <= binaryDistances.vertexCount &&
          (row < rowCount - 1 || end === binaryDistances.vertexCount)
        ) {
          distances = readBinaryDistances(binaryDistances, start, end);
        }
      } else if (!binaryAttribute) {
        distances =
          typeof getDistances === 'function' ? getDistances(object, objectInfo) : getDistances;
      }

      const segments = pathTesselator.getPathSegmentIndices(row);
      if (distances?.length !== vertexCount || segments.length !== Math.max(0, vertexCount - 1)) {
        if (writeRenderedDashMetrics === undefined) {
          log.warn('PathStyleExtension: source distances skipped')();
          writeRenderedDashMetrics = PathStyleExtension.createRenderedDashMetricsWriter(
            this,
            attribute
          );
        }
        if (writeRenderedDashMetrics) {
          this.state.hasRenderedDashFallback = true;
          writeRenderedDashMetrics(rowStart, rowEnd, segments);
        } else {
          // GPU-only positions can only measure each rendered segment.
          output.fill(0, rowStart * size, rowEnd * size);
          for (const segmentIndex of segments) {
            output[segmentIndex * size + 2] = -2;
          }
        }
        continue;
      }

      output.fill(0, rowStart * size, rowEnd * size);
      const pathEnd = distances[vertexCount - 1];
      for (const segmentIndex of segments) {
        const vertexIndex = segmentIndex - rowStart;
        const outputIndex = segmentIndex * size;
        const segmentStart = distances[vertexIndex];
        output[outputIndex] = segmentStart;
        output[outputIndex + 1] = pathEnd;
        output[outputIndex + 2] = Math.max(0, distances[vertexIndex + 1] - segmentStart);
      }
    }
  }

  /** Writes ordinary path dash metrics over the updated rows. */
  private calculateDashMetrics(
    this: Layer<PathStyleExtensionProps>,
    attribute: Attribute,
    {startRow, endRow}: {startRow: number; endRow: number}
  ): void {
    const pathTesselator = this.state.pathTesselator as PathDashTessellation | undefined;
    const vertexStarts = pathTesselator?.vertexStarts;
    const instanceCount = pathTesselator?.instanceCount;

    if (
      !vertexStarts ||
      instanceCount === undefined ||
      typeof pathTesselator?.getPathSegmentIndices !== 'function'
    ) {
      throw new Error('PathStyleExtension requires PathLayer tessellation data for path dashes.');
    }

    const writeRenderedDashMetrics = PathStyleExtension.createRenderedDashMetricsWriter(
      this,
      attribute
    );
    if (!writeRenderedDashMetrics) {
      throw new Error(
        'PathStyleExtension cannot calculate whole-path dash metrics from GPU-only getPath data; ' +
          'supply data.attributes.instanceDashOffsets.'
      );
    }

    attribute.startIndices = vertexStarts;
    const firstRow = Math.max(0, startRow);
    const lastRow = Math.min(endRow, vertexStarts.length - 1);
    for (let row = firstRow; row < lastRow; row++) {
      const rowStart = vertexStarts[row];
      const rowEnd = Math.min(vertexStarts[row + 1] ?? instanceCount, instanceCount);
      writeRenderedDashMetrics(rowStart, rowEnd, pathTesselator.getPathSegmentIndices(row));
    }
  }

  /** Creates a writer for common-space dash metrics when positions are readable on the CPU. */
  private static createRenderedDashMetricsWriter(
    layer: Layer<PathStyleExtensionProps>,
    attribute: Attribute
  ): ((rowStart: number, rowEnd: number, segments: number[]) => void) | null {
    const pathTesselator = layer.state.pathTesselator as PathDashTessellation;
    const packedPositions = pathTesselator.get('positions');
    const binaryPath = (layer.props.data as any)?.attributes?.getPath;
    const binaryValue = ArrayBuffer.isView(binaryPath) ? binaryPath : binaryPath?.value;
    const hasReadableBinaryPath = ArrayBuffer.isView(binaryValue);
    // With `_pathType`, WebGL binds binary positions directly and the tesselator's allocated
    // positions array is only a zero-filled placeholder. WebGPU materializes packed neighboring
    // positions when the binary source is CPU-readable.
    const usePackedPositions =
      packedPositions && (!binaryPath || pathTesselator.normalize || pathTesselator.opts?.isWebGPU);
    if ((binaryPath && !hasReadableBinaryPath) || (!usePackedPositions && !hasReadableBinaryPath)) {
      return null;
    }

    const output = attribute.value as Float32Array;
    const metricSize = attribute.size;

    let binarySize = 3;
    let binaryStride = 3;
    let binaryOffset = 0;
    if (!usePackedPositions) {
      const bytesPerElement = (binaryValue as any).BYTES_PER_ELEMENT;
      binarySize = binaryPath?.size || (layer.props.positionFormat === 'XY' ? 2 : 3);
      binaryStride = binaryPath?.stride ? binaryPath.stride / bytesPerElement : binarySize;
      binaryOffset = binaryPath?.offset ? binaryPath.offset / bytesPerElement : 0;
    }

    const sourcePosition = new Array(3);
    const projectUniforms = project.getUniforms({
      viewport: layer.context.viewport,
      modelMatrix: layer.props.modelMatrix,
      coordinateSystem: layer.props.coordinateSystem,
      sourceCrs: layer.internalState!.sourceCrs,
      coordinateOrigin: layer.props.coordinateOrigin,
      // PathLayer normalizes/cuts wrapped paths on the CPU; its shader never wraps again.
      autoWrapLongitude: layer.wrapLongitude
    }) as ProjectUniforms;
    const {transform} = layer.usePositionTransforms();
    const readPosition = (vertexIndex: number): number[] => {
      if (usePackedPositions) {
        sourcePosition[0] = packedPositions[vertexIndex * 3];
        sourcePosition[1] = packedPositions[vertexIndex * 3 + 1];
        sourcePosition[2] = packedPositions[vertexIndex * 3 + 2];
      } else {
        const sourceIndex = binaryOffset + vertexIndex * binaryStride;
        sourcePosition[0] = binaryValue[sourceIndex];
        sourcePosition[1] = binaryValue[sourceIndex + 1];
        sourcePosition[2] = binarySize === 3 ? binaryValue[sourceIndex + 2] : 0;
        // The tesselator did not convert these positions to the CRS of the viewport.
        return transform ? (transform.call(layer, sourcePosition) as number[]) : sourcePosition;
      }
      return sourcePosition;
    };

    return (rowStart, rowEnd, validSegments) => {
      output.fill(0, rowStart * metricSize, rowEnd * metricSize);
      let phase = 0;
      let previousSegment = -2;
      let previousEnd: [number, number, number] | null = null;
      for (const segmentIndex of validSegments) {
        const outputIndex = segmentIndex * metricSize;
        output[outputIndex] = phase;

        const start =
          segmentIndex === previousSegment + 1 && previousEnd
            ? previousEnd
            : projectRenderedPathPosition(layer, readPosition(segmentIndex), projectUniforms);
        const end = projectRenderedPathPosition(
          layer,
          readPosition(segmentIndex + 1),
          projectUniforms
        );
        phase += vec3.dist(start, end);
        previousSegment = segmentIndex;
        previousEnd = end;
      }

      for (let vertexIndex = rowStart; vertexIndex < rowEnd; vertexIndex++) {
        const outputIndex = vertexIndex * metricSize;
        output[outputIndex + 1] = phase;
        if (metricSize === 3) {
          output[outputIndex + 2] = -1;
        }
      }
    };
  }

  /**
   * Calculates the distance from the start of a path to each rendered segment.
   *
   * The final entry is zero because PathLayer reserves the final vertex as invalid padding.
   * This scalar return shape is retained for compatibility; path-mode rendering uses an
   * internal attribute containing both each segment offset and the total path length.
   */
  getDashOffsets(this: Layer<PathStyleExtensionProps>, path: number[] | number[][]): number[] {
    const result = [0];
    const positionSize = this.props.positionFormat === 'XY' ? 2 : 3;
    const isNested = Array.isArray(path[0]);
    const geometrySize = isNested ? path.length : path.length / positionSize;

    let p;
    let prevP;
    for (let i = 0; i < geometrySize - 1; i++) {
      p = isNested ? path[i] : path.slice(i * positionSize, i * positionSize + positionSize);
      p = this.projectPosition(p, {autoOffset: false});

      if (i > 0) {
        result[i] = result[i - 1] + vec3.dist(prevP, p);
      }

      prevP = p;
    }
    result[geometrySize - 1] = 0;
    return result;
  }
}
