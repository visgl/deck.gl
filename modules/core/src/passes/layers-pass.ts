// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {
  CanvasContext,
  Device,
  Parameters,
  PresentationContext,
  RenderPassParameters,
  RenderPipelineParameters
} from '@luma.gl/core';
import type {Framebuffer, RenderPass} from '@luma.gl/core';
import type {WebGLDevice} from '@luma.gl/core/webgl';
import type {NumberArray4} from '@math.gl/core/matrix';

import {normalizeByteColor4} from '@luma.gl/shaders';
import Pass from './pass';
import {getTemporalViewportRect} from './temporal-utils';
import type {TemporalFrame} from '../lib/temporal';
import type Viewport from '../viewports/viewport';
import type View from '../views/view';
import type Layer from '../lib/layer';
import type CompositeLayer from '../lib/composite-layer';
import type {Effect} from '../lib/effect';
import type {ProjectProps} from '../shaderlib/project/viewport-uniforms';
import type {PickingProps} from '@luma.gl/shaders';

export type Rect = {x: number; y: number; width: number; height: number};

// WebGPU complication: Matching attachment state of the renderpass requires including a depth buffer
const WEBGPU_DEFAULT_DRAW_PARAMETERS: RenderPipelineParameters = {
  // Models retain pipeline state across mask and screen passes.
  colorMask: 0xf,
  depthWriteEnabled: true,
  depthCompare: 'less-equal',
  blendColorOperation: 'add',
  blendColorSrcFactor: 'one',
  blendColorDstFactor: 'one-minus-src-alpha',
  blendAlphaOperation: 'add',
  blendAlphaSrcFactor: 'one',
  blendAlphaDstFactor: 'one-minus-src-alpha'
};

export type LayersPassRenderOptions = {
  /** @deprecated TODO v9 recommend we rename this to framebuffer to minimize confusion */
  target?: Framebuffer | null;
  /** Canvas context that provides framebuffer dimensions and pixel conversion. */
  canvasContext?: CanvasContext | PresentationContext;
  /** Experimental temporal inputs, present only for active scene frames. */
  temporal?: TemporalFrame;
  isPicking?: boolean;
  pass: string;
  layers: Layer[];
  viewports: Viewport[];
  onViewportActive?: (viewport: Viewport) => void;
  /** Reports layers eligible to draw in each logical screen viewport. */
  onLayerEligible?: (layer: Layer, viewport: Viewport) => void;
  cullRect?: Rect;
  views?: Record<string, View>;
  effects?: Effect[];
  /** If true, recalculates render index (z) from 0. Set to false if a stack of layers are rendered in multiple passes. */
  clearStack?: boolean;
  clearCanvas?: boolean;
  clearColor?: number[];
  /** Interpret View clear colors as 0–1. */
  normalizedColors?: boolean;
  /** Color write channels for layer pipelines and WebGL attachment clears. */
  colorMask?: number;
  scissorRect?: number[];
  layerFilter?: ((context: FilterContext) => boolean) | null;
  shaderModuleProps?: any;
  /** Stores returned results from Effect.preRender, for use downstream in the render pipeline */
  preRenderStats?: Record<string, any>;
};

export type DrawLayerParameters = {
  shouldDrawLayer: boolean;
  layerRenderIndex: number;
  shaderModuleProps: any;
  layerParameters: Parameters;
  renderPassParameters?: RenderPassParameters;
};

export type FilterContext = {
  layer: Layer;
  viewport: Viewport;
  isPicking: boolean;
  renderPass: string;
  cullRect?: Rect;
};

export type RenderStats = {
  totalCount: number;
  visibleCount: number;
  compositeCount: number;
  pickableCount: number;
};

/** A Pass that renders all layers */
export default class LayersPass extends Pass {
  _lastRenderIndex: number = -1;
  private _activatedLayers = new Set<Layer>();

  render(options: LayersPassRenderOptions): void {
    this._render(options);
  }

  protected _render(options: LayersPassRenderOptions): RenderStats[] {
    if (this.device.type === 'webgl' && options.colorMask !== undefined) {
      // WebGL clears honor the write mask; mask passes must preserve other channels.
      const mask = options.colorMask;
      return (this.device as WebGLDevice).withParametersWebGL(
        {colorMask: [Boolean(mask & 1), Boolean(mask & 2), Boolean(mask & 4), Boolean(mask & 8)]},
        () => this._renderLayers(options)
      );
    }
    return this._renderLayers(options);
  }

  /**
   * Whether this pass applies the experimental temporal inputs of `options.temporal`: the
   * projection jitter and the render scale. Scene passes do. A pass that draws into its own
   * auxiliary map (shadow, mask, terrain, collision, picking) must not, because its result
   * is not a jittered scene image. Such a pass overrides this and returns false.
   */
  protected get usesTemporalInputs(): boolean {
    return true;
  }

  private _renderLayers(options: LayersPassRenderOptions): RenderStats[] {
    this._activatedLayers.clear();
    const temporal = this.usesTemporalInputs && !options.isPicking ? options.temporal : undefined;
    const {canvasContext = this.device.canvasContext!} = options;
    const framebuffer = options.target ?? canvasContext.getCurrentFramebuffer();
    const [width, height] = options.target
      ? [options.target.width, options.target.height]
      : canvasContext.getDrawingBufferSize();

    // Explicitly specify clearColor and clearDepth, overriding render pass defaults.
    const clearCanvas = options.clearCanvas ?? true;
    let clearColor = options.clearColor ?? (clearCanvas ? [0, 0, 0, 0] : false);
    let clearDepth = clearCanvas ? 1 : false;
    let clearStencil = clearCanvas ? 0 : false;
    const parameters: RenderPassParameters = {viewport: [0, 0, width, height]};
    if (options.scissorRect) {
      parameters.scissorRect = options.scissorRect as NumberArray4;
    }

    const {shaderModuleProps, viewports, views, onViewportActive, clearStack = true} = options;
    const pass = options.pass || 'unknown';
    const submitEachRenderPass = this.device.type === 'webgpu';

    if (clearStack) {
      this._lastRenderIndex = -1;
    }

    const renderStats: RenderStats[] = [];

    if (!viewports.length) {
      const renderPass = this.device.beginRenderPass({
        framebuffer,
        parameters,
        clearColor: clearColor as NumberArray4,
        clearDepth,
        clearStencil
      });
      renderPass.end();
      this.device.submit();
      return renderStats;
    }

    try {
      for (const viewport of viewports) {
        onViewportActive?.(viewport);

        const drawLayerParams = this._getDrawLayerParams(viewport, options);
        const view = views && views[viewport.id];
        const subViewports = viewport.subViewports || [viewport];
        // WebGL renders one logical viewport per pass. WebGPU must submit each physical
        // viewport before shared model uniforms are updated for the next one.
        const renderGroups = submitEachRenderPass
          ? subViewports.map(subViewport => [subViewport])
          : [subViewports];

        for (const renderGroup of renderGroups) {
          const renderPass = this.device.beginRenderPass({
            framebuffer,
            parameters,
            clearColor: clearColor as NumberArray4,
            clearDepth,
            clearStencil
          });

          try {
            for (const subViewport of renderGroup) {
              const stats = this._drawLayersInViewport(
                renderPass,
                {
                  temporal,
                  target: framebuffer,
                  canvasContext,
                  shaderModuleProps,
                  viewport: subViewport,
                  view,
                  pass,
                  layers: options.layers,
                  isPicking: options.isPicking,
                  normalizedColors: options.normalizedColors
                },
                drawLayerParams
              );
              renderStats.push(stats);
            }
          } finally {
            renderPass.end();
            if (submitEachRenderPass) {
              this.device.submit();
            }
          }
          clearColor = false;
          clearDepth = false;
          clearStencil = false;
        }
      }
      return renderStats;
    } finally {
      if (!submitEachRenderPass) {
        this.device.submit();
      }
    }
  }

  /** Draws a viewport into a pass opened and managed by a caller. */
  protected _drawIntoPass(
    renderPass: RenderPass,
    viewport: Viewport,
    options: LayersPassRenderOptions
  ): void {
    const {
      layers,
      shaderModuleProps = {},
      canvasContext = this.device.canvasContext!,
      target
    } = options;
    this._activatedLayers.clear();
    this._lastRenderIndex = -1;
    options.onViewportActive?.(viewport);
    const drawLayerParams = this._getDrawLayerParams(viewport, options);
    this._drawLayersInViewport(
      renderPass,
      {
        layers,
        shaderModuleProps,
        canvasContext,
        target,
        viewport,
        pass: options.pass || 'unknown',
        normalizedColors: options.normalizedColors
      },
      drawLayerParams,
      target ? [0, 0, target.width, target.height] : undefined
    );
  }

  // When a viewport contains multiple subviewports (e.g. repeated web mercator map),
  // this is only done once for the parent viewport
  /* Resolve the parameters needed to draw each layer */
  protected _getDrawLayerParams(
    viewport: Viewport,
    {
      layers,
      pass,
      isPicking = false,
      layerFilter,
      onLayerEligible,
      cullRect,
      views,
      effects,
      canvasContext = this.device.canvasContext!,
      colorMask,
      shaderModuleProps,
      temporal
    }: LayersPassRenderOptions,
    /** Internal flag, true if only used to determine whether each layer should be drawn */
    evaluateShouldDrawOnly: boolean = false
  ): DrawLayerParameters[] {
    const drawLayerParams: DrawLayerParameters[] = [];
    const indexResolver = layerIndexResolver(this._lastRenderIndex + 1);
    const drawContext: FilterContext = {
      layer: layers[0],
      viewport,
      isPicking,
      renderPass: pass,
      cullRect
    };
    const layerFilterCache = {};
    for (let layerIndex = 0; layerIndex < layers.length; layerIndex++) {
      const layer = layers[layerIndex];
      // Check if we should draw layer
      const shouldDrawLayer = this._shouldDrawLayer(
        layer,
        drawContext,
        layerFilter,
        layerFilterCache
      );

      const layerParam = {shouldDrawLayer} as DrawLayerParameters;

      if (shouldDrawLayer && !evaluateShouldDrawOnly) {
        layerParam.shouldDrawLayer = true;
        if (onLayerEligible && pass === 'screen' && !isPicking && layer.isDrawable) {
          onLayerEligible(layer, viewport);
        }

        // This is the "logical" index for ordering this layer in the stack
        // used to calculate polygon offsets
        // It can be the same as another layer
        layerParam.layerRenderIndex = indexResolver(layer, shouldDrawLayer);

        layerParam.shaderModuleProps = this._getShaderModuleProps(
          layer,
          effects,
          pass,
          canvasContext,
          shaderModuleProps,
          this.usesTemporalInputs && !isPicking ? (temporal?.renderScale ?? 1) : 1
        );
        const defaultParams =
          layer.context.device.type === 'webgpu' ? WEBGPU_DEFAULT_DRAW_PARAMETERS : null;
        layerParam.layerParameters = {
          ...defaultParams,
          ...layer.context.deck?.props.parameters,
          ...views?.[viewport.id]?.props.parameters,
          ...this.getLayerParameters(layer, layerIndex, viewport)
        };
        layerParam.renderPassParameters = this.getLayerRenderPassParameters(layer, viewport);
        if (colorMask !== undefined) {
          layerParam.layerParameters.colorMask = colorMask;
        }
      }

      drawLayerParams[layerIndex] = layerParam;
    }
    return drawLayerParams;
  }

  // Draws a list of layers in one viewport
  // TODO - when picking we could completely skip rendering viewports that dont
  // intersect with the picking rect
  /* eslint-disable max-depth, max-statements, complexity */
  private _drawLayersInViewport(
    renderPass: RenderPass,
    {
      layers,
      shaderModuleProps: globalModuleParameters,
      pass,
      target,
      canvasContext,
      viewport,
      view,
      isPicking,
      temporal,
      normalizedColors = false
    }: {
      layers: Layer[];
      shaderModuleProps: Record<string, any>;
      pass: string;
      target?: Framebuffer | null;
      canvasContext: CanvasContext | PresentationContext;
      viewport: Viewport;
      view?: View;
      isPicking?: boolean;
      temporal?: TemporalFrame;
      normalizedColors?: boolean;
    },
    drawLayerParams: DrawLayerParameters[],
    renderViewport?: [number, number, number, number]
  ): RenderStats {
    let glViewport =
      renderViewport ??
      getGLViewport(this.device, {
        canvasContext,
        shaderModuleProps: globalModuleParameters,
        target,
        viewport
      });

    if (temporal) {
      glViewport = getTemporalViewportRect(
        viewport,
        canvasContext.cssToDeviceRatio() * temporal.renderScale
      );
      if (this.device.type !== 'webgpu') {
        glViewport[1] = (target?.height ?? temporal.renderSize[1]) - glViewport[1] - glViewport[3];
      }
    }

    if (view) {
      const {clear, clearColor, clearDepth, clearStencil} = view.props;
      if (clear) {
        // If clear option is set, clear all buffers by default.
        let colorToUse: NumberArray4 | false = [0, 0, 0, 0];
        let depthToUse: number | false = 1.0;
        let stencilToUse: number | false = 0;

        // While picking, ignore the view's clearColor: the picking buffer encodes object
        // references as colors and is already cleared to transparent black.
        // `clearColor: false` below still means "don't clear color" in both modes.
        if (Array.isArray(clearColor) && !isPicking) {
          // An omitted alpha is opaque. An explicit zero alpha clears to transparent.
          colorToUse = normalizeByteColor4(
            [
              clearColor[0],
              clearColor[1],
              clearColor[2],
              clearColor[3] ?? (normalizedColors ? 1 : 255)
            ],
            !normalizedColors
          );
        } else if (clearColor === false) {
          colorToUse = false;
        }

        if (clearDepth !== undefined) {
          depthToUse = clearDepth;
        }

        if (clearStencil !== undefined) {
          stencilToUse = clearStencil;
        }

        const clearRenderPass = this.device.beginRenderPass({
          framebuffer: target,
          parameters: {
            viewport: glViewport,
            scissorRect: glViewport
          },
          clearColor: colorToUse,
          clearDepth: depthToUse,
          clearStencil: stencilToUse
        });
        clearRenderPass.end();
      }
    }

    // render layers in normal colors
    const renderStatus = {
      totalCount: layers.length,
      visibleCount: 0,
      compositeCount: 0,
      pickableCount: 0
    };

    renderPass.setParameters({viewport: glViewport});

    // render layers in normal colors
    for (let layerIndex = 0; layerIndex < layers.length; layerIndex++) {
      const layer = layers[layerIndex];
      const drawLayerParameters = drawLayerParams[layerIndex];
      const {shouldDrawLayer} = drawLayerParameters;

      // Calculate stats
      if (shouldDrawLayer && layer.props.pickable) {
        renderStatus.pickableCount++;
      }
      if (layer.isComposite) {
        renderStatus.compositeCount++;
      }
      if (layer.isDrawable && drawLayerParameters.shouldDrawLayer) {
        const {layerRenderIndex, shaderModuleProps, layerParameters, renderPassParameters} =
          drawLayerParameters;
        // Draw the layer
        renderStatus.visibleCount++;

        this._lastRenderIndex = Math.max(this._lastRenderIndex, layerRenderIndex);

        // overwrite layer.context.viewport with the sub viewport
        if (shaderModuleProps.project) {
          shaderModuleProps.project.viewport = viewport;
          if (isPicking) {
            shaderModuleProps.project.jitter = undefined;
          } else if (temporal) {
            // Each viewport receives the same displacement in render pixels.
            shaderModuleProps.project.jitter = [
              (2 * temporal.jitter[0]) / glViewport[2],
              (-2 * temporal.jitter[1]) / glViewport[3]
            ];
          }
        }

        // TODO v9 - we are sending renderPass both as a parameter and through the context.
        // Long-term, it is likely better not to have user defined layer methods have to access
        // the "global" layer context.
        layer.context.renderPass = renderPass;

        try {
          layer._drawLayer({
            renderPass,
            shaderModuleProps,
            uniforms: {layerIndex: layerRenderIndex},
            parameters: layerParameters,
            pipelineParameters:
              layer.context.device.type === 'webgpu' ? layerParameters : undefined,
            renderPassParameters
          });
        } catch (err) {
          layer.raiseError(err as Error, `drawing ${layer} to ${pass}`);
        }
      }
    }

    return renderStatus;
  }
  /* eslint-enable max-depth, max-statements */

  /* Methods for subclass overrides */
  shouldDrawLayer(layer: Layer): boolean {
    return true;
  }

  protected getShaderModuleProps(
    layer: Layer,
    effects: Effect[] | undefined,
    otherShaderModuleProps: Record<string, any>
  ): any {
    return null;
  }

  protected getLayerParameters(layer: Layer, layerIndex: number, viewport: Viewport): Parameters {
    return layer.props.parameters;
  }

  /** Returns dynamic render-pass state for the layer in this viewport. */
  protected getLayerRenderPassParameters(
    _layer: Layer,
    _viewport: Viewport
  ): RenderPassParameters | undefined {
    return undefined;
  }

  /* Private */
  private _shouldDrawLayer(
    layer: Layer,
    drawContext: FilterContext,
    layerFilter: ((params: FilterContext) => boolean) | undefined | null,
    layerFilterCache: Record<string, boolean>
  ) {
    if (!layer.internalState || !layer.isCoordinateSystemLoaded) return false;
    const shouldDrawLayer = layer.props.visible && this.shouldDrawLayer(layer);

    if (!shouldDrawLayer) {
      return false;
    }

    drawContext.layer = layer;

    let parent = layer.parent;
    while (parent) {
      if (
        !parent.isCoordinateSystemLoaded ||
        !parent.props.visible ||
        !(parent as CompositeLayer).filterSubLayer(drawContext)
      ) {
        return false;
      }
      drawContext.layer = parent;
      parent = parent.parent;
    }

    if (layerFilter) {
      const rootLayerId = drawContext.layer.id;
      if (!(rootLayerId in layerFilterCache)) {
        layerFilterCache[rootLayerId] = layerFilter(drawContext);
      }
      if (!layerFilterCache[rootLayerId]) {
        return false;
      }
    }

    // One attribute set is shared by all views. Only the first eligible viewport
    // selects its conversion; later views and picking reuse the prepared geometry.
    if (!drawContext.isPicking && !this._activatedLayers.has(layer)) {
      this._activatedLayers.add(layer);
      layer.activateViewport(drawContext.viewport);
    }

    return true;
  }

  private _getShaderModuleProps(
    layer: Layer,
    effects: Effect[] | undefined,
    pass: string,
    canvasContext: CanvasContext | PresentationContext,
    overrides: any,
    renderScale: number = 1
  ): any {
    // With temporal inputs, the scene target is smaller than the drawing buffer. Pixel sizes
    // (line widths, icon sizes) follow the target.
    const devicePixelRatio = canvasContext.cssToDeviceRatio() * renderScale;
    const layerProps = layer.internalState?.propsInTransition || layer.props;

    const shaderModuleProps = {
      ...(layer.state?.motionVectors ? {velocity: {isActive: 0}} : {}),
      layer: layerProps,
      picking: {
        isActive: false
      } satisfies PickingProps,
      project: {
        viewport: layer.context.viewport,
        sizeScale: layer.context.layerManager.projectionScaleResources.get(layer.context.viewport),
        devicePixelRatio,
        modelMatrix: layerProps.modelMatrix,
        coordinateSystem: layerProps.coordinateSystem,
        sourceCrs: layer.internalState!.sourceCrs,
        coordinateOrigin: layerProps.coordinateOrigin,
        autoWrapLongitude: layer.wrapLongitude
      } satisfies ProjectProps
    };

    if (effects) {
      for (const effect of effects) {
        mergeModuleParameters(
          shaderModuleProps,
          effect.getShaderModuleProps?.(layer, shaderModuleProps, pass)
        );
      }
    }

    // Ensure all default shader modules have an entry so their getUniforms is called.
    // Without this, default modules added by effects (e.g. terrain) may not get their
    // bindings set when rendered in passes that don't include those effects (e.g. mask pass).
    for (const module of layer.context.defaultShaderModules) {
      if (!(module.name in shaderModuleProps)) {
        shaderModuleProps[module.name] = {};
      }
    }

    return mergeModuleParameters(
      shaderModuleProps,
      this.getShaderModuleProps(layer, effects, shaderModuleProps),
      overrides
    );
  }
}

// If the _index prop is defined, return a layer index that's relative to its parent
// Otherwise return the index of the layer among all rendered layers
// This is done recursively, i.e. if the user overrides a layer's default index,
// all its descendants will be resolved relative to that index.
// This implementation assumes that parent layers always appear before its children
// which is true if the layer array comes from the LayerManager
export function layerIndexResolver(
  startIndex: number = 0,
  layerIndices: Record<string, number> = {}
): (layer: Layer, isDrawn: boolean) => number {
  const resolvers = {};

  const resolveLayerIndex = (layer, isDrawn) => {
    const indexOverride = layer.props._offset;
    const layerId = layer.id;
    const parentId = layer.parent && layer.parent.id;

    let index;

    if (parentId && !(parentId in layerIndices)) {
      // Populate layerIndices with the parent layer's index
      resolveLayerIndex(layer.parent, false);
    }

    if (parentId in resolvers) {
      const resolver = (resolvers[parentId] =
        resolvers[parentId] || layerIndexResolver(layerIndices[parentId], layerIndices));
      index = resolver(layer, isDrawn);
      resolvers[layerId] = resolver;
    } else if (Number.isFinite(indexOverride)) {
      index = indexOverride + (layerIndices[parentId] || 0);
      // Mark layer as needing its own resolver
      // We don't actually create it until it's used for the first time
      resolvers[layerId] = null;
    } else {
      index = startIndex;
    }

    if (isDrawn && index >= startIndex) {
      startIndex = index + 1;
    }

    layerIndices[layerId] = index;
    return index;
  };
  return resolveLayerIndex;
}

// Convert viewport top-left CSS coordinates to framebuffer pixel coordinates
function getGLViewport(
  device: Device,
  {
    canvasContext = device.canvasContext!,
    shaderModuleProps,
    target,
    viewport
  }: {
    canvasContext?: CanvasContext | PresentationContext;
    shaderModuleProps: any;
    target?: Framebuffer | null;
    viewport: Viewport;
  }
): [number, number, number, number] {
  const pixelRatio =
    shaderModuleProps?.project?.devicePixelRatio ?? canvasContext.cssToDeviceRatio();

  // Default framebuffer is used when writing to canvas
  const [, drawingBufferHeight] = canvasContext.getDrawingBufferSize();
  const height = target ? target.height : drawingBufferHeight;

  // Viewports are in top-left CSS coordinates. WebGPU framebuffers also have a top-left origin,
  // WebGL framebuffers have a bottom-left origin.
  const dimensions = viewport;
  const y =
    device.type === 'webgpu'
      ? dimensions.y * pixelRatio
      : height - (dimensions.y + dimensions.height) * pixelRatio;
  return [
    dimensions.x * pixelRatio,
    y,
    dimensions.width * pixelRatio,
    dimensions.height * pixelRatio
  ];
}

function mergeModuleParameters(
  target: Record<string, any>,
  ...sources: Record<string, any>[]
): Record<string, any> {
  for (const source of sources) {
    if (source) {
      for (const key in source) {
        if (target[key]) {
          Object.assign(target[key], source[key]);
        } else {
          target[key] = source[key];
        }
      }
    }
  }
  return target;
}
