// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {ArrowAccessor, ArrowAccessorFunction} from '@deck.gl/core';
import {
  Layer,
  _GPUVectorModel as GPUVectorModel,
  color,
  project32,
  picking,
  gouraudMaterial,
  _deepEqual as deepEqual
} from '@deck.gl/core';
import {type Model, Geometry} from '@luma.gl/engine';

// Polygon geometry generation is managed by the polygon tesselator
import PolygonTesselator from './polygon-tesselator';

import {solidPolygonUniforms, SolidPolygonProps} from './solid-polygon-layer-uniforms';
import vsTop from './solid-polygon-layer-vertex-top.glsl';
import vsSide from './solid-polygon-layer-vertex-side.glsl';
import fs from './solid-polygon-layer-fragment.glsl';
import {getSolidPolygonShaderWGSL} from './solid-polygon-layer.wgsl';
import {getMetersPerUnit} from '../utils';

import type {
  LayerProps,
  LayerDataSource,
  Color,
  Material,
  Accessor,
  AccessorFunction,
  UpdateParameters,
  GetPickingInfoParams,
  PickingInfo,
  DefaultProps
} from '@deck.gl/core';
import type {PolygonGeometry} from './polygon';
import type {GeographicClip} from '../utils/geographic-clip';
import {assertGeographicClipInput, resolveGeographicClip} from '../utils/geographic-clip';

type _SolidPolygonLayerProps<DataT> = {
  data: LayerDataSource<DataT>;
  /** Sampled edge error in map meters for a projected or geocentric preprojecting viewport.
   * Zero disables refinement.
   * Requires normalized geometry, finite samples and pre-split projection seams.
   * Throws when math.gl refinement limits are exhausted.
   * @experimental
   * @default 0
   */
  _projectionTolerance?: number;
  /** Clip CPU-preprojected WGS84 polygons. Use true for the view's seam and latitude band.
   * Pass an object to override these values.
   * @experimental
   * @default null
   */
  _geographicClip?: true | GeographicClip | null;
  /** Whether to fill the polygons
   * @default true
   */
  filled?: boolean;
  /** Whether to extrude the polygons
   * @default false
   */
  extruded?: boolean;
  /** Whether to generate a line wireframe of the polygon.
   * @default false
   */
  wireframe?: boolean;
  /**
   * (Experimental) If `false`, will skip normalizing the coordinates returned by `getPolygon`.
   * @default true
   */
  _normalize?: boolean;
  /**
   * (Experimental) This prop is only effective with `_normalize: false`.
   * It specifies the winding order of rings in the polygon data, one of 'CW' (clockwise) and 'CCW' (counter-clockwise)
   */
  _windingOrder?: 'CW' | 'CCW';

  /**
   * (Experimental) This prop is only effective with `XYZ` data.
   * When true, polygon tesselation will be performed on the plane with the largest area, instead of the xy plane.
   * @default false
   */
  _full3d?: boolean;

  /** Elevation multiplier.
   * @default 1
   */
  elevationScale?: number;

  /** Polygon geometry accessor. */
  getPolygon?: ArrowAccessorFunction<DataT, PolygonGeometry>;
  /** Extrusion height accessor.
   * @default 1000
   */
  getElevation?: ArrowAccessor<DataT, number>;
  /** Fill color accessor.
   * @default [0, 0, 0, 255]
   */
  getFillColor?: ArrowAccessor<DataT, Color>;
  /** Stroke color accessor.
   * @default [0, 0, 0, 255]
   */
  getLineColor?: ArrowAccessor<DataT, Color>;

  /**
   * Material settings for lighting effect. Applies if `extruded: true`
   *
   * @default true
   * @see https://deck.gl/docs/developer-guide/using-lighting
   */
  material?: Material;
};

/** Render filled and/or extruded polygons. */
export type SolidPolygonLayerProps<DataT = unknown> = _SolidPolygonLayerProps<DataT> & LayerProps;

const DEFAULT_COLOR = [0, 0, 0, 255] as const;

const defaultProps: DefaultProps<SolidPolygonLayerProps> = {
  filled: true,
  extruded: false,
  wireframe: false,
  _normalize: true,
  _windingOrder: 'CW',
  _full3d: false,
  _projectionTolerance: {type: 'number', value: 0, min: 0},
  _geographicClip: {type: 'object', value: null, compare: 2},

  elevationScale: {type: 'number', min: 0, value: 1},

  getPolygon: {type: 'accessor', arrow: 'row', value: (f: any) => f.polygon},
  getElevation: {type: 'accessor', arrow: 'row', value: 1000},
  getFillColor: {type: 'accessor', arrow: 'row-color', value: DEFAULT_COLOR},
  getLineColor: {type: 'accessor', arrow: 'row-color', value: DEFAULT_COLOR},

  material: true
};

const ATTRIBUTE_TRANSITION = {
  enter: (value, chunk) => {
    return chunk.length ? chunk.subarray(chunk.length - value.length) : value;
  }
};

export default class SolidPolygonLayer<DataT = any, ExtraPropsT extends {} = {}> extends Layer<
  ExtraPropsT & Required<_SolidPolygonLayerProps<DataT>>
> {
  static defaultProps = defaultProps;
  static layerName = 'SolidPolygonLayer';

  state!: {
    subdivisionStep?: number;
    topModel?: Model;
    sideModel?: Model;
    wireframeModel?: Model;
    models?: Model[];
    numInstances: number;
    polygonTesselator: PolygonTesselator;
  } & Layer['state'];

  getShaders(type) {
    const ringWindingOrderCW = !this.props._normalize && this.props._windingOrder === 'CCW' ? 0 : 1;

    return super.getShaders({
      vs: type === 'top' ? vsTop : vsSide,
      fs,
      source: getSolidPolygonShaderWGSL(type, Boolean(ringWindingOrderCW)),
      defines: {
        RING_WINDING_ORDER_CW: ringWindingOrderCW
      },
      modules: [project32, color, gouraudMaterial, picking, solidPolygonUniforms]
    });
  }

  get wrapLongitude(): boolean {
    return false;
  }

  getBounds(): [number[], number[]] | null {
    return this.getAttributeManager()?.getBounds(['vertexPositions']);
  }

  initializeState() {
    this.setState({
      numInstances: 0,
      polygonTesselator: new PolygonTesselator({
        fp64: this.use64bitPositions(),
        IndexType: Uint32Array
      })
    });

    const attributeManager = this.getAttributeManager()!;
    const noAlloc = true;
    const isWebGPU = this.context.device.type === 'webgpu';

    /* eslint-disable max-len */
    attributeManager.add({
      indices: {
        size: 1,
        isIndexed: true,
        // eslint-disable-next-line @typescript-eslint/unbound-method
        update: this.calculateIndices,
        noAlloc
      },
      vertexPositions: {
        ...this.usePositionTransforms(),
        size: 3,
        type: 'float64',
        stepMode: 'dynamic',
        fp64: this.use64bitPositions(),
        transition: ATTRIBUTE_TRANSITION,
        accessor: 'getPolygon',
        // eslint-disable-next-line @typescript-eslint/unbound-method
        update: this.calculatePositions,
        noAlloc,
        shaderAttributes: {
          // luma.gl binds the same buffer at a shifted offset on WebGPU.
          nextVertexPositions: {
            vertexOffset: 1
          }
        }
      },
      [isWebGPU ? 'vertexValid' : 'instanceVertexValid']: {
        size: 1,
        type: isWebGPU ? 'float32' : 'uint16',
        stepMode: 'instance',
        // eslint-disable-next-line @typescript-eslint/unbound-method
        update: this.calculateVertexValid,
        noAlloc
      },
      elevations: {
        transform: null,
        size: 1,
        stepMode: 'dynamic',
        transition: ATTRIBUTE_TRANSITION,
        accessor: 'getElevation',
        bufferGroup: 'solid-polygon-instance-data'
      },
      fillColors: {
        transform: null,
        size: this.props.colorFormat.length,
        type: 'unorm8',
        stepMode: 'dynamic',
        transition: ATTRIBUTE_TRANSITION,
        accessor: 'getFillColor',
        semanticType: 'color',
        defaultValue: DEFAULT_COLOR,
        bufferGroup: 'solid-polygon-instance-data'
      },
      lineColors: {
        transform: null,
        size: this.props.colorFormat.length,
        type: 'unorm8',
        stepMode: 'dynamic',
        transition: ATTRIBUTE_TRANSITION,
        accessor: 'getLineColor',
        semanticType: 'color',
        defaultValue: DEFAULT_COLOR,
        bufferGroup: 'solid-polygon-instance-data'
      },
      /** Source polygon row, including __source.index for composite data. */
      rowIndexes: {
        size: 1,
        type: 'uint32',
        stepMode: 'dynamic',
        accessor: (object, {index}) => (object && object.__source ? object.__source.index : index),
        bufferGroup: 'solid-polygon-instance-data'
      }
    });
    /* eslint-enable max-len */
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
    const {extruded, filled, wireframe, elevationScale} = this.props;
    const {topModel, sideModel, wireframeModel, polygonTesselator} = this.state;
    // A fully clipped polygon would give the side and wireframe models a negative instance count.
    if (polygonTesselator.opts.geographicClip && polygonTesselator.instanceCount === 0) return;

    const renderUniforms: SolidPolygonProps = {
      extruded: Boolean(extruded),
      elevationScale,
      isWireframe: false
    };

    // Note - the order is important
    if (wireframeModel && wireframe) {
      wireframeModel.setInstanceCount(polygonTesselator.instanceCount - 1);
      wireframeModel.shaderInputs.setProps({solidPolygon: {...renderUniforms, isWireframe: true}});
      wireframeModel.draw(this.context.renderPass, this.getModelDrawOptions(wireframeModel, opts));
    }

    if (sideModel && filled) {
      sideModel.setInstanceCount(polygonTesselator.instanceCount - 1);
      sideModel.shaderInputs.setProps({solidPolygon: renderUniforms});
      sideModel.draw(this.context.renderPass, this.getModelDrawOptions(sideModel, opts));
    }

    if (topModel && filled) {
      topModel.setVertexCount(polygonTesselator.vertexCount);
      topModel.shaderInputs.setProps({solidPolygon: renderUniforms});
      topModel.draw(this.context.renderPass, this.getModelDrawOptions(topModel, opts));
    }
  }

  updateState(updateParams: UpdateParameters<this>) {
    super.updateState(updateParams);

    this.updateGeometry(updateParams);

    const {props, oldProps, changeFlags} = updateParams;
    const attributeManager = this.getAttributeManager();
    // An inactive transform still forces CPU conversion of binary attributes.
    // Attach refinement validators only while refinement is enabled.
    // Transition attributes have separate settings; update the source descriptors.
    const attributes = attributeManager!.attributes;
    attributes.elevations.settings.transform = props._projectionTolerance
      ? transformRefinedElevation
      : null;
    attributes.fillColors.settings.transform = props._projectionTolerance
      ? transformRefinedColor
      : null;
    attributes.lineColors.settings.transform = props._projectionTolerance
      ? transformRefinedColor
      : null;

    const regenerateModels =
      changeFlags.extensionsChanged ||
      props.filled !== oldProps.filled ||
      props.extruded !== oldProps.extruded;

    if (regenerateModels) {
      this.state.models?.forEach(model => model.destroy());

      this.setState(this._getModels());
      attributeManager!.invalidateAll();
    }
  }

  protected updateGeometry({props, oldProps, changeFlags}: UpdateParameters<this>) {
    const {viewport} = this.context;
    const {polygonTesselator} = this.state;
    const subdivisionStep = this.getSubdivisionStep();
    const geocentric = Boolean(
      this.state.packedCrs && viewport.crs?.coordinateFrame === 'geocentric'
    );
    const projectionChanged =
      changeFlags.projectionChanged ||
      this.state.subdivisionStep !== subdivisionStep ||
      (viewport.isGeospatial &&
        (!deepEqual(props.modelMatrix, oldProps.modelMatrix, 1) ||
          !deepEqual(props.coordinateOrigin, oldProps.coordinateOrigin, 1)));
    const refinementChanged =
      props._projectionTolerance !== oldProps._projectionTolerance ||
      (props._projectionTolerance > 0 && props._normalize !== oldProps._normalize);
    const geographicSource = this.state.sourceCrs?.signature === 'WGS84';
    const geographicClip =
      this.state.preproject && geographicSource
        ? resolveGeographicClip(props._geographicClip, viewport)
        : undefined;
    const geographicClipChanged =
      !deepEqual(geographicClip, polygonTesselator.opts.geographicClip, 2) ||
      (geographicClip &&
        (props._normalize !== oldProps._normalize ||
          props._windingOrder !== oldProps._windingOrder ||
          props.positionFormat !== oldProps.positionFormat));
    const geometryConfigurationChanged =
      refinementChanged || geographicClipChanged || projectionChanged;
    const geometryChanged =
      geometryConfigurationChanged ||
      changeFlags.dataChanged ||
      (changeFlags.updateTriggersChanged &&
        (changeFlags.updateTriggersChanged.all || changeFlags.updateTriggersChanged.getPolygon));

    // When the geometry config  or the data is changed,
    // tessellator needs to be invoked
    if (geometryChanged) {
      const buffers = (props.data as any).attributes || {};
      const projectionToleranceScale = getMetersPerUnit(this.state.packedCrs);
      if (
        props._projectionTolerance &&
        (!projectionToleranceScale ||
          !this.usePositionTransforms().transform ||
          !props._normalize ||
          (buffers.getPolygon &&
            !ArrayBuffer.isView(buffers.getPolygon.value ?? buffers.getPolygon)) ||
          Object.keys(buffers).some(key => key !== 'getPolygon'))
      ) {
        throw new Error(
          'Projection refinement requires linear target units, normalized polygons and per-object attributes'
        );
      }
      if (geographicClip) {
        assertGeographicClipInput({
          buffers,
          positionsKey: 'getPolygon',
          modelMatrix: props.modelMatrix,
          coordinateOrigin: props.coordinateOrigin
        });
      }
      polygonTesselator.updateGeometry({
        data: props.data,
        normalize: props._normalize,
        geometryBuffer: buffers.getPolygon,
        buffers,
        getGeometry: props.getPolygon as AccessorFunction<DataT, PolygonGeometry>,
        transform: this.usePositionTransforms().transform?.bind(this),
        // Triangulate where the shader draws the polygon, including layer transforms.
        // CPU-preprojected positions already contain those transforms.
        preproject: this.state.packedCrs
          ? position =>
              this.state.preproject
                ? viewport.projectPosition(position, {sourceCrs: this.state.packedCrs!})
                : this.projectPosition(position, {viewport, autoOffset: false})
          : undefined,
        positionFormat: props.positionFormat,
        // Longitude cutting assumes geographic input and cannot run on preprojected coordinates.
        wrapLongitude: props.wrapLongitude && !this.state.preproject && geographicSource,
        geographicClip,
        windingOrder: props._windingOrder,
        resolution: subdivisionStep,
        projectionTolerance: props._projectionTolerance,
        projectionToleranceScale: projectionToleranceScale ?? undefined,
        fp64: this.use64bitPositions(),
        dataChanged: geometryConfigurationChanged ? undefined : changeFlags.dataChanged,
        // A geocentric target needs a polygon plane selected from XYZ, even for flat source data.
        full3d: props._full3d || geocentric,
        geocentric
      });

      this.setState({
        subdivisionStep,
        numInstances: polygonTesselator.instanceCount,
        startIndices: polygonTesselator.vertexStarts
      });

      if (!changeFlags.dataChanged || geometryConfigurationChanged) {
        // Projection changes affect all triangles, even alongside a partial data update.
        // Base `layer.updateState` only invalidates all attributes on data change
        // Cover the rest of the scenarios here
        this.getAttributeManager()!.invalidateAll();
      }
    }
  }

  protected _getModels() {
    const {id, filled, extruded} = this.props;

    let topModel;
    let sideModel;
    let wireframeModel;

    if (filled) {
      const shaders = this.getShaders('top');
      shaders.defines = {...shaders.defines, NON_INSTANCED_MODEL: 1};
      let bufferLayout = this.getAttributeManager()!.getBufferLayouts({isInstanced: false});
      if (this.context.device.type === 'webgpu') {
        // Indices are bound separately, and the top model does not bind side-only attributes.
        bufferLayout = bufferLayout.filter(
          layout =>
            layout.name !== 'indices' &&
            layout.name !== 'vertexValid' &&
            layout.name !== 'instanceVertexValid' &&
            layout.name !== 'nextVertexPositions'
        );
      }

      topModel = new GPUVectorModel(this.context.device, {
        ...shaders,
        id: `${id}-top`,
        topology: 'triangle-list',
        bufferLayout,
        isIndexed: true,
        // The attribute manager can supply layouts for the instanced side models.
        isInstanced: false,
        userData: {
          excludeAttributes: {
            vertexValid: true,
            instanceVertexValid: true,
            nextVertexPositions: true
          }
        }
      });
    }
    if (extruded) {
      let bufferLayout = this.getAttributeManager()!.getBufferLayouts({isInstanced: true});
      if (this.context.device.type === 'webgpu') {
        // Indices are owned by the top model; WebGPU vertex layouts cannot include index buffers.
        bufferLayout = bufferLayout.filter(layout => layout.name !== 'indices');
      }

      sideModel = new GPUVectorModel(this.context.device, {
        ...this.getShaders('side'),
        id: `${id}-side`,
        bufferLayout,
        geometry: new Geometry({
          topology: 'triangle-strip',
          attributes: {
            // top right - top left - bottom right - bottom left
            positions: {
              size: 2,
              value: new Float32Array([1, 0, 0, 0, 1, 1, 0, 1])
            }
          }
        }),
        isInstanced: true,
        userData: {
          excludeAttributes: {indices: true}
        }
      });

      wireframeModel = new GPUVectorModel(this.context.device, {
        ...this.getShaders('side'),
        id: `${id}-wireframe`,
        bufferLayout,
        geometry: new Geometry({
          topology: 'line-strip',
          attributes: {
            // top right - top left - bottom left - bottom right
            positions: {
              size: 2,
              value: new Float32Array([1, 0, 0, 0, 0, 1, 1, 1])
            }
          }
        }),
        isInstanced: true,
        userData: {
          excludeAttributes: {indices: true}
        }
      });
    }

    return {
      models: [sideModel, wireframeModel, topModel].filter(Boolean),
      topModel,
      sideModel,
      wireframeModel
    };
  }

  protected calculateIndices(attribute) {
    const {polygonTesselator} = this.state;
    attribute.startIndices = polygonTesselator.indexStarts;
    attribute.value = polygonTesselator.get('indices');
  }

  protected calculatePositions(attribute) {
    const {polygonTesselator} = this.state;
    attribute.startIndices = polygonTesselator.vertexStarts;
    attribute.value = polygonTesselator.get('positions');
  }

  protected calculateVertexValid(attribute) {
    const binaryVertexValid = (this.props.data as any).attributes?.instanceVertexValid?.value;
    const vertexValid =
      this.context.device.type === 'webgpu' && binaryVertexValid
        ? binaryVertexValid
        : this.state.polygonTesselator.get('vertexValid');
    attribute.value =
      this.context.device.type === 'webgpu' && vertexValid
        ? Float32Array.from(vertexValid)
        : vertexValid;
  }
}

function transformRefinedElevation(this: SolidPolygonLayer, value) {
  if (this.props._projectionTolerance && typeof value !== 'number') {
    throw new Error('Projection refinement requires per-object elevations');
  }
  return value;
}

function transformRefinedColor(this: SolidPolygonLayer, value) {
  if (this.props._projectionTolerance && (typeof value?.[0] === 'object' || value?.length > 4)) {
    throw new Error('Projection refinement requires per-object colors');
  }
  // RGB attributes must not treat a single RGBA color as packed vertex data.
  return this.props._projectionTolerance && this.props.colorFormat === 'RGB' && value?.length === 4
    ? value.slice(0, 3)
    : value;
}
