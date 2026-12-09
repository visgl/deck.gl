// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {CanvasContext, Device, PresentationContext, TextureFormatColor} from '@luma.gl/core';
import {Framebuffer, Texture} from '@luma.gl/core';
import debug from '../debug/index';
import DrawLayersPass from '../passes/draw-layers-pass';
import PickLayersPass from '../passes/pick-layers-pass';
import type {RenderStats} from '../passes/layers-pass';
import type {Stats} from 'probe.gl/stats';
import type Layer from './layer';
import type Viewport from '../viewports/viewport';
import type View from '../views/view';
import type {Effect, PostRenderOptions} from './effect';
import type {LayersPassRenderOptions, FilterContext} from '../passes/layers-pass';

const TRACE_RENDER_LAYERS = 'deckRenderer.renderLayers';

type LayerFilter = ((context: FilterContext) => boolean) | null;

/** Color formats supported by deck.gl's postprocess intermediate buffers. */
export type PostProcessColorFormat = Extract<TextureFormatColor, 'rgba8unorm' | 'rgba16float'>;

export default class DeckRenderer {
  device: Device;
  layerFilter: LayerFilter;
  drawPickingColors: boolean;
  drawLayersPass: DrawLayersPass;
  pickLayersPass: PickLayersPass;
  stats?: Stats;

  /** Whether view clear colors use 0–1 channels. */
  private normalizedColors = false;
  private renderCount: number;
  private _needsRedraw: string | false;
  private renderBuffers: Framebuffer[];
  private lastPostProcessEffect: string | null;
  private postProcessColorFormat: PostProcessColorFormat;

  constructor(device: Device, opts: {stats?: Stats} = {}) {
    this.device = device;
    this.stats = opts.stats;
    this.layerFilter = null;
    this.drawPickingColors = false;
    this.drawLayersPass = new DrawLayersPass(device);
    this.pickLayersPass = new PickLayersPass(device);
    this.renderCount = 0;
    this._needsRedraw = 'Initial render';
    this.renderBuffers = [];
    this.lastPostProcessEffect = null;
    this.postProcessColorFormat = 'rgba8unorm';
  }

  setProps(props: {
    layerFilter: LayerFilter;
    drawPickingColors: boolean;
    postProcessColorFormat?: PostProcessColorFormat;
    normalizedColors?: boolean;
  }) {
    const normalizedColors = props.normalizedColors ?? false;
    if (this.normalizedColors !== normalizedColors) {
      this.normalizedColors = normalizedColors;
      this._needsRedraw = 'normalizedColors changed';
    }

    if (this.layerFilter !== props.layerFilter) {
      this.layerFilter = props.layerFilter;
      this._needsRedraw = 'layerFilter changed';
    }

    if (this.drawPickingColors !== props.drawPickingColors) {
      this.drawPickingColors = props.drawPickingColors;
      this._needsRedraw = 'drawPickingColors changed';
    }

    const postProcessColorFormat = props.postProcessColorFormat || 'rgba8unorm';
    if (this.postProcessColorFormat !== postProcessColorFormat) {
      this.postProcessColorFormat = postProcessColorFormat;
      this._deleteRenderBuffers();
      this._needsRedraw = 'postProcessColorFormat changed';
    }
  }

  renderLayers(opts: {
    pass: string;
    layers: Layer[];
    viewports: Viewport[];
    views: {[viewId: string]: View};
    onViewportActive: (viewport: Viewport) => void;
    /** Reports screen-layer eligibility to the caller. */
    onLayerEligible?: LayersPassRenderOptions['onLayerEligible'];
    effects: Effect[];
    target?: Framebuffer | null;
    canvasContext?: CanvasContext | PresentationContext;
    layerFilter?: LayerFilter;
    clearStack?: boolean;
    clearCanvas?: boolean;
  }) {
    const layerPass = this.drawPickingColors ? this.pickLayersPass : this.drawLayersPass;

    const renderOpts: LayersPassRenderOptions = {
      layerFilter: this.layerFilter,
      isPicking: this.drawPickingColors,
      normalizedColors: this.normalizedColors,
      ...opts
    };

    if (!opts.viewports.length) {
      const renderResult = layerPass.render(renderOpts);
      const renderStats = 'stats' in renderResult ? renderResult.stats : renderResult;
      this._updateStats(renderStats);
      return;
    }

    if (renderOpts.effects) {
      this._preRender(renderOpts.effects, renderOpts);
    }

    const outputBuffer = this.lastPostProcessEffect ? this.renderBuffers[0] : renderOpts.target;

    if (this.lastPostProcessEffect) {
      renderOpts.clearColor = [0, 0, 0, 0];
      renderOpts.clearCanvas = true;
    }
    const renderResult = layerPass.render({...renderOpts, target: outputBuffer});
    const renderStats = 'stats' in renderResult ? renderResult.stats : renderResult;

    if (renderOpts.effects) {
      if (this.lastPostProcessEffect) {
        // Interleaved basemap rendering requires clearCanvas to be false
        renderOpts.clearCanvas = opts.clearCanvas === undefined ? true : opts.clearCanvas;
      }

      this._postRender(renderOpts.effects, renderOpts);
    }

    this.renderCount++;

    debug(TRACE_RENDER_LAYERS, this, renderStats, opts);
    this._updateStats(renderStats);
  }

  needsRedraw(opts: {clearRedrawFlags: boolean} = {clearRedrawFlags: false}): string | false {
    const redraw = this._needsRedraw;
    if (opts.clearRedrawFlags) {
      this._needsRedraw = false;
    }
    return redraw;
  }

  finalize() {
    this._deleteRenderBuffers();
  }

  /** Releases intermediate framebuffers when the color format changes or the renderer closes. */
  private _deleteRenderBuffers(): void {
    const {renderBuffers} = this;
    for (const buffer of renderBuffers) {
      buffer.destroy();
    }
    renderBuffers.length = 0;
  }

  private _updateStats(source: RenderStats[]) {
    if (!this.stats) return;
    let layersCount = 0;
    for (const {visibleCount} of source) {
      layersCount += visibleCount;
    }
    this.stats.get('Layers rendered').addCount(layersCount);
  }

  private _preRender(effects: Effect[], opts: LayersPassRenderOptions) {
    this.lastPostProcessEffect = null;
    opts.preRenderStats = opts.preRenderStats || {};

    for (const effect of effects) {
      opts.preRenderStats[effect.id] = effect.preRender(opts);
      if (effect.postRender) {
        this.lastPostProcessEffect = effect.id;
      }
    }

    if (this.lastPostProcessEffect) {
      this._resizeRenderBuffers(opts.canvasContext);
    }
  }

  private _resizeRenderBuffers(canvasContext = this.device.canvasContext!) {
    const {renderBuffers} = this;
    const size = canvasContext.getDrawingBufferSize();
    const [width, height] = size;
    if (renderBuffers.length === 0) {
      const {postProcessColorFormat} = this;
      const capabilities = this.device.getTextureFormatCapabilities(postProcessColorFormat);
      if (!capabilities.render || !capabilities.filter) {
        throw new Error(
          `Postprocess color format ${postProcessColorFormat} must be renderable and filterable on this device`
        );
      }
      for (let i = 0; i < 2; i++) {
        const texture = this.device.createTexture({
          format: postProcessColorFormat,
          usage: Texture.RENDER | Texture.SAMPLE,
          sampler: {minFilter: 'linear', magFilter: 'linear'},
          width,
          height
        });
        try {
          const framebuffer = this.device.createFramebuffer({
            id: `deck-renderbuffer-${i}`,
            width,
            height,
            colorAttachments: [texture],
            ...(this.device.type === 'webgpu'
              ? {depthStencilAttachment: 'depth24plus' as const}
              : {})
          });
          framebuffer.adopt(texture);
          renderBuffers.push(framebuffer);
        } catch (error) {
          texture.destroy();
          this._deleteRenderBuffers();
          throw error;
        }
      }
    }
    for (const buffer of renderBuffers) {
      buffer.resize(size);
    }
  }

  private _postRender(effects: Effect[], opts: LayersPassRenderOptions) {
    const {renderBuffers} = this;
    const target = opts.target ?? opts.canvasContext?.getCurrentFramebuffer() ?? opts.target;
    const params: PostRenderOptions = {
      ...opts,
      inputBuffer: renderBuffers[0],
      swapBuffer: renderBuffers[1],
      depthTexture: renderBuffers[0]?.depthStencilAttachment?.texture
    };
    for (const effect of effects) {
      if (effect.postRender) {
        // If not the last post processing effect, unset the target so that
        // it only renders between the swap buffers
        params.target = effect.id === this.lastPostProcessEffect ? target : undefined;
        const buffer = effect.postRender(params);
        // Buffer cannot be null if target is unset
        params.inputBuffer = buffer!;
        params.swapBuffer = buffer === renderBuffers[0] ? renderBuffers[1] : renderBuffers[0];
      }
    }
  }
}
