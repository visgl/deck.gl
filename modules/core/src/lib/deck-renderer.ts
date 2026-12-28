// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {CanvasContext, Device, PresentationContext} from '@luma.gl/core';
import {Framebuffer} from '@luma.gl/core';
import debug from '../debug/index';
import DrawLayersPass from '../passes/draw-layers-pass';
import type {RenderPassTimestamps} from './frame-timer';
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

/** Options of `DeckRenderer.renderLayers` */
export type RenderLayersOptions = {
  /** Name of the pass, e.g. `'screen'` */
  pass: string;
  /** Layers to draw */
  layers: Layer[];
  /** Viewports to draw the layers in */
  viewports: Viewport[];
  /** Views of the viewports, by id */
  views: {[viewId: string]: View};
  /** Called before each viewport is drawn */
  onViewportActive: (viewport: Viewport) => void;
  /** Reports screen-layer eligibility to the caller. */
  onLayerEligible?: LayersPassRenderOptions['onLayerEligible'];
  /** Effects to apply before and after the layers pass */
  effects: Effect[];
  /** Framebuffer to draw into. Defaults to the canvas context's current framebuffer. */
  framebuffer?: Framebuffer | null;
  /** Canvas context to draw into. Defaults to the device's canvas context. */
  canvasContext?: CanvasContext | PresentationContext;
  /** Overrides the renderer's layer filter */
  layerFilter?: LayerFilter;
  /** Whether to restart layer indices, which offset depth, before this draw */
  clearStack?: boolean;
  /** Whether to clear the framebuffer before drawing */
  clearCanvas?: boolean;
  /** Called once per layers render pass to get the timestamps that pass should write */
  getRenderPassTimestamps?: (() => RenderPassTimestamps | null) | null;
};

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
  }

  setProps(props: {
    layerFilter: LayerFilter;
    drawPickingColors: boolean;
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
  }

  renderLayers(opts: RenderLayersOptions) {
    const canvasContext = opts.canvasContext ?? this.device.canvasContext;
    const framebuffer = opts.framebuffer ?? canvasContext?.getCurrentFramebuffer();
    if (!framebuffer) {
      return;
    }
    const layerPass = this.drawPickingColors ? this.pickLayersPass : this.drawLayersPass;

    // Only the layers pass is timed, not effect passes, which also receive `renderOpts`
    const {getRenderPassTimestamps, ...otherOpts} = opts;
    const renderOpts: LayersPassRenderOptions = {
      layerFilter: this.layerFilter,
      isPicking: this.drawPickingColors,
      normalizedColors: this.normalizedColors,
      ...otherOpts,
      framebuffer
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

    const outputBuffer = this.lastPostProcessEffect
      ? this.renderBuffers[0]
      : renderOpts.framebuffer;

    if (this.lastPostProcessEffect) {
      renderOpts.clearColor = [0, 0, 0, 0];
      renderOpts.clearCanvas = true;
    }
    const renderResult = layerPass.render({
      ...renderOpts,
      framebuffer: outputBuffer,
      getRenderPassTimestamps
    });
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
    this.drawLayersPass.cleanup();
    this.pickLayersPass.cleanup();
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
      [0, 1].map(i => {
        const texture = this.device.createTexture({
          sampler: {minFilter: 'linear', magFilter: 'linear'},
          width,
          height
        });
        renderBuffers.push(
          this.device.createFramebuffer({
            id: `deck-renderbuffer-${i}`,
            colorAttachments: [texture],
            ...(this.device.type === 'webgpu'
              ? {depthStencilAttachment: 'depth24plus' as const}
              : {})
          })
        );
      });
    }
    for (const buffer of renderBuffers) {
      buffer.resize(size);
    }
  }

  private _postRender(effects: Effect[], opts: LayersPassRenderOptions) {
    const {renderBuffers} = this;
    const {framebuffer} = opts;
    const params: PostRenderOptions = {
      ...opts,
      inputBuffer: renderBuffers[0],
      swapBuffer: renderBuffers[1],
      depthTexture: renderBuffers[0]?.depthStencilAttachment?.texture
    };
    for (const effect of effects) {
      if (effect.postRender) {
        // If not the last post processing effect, unset the framebuffer so that
        // it only renders between the swap buffers
        params.framebuffer = effect.id === this.lastPostProcessEffect ? framebuffer : undefined;
        const buffer = effect.postRender(params);
        // Buffer cannot be null if framebuffer is unset
        params.inputBuffer = buffer!;
        params.swapBuffer = buffer === renderBuffers[0] ? renderBuffers[1] : renderBuffers[0];
      }
    }
  }
}
