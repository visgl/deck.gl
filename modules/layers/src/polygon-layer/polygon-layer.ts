// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ArrowAccessor, ArrowAccessorFunction} from '@deck.gl/core';
import {
  Accessor,
  AccessorFunction,
  Color,
  CompositeLayer,
  CompositeLayerProps,
  createIterable,
  Layer,
  LayerDataSource,
  LayersList,
  log,
  Unit,
  Material,
  UpdateParameters,
  DefaultProps
} from '@deck.gl/core';
import SolidPolygonLayer from '../solid-polygon-layer/solid-polygon-layer';
import PathLayer from '../path-layer/path-layer';
import * as Polygon from '../solid-polygon-layer/polygon';
import {replaceInRange} from '../utils';
import type {GeographicClip} from '../utils/geographic-clip';

/** Marks converted color callbacks without nesting shallow-compared trigger values. */
function getColorUpdateTrigger(trigger: unknown, converted: boolean): unknown {
  if (!converted) return trigger;
  if (Array.isArray(trigger)) return [true, ...trigger];
  if (trigger && typeof trigger === 'object') return {...trigger, _normalizedColors: true};
  return [true, trigger];
}

/**
 * All properties supported by `PolygonLayer`.
 */
export type PolygonLayerProps<DataT = unknown> = _PolygonLayerProps<DataT> & CompositeLayerProps;

/**
 * Properties added by `PolygonLayer`.
 */
type _PolygonLayerProps<DataT = unknown> = {
  data: LayerDataSource<DataT>;
  /**
   * Whether to draw an outline around the polygon (solid fill).
   *
   * Note that both the outer polygon as well the outlines of any holes will be drawn.
   *
   * @default true
   */
  stroked?: boolean;

  /**
   * Whether to draw a filled polygon (solid fill).
   *
   * Note that only the area between the outer polygon and any holes will be filled.
   *
   * @default true
   */
  filled?: boolean;

  /**
   * Whether to extrude the polygons.
   *
   * Based on the elevations provided by the `getElevation` accessor.
   *
   * If set to `false`, all polygons will be flat, this generates less geometry and is faster
   * than simply returning 0 from getElevation.
   *
   * @default false
   */
  extruded?: boolean;

  /**
   * Elevation multiplier.
   *
   * The final elevation is calculated by `elevationScale * getElevation(d)`.
   * `elevationScale` is a handy property to scale all elevation without updating the data.
   *
   * @default 1
   */
  elevationScale?: number;

  /**
   * Whether to generate a line wireframe of the hexagon.
   *
   * The outline will have "horizontal" lines closing the top and bottom polygons and a vertical
   * line (a "strut") for each vertex on the polygon.
   *
   * @default false
   */
  wireframe?: boolean;

  /**
   * The units of the line width, one of `meters`, `common`, and `pixels`.
   *
   * @default 'meters'
   * @see Unit.
   */
  lineWidthUnits?: Unit;

  /**
   * The line width multiplier that multiplied to all outlines of `Polygon` and `MultiPolygon`
   * features if the stroked attribute is true.
   *
   * @default 1
   */
  lineWidthScale?: number;

  /**
   * The minimum line width in pixels.
   *
   * @default 0
   */
  lineWidthMinPixels?: number;

  /**
   * The maximum line width in pixels
   *
   * @default Number.MAX_SAFE_INTEGER
   */
  lineWidthMaxPixels?: number;

  /**
   * Type of joint. If `true`, draw round joints. Otherwise draw miter joints.
   *
   * @default false
   */
  lineJointRounded?: boolean;

  /**
   * The maximum extent of a joint in ratio to the stroke width.
   *
   * Only works if `lineJointRounded` is false.
   *
   * @default 4
   */
  lineMiterLimit?: number;

  /**
   * If `true`, the stroke is rendered with smoothed edges. If `false`, it is rendered with rough
   * edges. Antialiasing can cause artifacts where the stroke overlaps itself.
   *
   * @default false
   */
  lineAntialiasing?: boolean;

  lineDashJustified?: boolean;

  /** Called on each object in the data stream to retrieve its corresponding polygon. */
  getPolygon?: ArrowAccessorFunction<DataT, any>;

  /**
   * Fill collor value or accessor.
   *
   * @default [0, 0, 0, 255]
   */
  getFillColor?: ArrowAccessor<DataT, Color>;

  /**
   * Line color value or accessor.
   *
   * @default [0, 0, 0, 255]
   */
  getLineColor?: ArrowAccessor<DataT, Color>;

  /**
   * Line width value or accessor.
   *
   * @default 1
   */
  getLineWidth?: ArrowAccessor<DataT, number>;

  /**
   * Elevation valur or accessor.
   *
   * Only used if `extruded: true`.
   *
   * @default 1000
   */
  getElevation?: ArrowAccessor<DataT, number>;

  /**
   * This property has been moved to `PathStyleExtension`.
   *
   * @deprecated
   */
  getLineDashArray?: Accessor<DataT, number> | null;

  /**
   * If `false`, will skip normalizing the coordinates returned by `getPolygon`.
   *
   * **Note**: This prop is experimental
   *
   * @default true
   */
  _normalize?: boolean;

  /** Sampled projection edge error in map meters, forwarded to fill and outline layers.
   * Requires normalized source geometry. Zero disables adaptive refinement.
   * @experimental
   * @default 0
   */
  _projectionTolerance?: number;
  /** Clip CPU-preprojected WGS84 fills and outlines.
   * Use true for the view's seam and latitude band. Pass an object to override these values.
   * @experimental
   * @default null
   */
  _geographicClip?: true | GeographicClip | null;

  /**
   * Specifies the winding order of rings in the polygon data.
   *
   * **Note**: This prop is experimental
   *
   * @default 'CW'
   */
  _windingOrder?: 'CW' | 'CCW';

  /**
   * Material settings for lighting effect. Applies if `extruded: true`.
   *
   * @default true
   * @see https://deck.gl/docs/developer-guide/using-lighting
   */
  material?: Material;
};

const defaultLineColor = [0, 0, 0, 255] as const;
const defaultFillColor = [0, 0, 0, 255] as const;

const defaultProps: DefaultProps<PolygonLayerProps> = {
  stroked: true,
  filled: true,
  extruded: false,
  elevationScale: 1,
  wireframe: false,
  _normalize: true,
  _projectionTolerance: {type: 'number', value: 0, min: 0},
  _geographicClip: {type: 'object', value: null, compare: 2},
  _windingOrder: 'CW',

  lineWidthUnits: 'meters',
  lineWidthScale: 1,
  lineWidthMinPixels: 0,
  lineWidthMaxPixels: Number.MAX_SAFE_INTEGER,
  lineJointRounded: false,
  lineMiterLimit: 4,
  lineAntialiasing: false,

  getPolygon: {type: 'accessor', arrow: 'row', value: (f: any) => f.polygon},
  // Polygon fill color
  getFillColor: {type: 'accessor', arrow: 'row-color', value: defaultFillColor},
  // Point, line and polygon outline color
  getLineColor: {type: 'accessor', arrow: 'row-color', value: defaultLineColor},
  // Line and polygon outline accessors
  getLineWidth: {type: 'accessor', arrow: 'row', value: 1},
  // Polygon extrusion accessor
  getElevation: {type: 'accessor', arrow: 'row', value: 1000},

  // Optional material for 'lighting' shader module
  material: true
};

/** A composite layer that renders filled, stroked and/or extruded polygons. */
export default class PolygonLayer<DataT = any, ExtraProps extends {} = {}> extends CompositeLayer<
  Required<_PolygonLayerProps<DataT>> & ExtraProps
> {
  static layerName = 'PolygonLayer';
  static defaultProps = defaultProps;

  state!: {
    paths: number[][];
    pathsDiff:
      | {
          startRow: number;
          endRow: number;
        }[]
      | null;
  };

  initializeState(): void {
    this.state = {
      paths: [],
      pathsDiff: null
    };

    if (this.props.getLineDashArray) {
      log.removed('getLineDashArray', 'PathStyleExtension')();
    }
  }

  updateState({changeFlags}: UpdateParameters<this>) {
    const geometryChanged =
      changeFlags.dataChanged ||
      (changeFlags.updateTriggersChanged &&
        (changeFlags.updateTriggersChanged.all || changeFlags.updateTriggersChanged.getPolygon));

    if (geometryChanged && Array.isArray(changeFlags.dataChanged)) {
      const paths = this.state.paths.slice();
      const pathsDiff = changeFlags.dataChanged.map(dataRange =>
        replaceInRange({
          data: paths,
          getIndex: p => p.__source.index,
          dataRange,
          replace: this._getPaths(dataRange)
        })
      );
      this.setState({paths, pathsDiff});
    } else if (geometryChanged) {
      this.setState({
        paths: this._getPaths(),
        pathsDiff: null
      });
    }
  }

  private _getPaths(dataRange: {startRow?: number; endRow?: number} = {}): {path: number[]}[] {
    const {data, getPolygon, positionFormat, _normalize} = this.props;
    const paths: {path: number[]}[] = [];
    const positionSize = positionFormat === 'XY' ? 2 : 3;
    const {startRow, endRow} = dataRange;

    const {iterable, objectInfo} = createIterable(data, startRow, endRow);
    for (const object of iterable) {
      objectInfo.index++;
      let polygon = (getPolygon as AccessorFunction<DataT, any>)(object, objectInfo);
      if (_normalize) {
        polygon = Polygon.normalize(polygon, positionSize);
      }
      const {holeIndices} = polygon;
      const positions = polygon.positions || polygon;

      if (holeIndices) {
        // split the positions array into `holeIndices.length + 1` rings
        // holeIndices[-1] falls back to 0
        // holeIndices[holeIndices.length] falls back to positions.length
        for (let i = 0; i <= holeIndices.length; i++) {
          const path = positions.slice(holeIndices[i - 1] || 0, holeIndices[i] || positions.length);
          paths.push(this.getSubLayerRow({path}, object, objectInfo.index));
        }
      } else {
        paths.push(this.getSubLayerRow({path: positions}, object, objectInfo.index));
      }
    }
    return paths;
  }

  /* eslint-disable complexity */
  renderLayers(): Layer | null | LayersList {
    // Layer composition props
    const {
      data,
      _dataDiff,
      stroked,
      filled,
      extruded,
      wireframe,
      _normalize,
      _windingOrder,
      elevationScale,
      transitions,
      positionFormat
    } = this.props;

    // Rendering props underlying layer
    const {
      lineWidthUnits,
      lineWidthScale,
      lineWidthMinPixels,
      lineWidthMaxPixels,
      lineJointRounded,
      lineMiterLimit,
      lineAntialiasing,
      lineDashJustified
    } = this.props;

    // Accessor props for underlying layers
    const {
      getFillColor,
      getLineColor,
      getLineWidth,
      getLineDashArray,
      getElevation,
      getPolygon,
      updateTriggers,
      material
    } = this.props;

    const {paths, pathsDiff} = this.state;

    /** Number of color channels configured for the fill child. */
    const fillColorSize = this.props._subLayerProps?.fill?.colorFormat === 'RGB' ? 3 : 4;
    /** Number of color channels configured for the stroke child. */
    const strokeColorSize = this.props._subLayerProps?.stroke?.colorFormat === 'RGB' ? 3 : 4;
    /** Fill accessor encoded for the fill child's attribute. */
    const fillColor = this.getSubLayerColorAccessor(
      getFillColor as Accessor<DataT, Color>,
      defaultFillColor,
      fillColorSize
    );
    /** Wireframe accessor encoded for the fill child's attribute. */
    const wireframeColor = this.getSubLayerColorAccessor(
      getLineColor as Accessor<DataT, Color>,
      defaultLineColor,
      fillColorSize
    );
    /** Stroke accessor encoded for the path child's attribute. */
    const strokeColor = this.getSubLayerColorAccessor(
      getLineColor as Accessor<DataT, Color>,
      defaultLineColor,
      strokeColorSize
    );
    /** Child fill-color dependencies. */
    const fillColorTrigger = getColorUpdateTrigger(
      updateTriggers?.getFillColor,
      fillColor !== getFillColor
    );
    /** Child wireframe-color dependencies. */
    const wireframeColorTrigger = getColorUpdateTrigger(
      updateTriggers?.getLineColor,
      wireframeColor !== getLineColor
    );
    /** Child stroke-color dependencies. */
    const strokeColorTrigger = getColorUpdateTrigger(
      updateTriggers?.getLineColor,
      strokeColor !== getLineColor
    );

    const FillLayer = this.getSubLayerClass('fill', SolidPolygonLayer);
    const StrokeLayer = this.getSubLayerClass('stroke', PathLayer);

    // Filled Polygon Layer
    const polygonLayer =
      this.shouldRenderSubLayer('fill', paths) &&
      new FillLayer(
        {
          _dataDiff,
          dataComparator: this.props.dataComparator,
          extruded,
          elevationScale,

          filled,
          wireframe,
          _normalize,
          _projectionTolerance: this.props._projectionTolerance,
          _geographicClip: this.props._geographicClip,
          _windingOrder,

          getElevation,
          getFillColor: fillColor,
          getLineColor: extruded && wireframe ? wireframeColor : defaultLineColor,

          material,
          transitions
        },
        this.getSubLayerProps({
          id: 'fill',
          updateTriggers: updateTriggers && {
            getPolygon: updateTriggers.getPolygon,
            getElevation: updateTriggers.getElevation,
            getFillColor: fillColorTrigger,
            // using a legacy API to invalid lineColor attributes
            // if (extruded && wireframe) has changed
            lineColors: extruded && wireframe,
            getLineColor: wireframeColorTrigger
          }
        }),
        {
          data,
          positionFormat,
          getPolygon
        }
      );

    // Polygon line layer
    const polygonLineLayer =
      !extruded &&
      stroked &&
      this.shouldRenderSubLayer('stroke', paths) &&
      new StrokeLayer(
        {
          _dataDiff: pathsDiff && (() => pathsDiff),
          widthUnits: lineWidthUnits,
          widthScale: lineWidthScale,
          widthMinPixels: lineWidthMinPixels,
          widthMaxPixels: lineWidthMaxPixels,
          jointRounded: lineJointRounded,
          miterLimit: lineMiterLimit,
          antialiasing: lineAntialiasing,
          dashJustified: lineDashJustified,

          // Already normalized
          _pathType: this.props._projectionTolerance ? null : 'loop',
          _projectionTolerance: this.props._projectionTolerance,
          _geographicClip: this.props._geographicClip,
          _projectionNoCut: Boolean(this.props._projectionTolerance),

          transitions: transitions && {
            getWidth: transitions.getLineWidth,
            getColor: transitions.getLineColor,
            getPath: transitions.getPolygon
          },

          getColor: this.getSubLayerAccessor(strokeColor),
          getWidth: this.getSubLayerAccessor(getLineWidth),
          getDashArray: this.getSubLayerAccessor(getLineDashArray)
        },
        this.getSubLayerProps({
          id: 'stroke',
          updateTriggers: updateTriggers && {
            getWidth: updateTriggers.getLineWidth,
            getColor: strokeColorTrigger,
            getDashArray: updateTriggers.getLineDashArray
          }
        }),
        {
          data: paths,
          positionFormat,
          getPath: x => x.path
        }
      );

    return [
      // If not extruded: flat fill layer is drawn below outlines
      !extruded && polygonLayer,
      polygonLineLayer,
      // If extruded: draw fill layer last for correct blending behavior
      extruded && polygonLayer
    ];
  }
  /* eslint-enable complexity */
}
