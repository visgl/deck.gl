// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {_velocity as velocity, _MotionVectors as MotionVectors} from '@deck.gl/core';
import type {FixedSizeList, Float, Int} from 'apache-arrow';

import {
  Layer,
  OrbitViewport,
  OrthographicViewport,
  project32,
  color,
  picking,
  log,
  _LayerColumns as LayerColumns,
  _deepEqual as deepEqual
} from '@deck.gl/core';
import {type Device, type RenderPipelineParameters} from '@luma.gl/core';
import {pbrMaterial} from '@luma.gl/shaders';
import {normalTransform} from '@luma.gl/shaders/modules';
import type {Model} from '@luma.gl/engine/api';
import {ScenegraphNode, GroupNode, ModelNode, orderDrawsByBlend} from '@luma.gl/engine/scenegraph';
import {getPBREnvironmentUniforms, type PBRLightingEnvironment} from '@luma.gl/engine/lighting';
import {
  GLTFAnimator,
  type GLTFScenegraphs,
  PBREnvironment,
  createScenegraphsFromGLTF,
  postProcessGLTF
} from '@luma.gl/engine/gltf';
import {GLTFLoader} from '@loaders.gl/scene/gltf';
import {waitForGLTFAssets} from './gltf-utils';

import {
  MESH_COLUMN_DEFINITIONS as COLUMN_DEFINITIONS,
  prepareMeshColumnTransforms,
  TRANSFORM_ACCESSORS
} from '../utils/mesh-columns';
import type {GPUVector} from '@luma.gl/graph/api';
import {MATRIX_ATTRIBUTES, shouldComposeModelMatrix} from '../utils/matrix';

import {scenegraphUniforms, ScenegraphProps} from './scenegraph-layer-uniforms';
import vs from './scenegraph-layer-vertex.glsl';
import fs from './scenegraph-layer-fragment.glsl';
import {withMotionVectors, withMotionVectorLayout} from '../utils/motion-vectors';
import source from './scenegraph-layer.wgsl';

import {
  UpdateParameters,
  LayerContext,
  LayerProps,
  LayerDataSource,
  Position,
  Color,
  ArrowAccessor,
  DefaultProps
} from '@deck.gl/core';

type GLTFInstantiatorOptions = Parameters<typeof createScenegraphsFromGLTF>[2];

const DEFAULT_COLOR = [255, 255, 255, 255] as const;

export type ScenegraphLayerProps<DataT = unknown> = _ScenegraphLayerProps<DataT> & LayerProps;

type _ScenegraphLayerProps<DataT> = {
  /** Experimental WebGPU translation motion vectors. Default false. */
  _motionVectors?: boolean;
  data: LayerDataSource<DataT>;
  // TODO - define in luma.gl
  /**
   * A url for a glTF model or scenegraph loaded via a [scenegraph loader](https://loaders.gl/docs/specifications/category-scenegraph)
   */
  scenegraph: any;
  /**
   * Create a luma.gl GroupNode from the resolved scenegraph prop
   */
  getScene?: (
    scenegraph: any,
    context: {device?: Device; layer: ScenegraphLayer<DataT>}
  ) => GroupNode;
  /**
   * Create a luma.gl GLTFAnimator from the resolved scenegraph prop
   */
  getAnimator?: (
    scenegraph: any,
    context: {device?: Device; layer: ScenegraphLayer<DataT>}
  ) => GLTFAnimator;
  /**
   * (Experimental) animation configurations. Requires `_animate` on deck object.
   */
  _animations?: {
    [name: number | string | '*']: {
      /** If the animation is playing */
      playing?: boolean;
      /** Start time of the animation, default `0` */
      startTime?: number;
      /** Speed multiplier of the animation, default `1` */
      speed?: number;
    };
  } | null;
  /**
   * (Experimental) lighting mode
   * @default 'flat'
   */
  _lighting?: 'flat' | 'pbr';
  /**
   * (Experimental) lighting environment. Requires `_lighting` to be `'pbr'`.
   */
  _imageBasedLightingEnvironment?:
    | PBREnvironment
    | PBRLightingEnvironment
    | ((context: {
        device?: Device;
        /** @deprecated Use `device.handle`. */
        gl?: WebGL2RenderingContext;
        layer: ScenegraphLayer<DataT>;
      }) => PBREnvironment | PBRLightingEnvironment);

  /** @experimental GPU-resident column. */
  positions?: GPUVector | null;
  /** @experimental GPU-resident column. */
  colors?: GPUVector | null;
  /** Anchor position constant, callback, or Arrow XY/XYZ column. */
  getPosition?: ArrowAccessor<DataT, Position, FixedSizeList<Int | Float>>;
  /** Color value or accessor.
   * Accepts a constant, row callback, or numeric Arrow column.
   * @default [255, 255, 255, 255]
   */
  getColor?: ArrowAccessor<DataT, Color, FixedSizeList<Int | Float>>;
  /**
   * Orientation in [pitch, yaw, roll] in degrees.
   * @see https://en.wikipedia.org/wiki/Euler_angles
   * @default [0, 0, 0]
   */
  getOrientation?: ArrowAccessor<DataT, Readonly<[number, number, number]>>;
  /**
   * Scaling factor of the model along each axis.
   * @default [1, 1, 1]
   */
  getScale?: ArrowAccessor<DataT, Readonly<[number, number, number]>>;
  /**
   * Translation from the anchor point, [x, y, z] in meters.
   * @default [0, 0, 0]
   */
  getTranslation?: ArrowAccessor<DataT, Readonly<[number, number, number]>>;
  /**
   * TransformMatrix. If specified, `getOrientation`, `getScale` and `getTranslation` are ignored.
   */
  getTransformMatrix?: ArrowAccessor<DataT, number[]>;
  /**
   * Called after the layer has rendered for the first time.
   * Used by Tile3DLayer to signal that a tile's sublayer is visible,
   * allowing parent tiles to be safely deselected during transitions.
   */
  onFirstDraw?: () => void;
  /**
   * Multiplier to scale each geometry by.
   * @default 1
   */
  sizeScale?: number;
  /**
   * The minimum size in pixels for one unit of the scene.
   * @default 0
   */
  sizeMinPixels?: number;
  /**
   * The maximum size in pixels for one unit of the scene.
   * @default Number.MAX_SAFE_INTEGER
   */
  sizeMaxPixels?: number;
};

const defaultProps: DefaultProps<ScenegraphLayerProps> = {
  _motionVectors: false,
  scenegraph: {type: 'object', value: null, async: true},
  getScene: gltf => {
    if (gltf && gltf.scenes) {
      // gltf post processor replaces `gltf.scene` number with the scene `object`
      return typeof gltf.scene === 'object' ? gltf.scene : gltf.scenes[gltf.scene || 0];
    }
    return gltf;
  },
  getAnimator: scenegraph => scenegraph && scenegraph.animator,
  _animations: null,

  onFirstDraw: {type: 'function', value: () => {}},
  sizeScale: {type: 'number', value: 1, min: 0},
  sizeMinPixels: {type: 'number', min: 0, value: 0},
  sizeMaxPixels: {type: 'number', min: 0, value: Number.MAX_SAFE_INTEGER},

  positions: {type: 'object', value: null, optional: true},
  colors: {type: 'object', value: null, optional: true},
  getPosition: {
    type: 'accessor',
    arrow: true,
    constantTypes: ['array'],
    value: (x: any) => x.position
  },
  getColor: {type: 'accessor', arrow: true, value: DEFAULT_COLOR},

  // flat or pbr
  _lighting: 'flat',
  // _lighting must be pbr for this to work
  _imageBasedLightingEnvironment: undefined,

  // yaw, pitch and roll are in degrees
  // https://en.wikipedia.org/wiki/Euler_angles
  // [pitch, yaw, roll]
  getOrientation: {type: 'accessor', arrow: 'row', value: [0, 0, 0]},
  getScale: {type: 'accessor', arrow: 'row', value: [1, 1, 1]},
  getTranslation: {type: 'accessor', arrow: 'row', value: [0, 0, 0]},
  // 4x4 matrix
  getTransformMatrix: {type: 'accessor', arrow: 'row', value: []},

  loaders: [GLTFLoader]
};

/** Render a number of instances of a complete glTF scenegraph. */
export default class ScenegraphLayer<DataT = any, ExtraPropsT extends {} = {}> extends Layer<
  ExtraPropsT & Required<_ScenegraphLayerProps<DataT>>
> {
  static defaultProps = defaultProps;
  static layerName = 'ScenegraphLayer';

  state!: {
    motionVectors?: MotionVectors | null;
    columns?: LayerColumns;
    scenegraph: GroupNode | null;
    animator: GLTFAnimator | null;
    /** Owns resources shared by the scenes loaded from glTF. */
    gltfAsset?: GLTFScenegraphs | null;
    models: Model[];
    /** Base blend state retained before deck.gl applies pass parameters. */
    blendedModels?: Set<Model>;
    /** Scene-level controls for the active linear-light environment. */
    environmentUniforms?: ReturnType<typeof getPBREnvironmentUniforms>;
    firstDrawSignaled: boolean;
  } & Layer['state'];

  private get motionVectorsEnabled(): boolean {
    return Boolean(
      this.props._motionVectors &&
        this.context.device.type === 'webgpu' &&
        !this.state?.columns &&
        !this.props.positions &&
        !this.props.colors &&
        !(this.props.scenegraph instanceof GroupNode)
    );
  }

  getShaders() {
    const defines: {LIGHTING_PBR?: 1; PBR_USE_EXPLICIT_SURFACE?: boolean} = {};
    let pbr;
    const isWebGPU = this.context.device?.type === 'webgpu';

    if (this.props._lighting === 'pbr' || isWebGPU) {
      pbr = pbrMaterial;
      defines.PBR_USE_EXPLICIT_SURFACE = true;
      if (this.props._lighting === 'pbr') defines.LIGHTING_PBR = 1;
    } else {
      // The flat GLSL shader declares pbr_baseColorSampler itself. Register a
      // name-only module so the glTF material binding is still routed to that
      // sampler without injecting the full PBR lighting module.
      pbr = {name: 'pbrMaterial'};
    }

    const modules = [
      project32,
      color,
      picking,
      scenegraphUniforms,
      normalTransform,
      pbr,
      ...(this.motionVectorsEnabled ? [velocity] : [])
    ];
    return super.getShaders({
      defines,
      vs,
      fs,
      source: this.motionVectorsEnabled ? withMotionVectors(source, true) : source,
      modules
    });
  }

  initializeState() {
    const attributeManager = this.getAttributeManager();
    const supportsTransitions = this.context.device.type !== 'webgpu';
    // attributeManager is always defined for primitive layers
    attributeManager!.addInstanced({
      instancePositions: {
        size: 3,
        type: 'float64',
        fp64: this.use64bitPositions(),
        ...this.usePositionTransforms(),
        accessor: 'getPosition',
        transition: supportsTransitions
      },
      instanceColors: {
        type: 'unorm8',
        size: this.props.colorFormat.length,
        accessor: 'getColor',
        semanticType: 'color',
        defaultValue: DEFAULT_COLOR,
        transition: supportsTransitions
      },
      instanceModelMatrix: MATRIX_ATTRIBUTES
    });
  }

  updateState(params: UpdateParameters<this>) {
    if (!params.props._motionVectors || params.props.positions || params.props.colors) {
      this.state.motionVectors?.destroy();
      this.state.motionVectors = null;
    }
    super.updateState(params);
    const {props, oldProps} = params;

    this.updateColumns(params);

    if (
      props.scenegraph !== oldProps.scenegraph ||
      (props._motionVectors !== oldProps._motionVectors && !(props.scenegraph instanceof GroupNode))
    ) {
      this._updateScenegraph();
    } else {
      if (props._animations !== oldProps._animations) {
        this._applyAnimationsProp(this.state.animator, props._animations);
      }
      const environment = props._imageBasedLightingEnvironment;
      if (
        this.state.environmentUniforms &&
        environment !== oldProps._imageBasedLightingEnvironment &&
        environment &&
        typeof environment !== 'function' &&
        'specularTexture' in environment
      ) {
        const {environmentIntensity, environmentRotation} = getPBREnvironmentUniforms(environment);
        this.setState({
          environmentUniforms: {
            ...this.state.environmentUniforms,
            environmentIntensity,
            environmentRotation
          }
        });
      }
    }
  }

  finalizeState(context: LayerContext) {
    this.state.motionVectors?.destroy();
    this.state.columns?.destroy();
    super.finalizeState(context);
    this._destroyScenegraphAssets();
  }

  get isLoaded(): boolean {
    return Boolean(this.state?.scenegraph && !this.state.columns?.loading && super.isLoaded);
  }

  /** Uses the prepared column length when callers omit an explicit instance count. */
  override getNumInstances(): number {
    return this.state?.columns && !Number.isFinite(this.props.numInstances)
      ? this.state.columns.length
      : super.getNumInstances();
  }

  /** Uses converted positions for bounds while columns are active. */
  override getBounds() {
    return this.state?.columns ? this.state.columns.getBounds() : super.getBounds();
  }

  /** Converts instance columns independently of glTF assets and animation. */
  private updateColumns(params: UpdateParameters<this>): void {
    if (!Object.keys(this.resolveColumns(COLUMN_DEFINITIONS)).length) {
      if (!this.state.columns) return;
      this.state.columns.destroy();
      this.state.columns = undefined;
      this.internalState!.attributeManager = this._getAttributeManager();
      this.initializeState();
      return;
    }
    if (this.props.extensions.length || Object.keys(this.props.transitions || {}).length) {
      throw new Error('Scenegraph columns do not support extensions or transitions');
    }
    if (!this.state.columns) {
      this.internalState!.attributeManager?.finalize();
      this.internalState!.attributeManager = null;
      this.state.columns = new LayerColumns(
        this.context.device,
        {
          ...COLUMN_DEFINITIONS,
          colors: {...COLUMN_DEFINITIONS.colors, defaultColor: DEFAULT_COLOR}
        },
        'Scenegraph'
      );
    }
    const transformsChanged = TRANSFORM_ACCESSORS.some(
      name =>
        !deepEqual(params.props[name], params.oldProps[name], 1) &&
        (typeof params.props[name] !== 'function' || typeof params.oldProps[name] !== 'function')
    );
    void this.state.columns.updateIfNeeded(
      {
        ...params,
        changeFlags: {
          ...params.changeFlags,
          dataChanged:
            params.changeFlags.dataChanged || (transformsChanged ? 'transforms changed' : false)
        }
      },
      {
        normalizedColors: this.usesNormalizedColors(),
        dataLoading: this.internalState!.isAsyncPropLoading('data'),
        changed: () => {
          this.setState({});
          this.setNeedsUpdate();
        },
        failed: error => this.raiseError(error, 'converting scenegraph columns'),
        prepareFallbacks: (rows, length, own) =>
          prepareMeshColumnTransforms(this.context.device, this.props, rows, length, own),
        positionOptions: {
          transform: this.usePositionTransforms().transform?.bind(this),
          fp64: this.use64bitPositions()
        }
      }
    );
  }

  private _updateScenegraph(): void {
    const props = this.props;
    const {device} = this.context;
    let gltfAsset: GLTFScenegraphs | null = null;
    let environmentUniforms: ScenegraphLayer<DataT>['state']['environmentUniforms'];
    let scenegraphData: GLTFScenegraphs | {scenes: ScenegraphNode[]} | null = null;
    if (props.scenegraph instanceof ScenegraphNode) {
      // Signature 1: props.scenegraph is a proper luma.gl Scenegraph
      scenegraphData = {scenes: [props.scenegraph]};
    } else if (props.scenegraph && typeof props.scenegraph === 'object') {
      // Converts loaders.gl glTF data to a luma.gl scenegraph.
      const gltf = props.scenegraph;

      // Tiles3DLoader already processes GLTF
      const processedGLTF = gltf.json ? postProcessGLTF(gltf) : gltf;

      const environment = this._getEnvironment();
      gltfAsset = createScenegraphsFromGLTF(
        device,
        processedGLTF,
        this._getModelOptions(environment)
      );
      if (environment && 'specularTexture' in environment) {
        environmentUniforms = getPBREnvironmentUniforms(environment);
      }
      scenegraphData = gltfAsset;

      waitForGLTFAssets(gltfAsset)
        .then(() => this.setNeedsRedraw())
        .catch(ex => {
          this.raiseError(ex, 'loading glTF');
        });
    }

    try {
      const options = {layer: this, device: this.context.device};
      const scenegraph = props.getScene(scenegraphData, options);
      const animator = props.getAnimator(scenegraphData, options);

      if (scenegraph instanceof GroupNode) {
        this._destroyScenegraphAssets(scenegraph);

        this._applyAnimationsProp(animator, props._animations);

        const models: Model[] = [];
        scenegraph.traverse(node => {
          if (node instanceof ModelNode) {
            models.push(node.model);
          }
        });

        this.setState({
          scenegraph,
          animator,
          gltfAsset,
          models,
          blendedModels: new Set(models.filter(model => model.parameters.blend)),
          environmentUniforms,
          firstDrawSignaled: false
        });
        gltfAsset = null;
        this.getAttributeManager()?.invalidateAll();
      } else if (scenegraph !== null) {
        log.warn('invalid scenegraph:', scenegraph)();
      }
    } finally {
      gltfAsset?.destroy();
    }
  }

  /** Releases the previous glTF asset and any custom root that the next update does not reuse. */
  private _destroyScenegraphAssets(nextScenegraph?: GroupNode): void {
    const {scenegraph, gltfAsset} = this.state;
    this.state.scenegraph = null;
    this.state.animator = null;
    this.state.gltfAsset = null;
    this.state.models = [];
    this.state.blendedModels = undefined;
    this.state.environmentUniforms = undefined;
    try {
      if (scenegraph && scenegraph !== nextScenegraph && !gltfAsset?.scenes.includes(scenegraph)) {
        scenegraph.destroy();
      }
    } finally {
      gltfAsset?.destroy();
    }
  }

  private _applyAnimationsProp(animator: GLTFAnimator | null, animationsProp: any): void {
    if (!animator || !animationsProp) {
      return;
    }

    const animations = animator.getAnimations();

    // sort() to ensure '*' comes first so that other values can override
    Object.keys(animationsProp)
      .sort()
      .forEach(key => {
        // Key can be:
        //  - number for index number
        //  - name for animation name
        //  - * to affect all animations
        const value = animationsProp[key];

        if (key === '*') {
          animations.forEach(animation => {
            Object.assign(animation, value);
          });
        } else if (Number.isFinite(Number(key))) {
          const number = Number(key);
          if (number >= 0 && number < animations.length) {
            Object.assign(animations[number], value);
          } else {
            log.warn(`animation ${key} not found`)();
          }
        } else {
          const findResult = animations.find(({animation}) => animation.name === key);
          if (findResult) {
            Object.assign(findResult, value);
          } else {
            log.warn(`animation ${key} not found`)();
          }
        }
      });
  }

  /** Resolves the caller's environment once per glTF asset. */
  private _getEnvironment(): PBREnvironment | PBRLightingEnvironment | undefined {
    const environment = this.props._imageBasedLightingEnvironment;
    return typeof environment === 'function'
      ? environment({device: this.context.device, gl: this.context.gl, layer: this})
      : environment;
  }

  private _getModelOptions(
    environment?: PBREnvironment | PBRLightingEnvironment
  ): GLTFInstantiatorOptions {
    const parameters = {depthCompare: 'less-equal'} satisfies RenderPipelineParameters;
    return {
      imageBasedLightingEnvironment: environment,
      modelOptions: {
        id: this.props.id,
        isInstanced: true,
        bufferLayout:
          this.state.columns?.getBufferLayouts() ??
          (this.motionVectorsEnabled
            ? withMotionVectorLayout(this.getAttributeManager()!.getBufferLayouts())
            : this.getAttributeManager()!.getBufferLayouts()),
        parameters,
        ...this.getShaders()
      },
      // tangents are not supported
      useTangents: false
    };
  }

  /** Draws opaque and masked primitives before blended primitives in every view. */
  draw(opts) {
    const {context} = opts;
    if (!this.state.scenegraph || (this.state.columns?.loading && !this.state.columns.length))
      return;

    if (this.props._animations && this.state.animator) {
      this.state.animator.setTime(context.timeline.getTime());
      this.setNeedsRedraw();
    }

    const {viewport, renderPass} = this.context;
    const {sizeScale, sizeMinPixels, sizeMaxPixels, coordinateSystem} = this.props;
    const zUp =
      viewport instanceof OrthographicViewport ||
      (viewport instanceof OrbitViewport && viewport.orbitAxis === 'Y')
        ? 0
        : 1;
    // The third inverse-view column points from the surface toward the orthographic eye.
    const viewDirection: [number, number, number] =
      viewport.projectionMatrix[11] === 0
        ? [
            viewport.viewMatrixInverse[8],
            viewport.viewMatrixInverse[9],
            viewport.viewMatrixInverse[10]
          ]
        : [0, 0, 0];
    const numInstances = this.getNumInstances();
    const draws: {model: Model; worldMatrix: ScenegraphProps['sceneModelMatrix']}[] = [];
    this.state.scenegraph.traverse((node, {worldMatrix}) => {
      if (node instanceof ModelNode) draws.push({model: node.model, worldMatrix});
    });

    const {blendedModels, environmentUniforms, columns} = this.state;
    const composeModelMatrix = shouldComposeModelMatrix(
      viewport,
      this.state.sourceCrs?.signature || coordinateSystem,
      Boolean(this.state.preproject)
    )
      ? 1
      : 0;
    for (const {model, worldMatrix} of orderDrawsByBlend(draws, draw =>
      blendedModels?.has(draw.model)
    )) {
      model.setInstanceCount(numInstances);
      const scenegraphProps: ScenegraphProps = {
        rowIndexOffset: 0,
        sizeScale,
        sizeMinPixels,
        sizeMaxPixels,
        composeModelMatrix,
        sceneModelMatrix: worldMatrix,
        zUp,
        viewDirection
      };
      model.shaderInputs.setProps({
        scenegraph: scenegraphProps,
        ...(environmentUniforms && {pbrScene: environmentUniforms})
      });
      if (columns) {
        columns.draw(
          model,
          renderPass,
          offset => model.shaderInputs.setProps({scenegraph: {rowIndexOffset: offset}}),
          opts.modelDrawOptions,
          numInstances
        );
      } else {
        if (this.motionVectorsEnabled) {
          this.state.motionVectors ||= new MotionVectors();
          this.state.motionVectors.bind(
            model,
            this.getAttributeManager()!.getAttributes().instancePositions,
            this.getNumInstances()
          );
        }
        model.draw(renderPass, opts.modelDrawOptions);
      }
    }

    if (!this.state.firstDrawSignaled) {
      this.state.firstDrawSignaled = true;
      this.props.onFirstDraw?.();
    }
  }
}
