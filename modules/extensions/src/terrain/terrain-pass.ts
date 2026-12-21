// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Framebuffer, Parameters, RenderPipelineParameters} from '@luma.gl/core';
import {Layer, Viewport, _LayersPass as LayersPass, LayersPassRenderOptions} from '@deck.gl/core';
import type {HeightMapBuilder} from './height-map-builder';
import type {TerrainCover} from './terrain-cover';

export type TerrainPassRenderOptions = LayersPassRenderOptions;

const TERRAIN_BLENDING: RenderPipelineParameters = {
  blendColorOperation: 'max',
  blendColorSrcFactor: 'one',
  blendColorDstFactor: 'one',
  blendAlphaOperation: 'max',
  blendAlphaSrcFactor: 'one',
  blendAlphaDstFactor: 'one'
};

/** Renders textures used by the TerrainEffect render pass */
export class TerrainPass extends LayersPass {
  getRenderableLayers(viewport: Viewport, opts: TerrainPassRenderOptions): Layer[] {
    const {layers} = opts;
    const result: Layer[] = [];
    const drawParamsByIndex = this._getDrawLayerParams(viewport, opts, true);
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      if (!layer.isComposite && drawParamsByIndex[i].shouldDrawLayer) {
        result.push(layer);
      }
    }

    return result;
  }

  renderHeightMap(heightMap: HeightMapBuilder, opts: Partial<TerrainPassRenderOptions>) {
    // console.log('Updating height map')
    const framebuffer = heightMap.getRenderFramebuffer();
    const viewport = heightMap.renderViewport;

    if (!framebuffer || !viewport) {
      return;
    }

    framebuffer.resize(viewport);

    this.render({
      ...opts,
      framebuffer,
      pass: 'terrain-height-map',
      layers: opts.layers!,
      viewports: [viewport],
      effects: [],
      clearColor: [0, 0, 0, 0]
    });
  }

  renderTerrainCover(terrainCover: TerrainCover, opts: Partial<TerrainPassRenderOptions>) {
    // console.log('Updating terrain cover ' + terrainCover.id)
    const framebuffer = terrainCover.getRenderFramebuffer();
    const viewport = terrainCover.renderViewport;

    if (!framebuffer || !viewport) {
      return;
    }

    const layers = terrainCover.filterLayers(opts.layers!);
    framebuffer.resize(viewport);

    this.render({
      ...opts,
      framebuffer,
      pass: `terrain-cover-${terrainCover.id}`,
      layers,
      viewports: [viewport],
      clearColor: [0, 0, 0, 0]
    });
  }

  /** Draws draped layers into a framebuffer of another renderer, over what it holds */
  renderDrapedLayers(
    target: Framebuffer,
    viewport: Viewport,
    opts: Partial<TerrainPassRenderOptions>
  ) {
    this.render({
      ...opts,
      framebuffer: target,
      pass: 'terrain-cover-external',
      layers: opts.layers!,
      viewports: [viewport],
      clearCanvas: false
    });
  }

  protected getLayerParameters(
    layer: Layer<{}>,
    layerIndex: number,
    viewport: Viewport
  ): Parameters {
    if (this.device.type === 'webgpu' && layer.props.operation.includes('terrain')) {
      return {
        ...layer.props.parameters,
        depthWriteEnabled: true,
        depthCompare: 'less-equal',
        // Height selection must not depend on display offsets or layer order.
        depthBias: 0,
        depthBiasSlopeScale: 0,
        // Override deck's premultiplied-alpha defaults: these channels contain float bytes.
        blendColorOperation: 'add',
        blendColorSrcFactor: 'one',
        blendColorDstFactor: 'zero',
        blendAlphaOperation: 'add',
        blendAlphaSrcFactor: 'one',
        blendAlphaDstFactor: 'zero'
      };
    }
    return {
      ...layer.props.parameters,
      blend: true,
      depthCompare: 'always',
      depthWriteEnabled: false,
      ...(layer.props.operation.includes('terrain') && TERRAIN_BLENDING)
    };
  }

  getShaderModuleProps(layer: Layer, effects: any, otherShaderModuleProps: Record<string, any>) {
    return {
      terrain: {
        project: otherShaderModuleProps.project
      }
    };
  }
}
