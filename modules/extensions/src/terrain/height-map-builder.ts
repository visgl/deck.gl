// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Device, Framebuffer, type Texture} from '@luma.gl/core';
import {createFloatParameterTexture} from '../utils/float-parameter-texture';
import {
  joinLayerBounds,
  getRenderBounds,
  makeViewport,
  getMercatorReferenceViewport,
  lngLatToMercatorCommon,
  Bounds
} from '../utils/projection-utils';
import {createRenderTarget} from './utils';

import {GlobeViewport} from '@deck.gl/core';
import type {Viewport, Layer} from '@deck.gl/core';

const MAP_MAX_SIZE = 2048;

/**
 * Manages the lifecycle of the height map (a framebuffer that encodes elevation).
 * One instance of height map is is shared across all layers. It is updated when the viewport changes
 * or when some terrain source layer's data changes.
 * During the draw call of any terrainDrawMode:offset layers,
 * the vertex shader reads from this framebuffer to retrieve its z offset.
 */
export class HeightMapBuilder {
  /** Viewport used to draw into the texture */
  renderViewport: Viewport | null = null;
  /** Bounds of the height map texture, in cartesian space */
  bounds: Bounds | null = null;
  /** The union of terrain layers' bounds, in cartesian space */
  terrainBounds: Bounds | null = null;
  /** One pair of corners per tile, relative to the terrain origin for float precision. */
  tileBounds: Texture | null = null;

  /** Elevation interval in absolute common space, used to order WebGPU depth writes. */
  heightRange: [number, number] = [0, 1];

  protected fbo?: Framebuffer;
  protected device: Device;
  /** Last rendered layers */
  private layers: Layer[] = [];
  /** Last layer.getBounds() */
  private layersBounds: ([number[], number[]] | null)[] = [];
  private lastViewport: Viewport | null = null;

  static isSupported(device: Device): boolean {
    return device.type === 'webgpu' || device.isTextureFormatRenderable('rgba32float');
  }

  constructor(device: Device) {
    this.device = device;
  }

  /** Returns the height map framebuffer for read/write access.
   * Returns null when the texture is invalid.
   */
  getRenderFramebuffer(): Framebuffer | null {
    if (!this.renderViewport) {
      return null;
    }
    if (!this.fbo) {
      this.fbo = createRenderTarget(this.device, {
        id: 'height-map',
        float: this.device.type !== 'webgpu',
        interpolate: this.device.type === 'webgl' && this.device.features.has('float32-filterable'),
        depth: this.device.type === 'webgpu'
      });
    }
    return this.fbo;
  }

  /** Called every render cycle to check if the framebuffer needs update */
  shouldUpdate({layers, viewport}: {layers: Layer[]; viewport: Viewport}): boolean {
    const layersChanged =
      layers.length !== this.layers.length ||
      layers.some(
        (layer, i) =>
          // Layer instance is updated
          // Layer props might have changed
          // Undetermined props could have an effect on the output geometry of a terrain source,
          // for example getElevation+updateTriggers, elevationScale, modelMatrix
          layer !== this.layers[i] ||
          // Some prop is in transition
          layer.props.transitions ||
          // Layer's geometry bounds have changed
          layer.getBounds() !== this.layersBounds[i]
      );

    if (layersChanged) {
      // Recalculate cached bounds in absolute Mercator common space
      this.layers = layers;
      this.layersBounds = layers.map(layer => layer.getBounds());
      const referenceViewport = getMercatorReferenceViewport(viewport);
      const tiles: Bounds[] = [];
      this.terrainBounds = joinLayerBounds(layers, referenceViewport, tiles);
      this.tileBounds?.destroy();
      this.tileBounds = null;
      if (this.terrainBounds && tiles.length > 1) {
        const [x, y] = this.terrainBounds;
        const data = new Float32Array(tiles.length * 4);
        for (const [i, [left, bottom, right, top]] of tiles.entries()) {
          data.set([left - x, bottom - y, right - x, top - y], i * 4);
        }
        this.tileBounds = createFloatParameterTexture(this.device, {
          data,
          width: 2,
          height: tiles.length
        });
      }
      if (this.device.type === 'webgpu') {
        let minHeight = 0;
        let maxHeight = 0;
        for (const layer of layers) {
          const bounds = layer.getBounds();
          if (!bounds) continue;
          const options = layer.state.preproject
            ? {
                viewport: referenceViewport,
                autoOffset: false,
                sourceCrs: layer.state.packedCrs!,
                coordinateOrigin: [0, 0, 0] as [number, number, number],
                modelMatrix: null
              }
            : {viewport: referenceViewport, autoOffset: false};
          // Include every corner: model matrices may rotate the terrain mesh.
          for (let corner = 0; corner < 8; corner++) {
            const position = [0, 1, 2].map(axis => bounds[(corner >> axis) & 1][axis] || 0);
            const height = layer.projectPosition(position, options)[2];
            minHeight = Math.min(minHeight, height);
            maxHeight = Math.max(maxHeight, height);
          }
        }
        const padding = Math.max((maxHeight - minHeight) * 0.01, 0.001);
        this.heightRange = [minHeight - padding, maxHeight + padding];
      }
    }

    const viewportChanged = !this.lastViewport || !viewport.equals(this.lastViewport);

    if (!this.terrainBounds) {
      this.renderViewport = null;
    } else if (layersChanged || viewportChanged) {
      // On GlobeView, viewport bounds are sphere cartesian — skip intersection
      const bounds =
        viewport instanceof GlobeViewport
          ? this.terrainBounds
          : getRenderBounds(this.terrainBounds, viewport);
      if (bounds[2] <= bounds[0] || bounds[3] <= bounds[1]) {
        this.renderViewport = null;
        return false;
      }

      this.bounds = bounds;
      this.lastViewport = viewport;

      const scale = viewport.scale;
      const pixelWidth = (bounds[2] - bounds[0]) * scale;
      const pixelHeight = (bounds[3] - bounds[1]) * scale;

      // Use Mercator center — viewport.center on GlobeView is sphere cartesian
      const centerMerc = viewport.isGeospatial
        ? lngLatToMercatorCommon([
            (viewport as {longitude?: number}).longitude ?? 0,
            (viewport as {latitude?: number}).latitude ?? 0
          ])
        : [viewport.center[0], viewport.center[1]];

      this.renderViewport =
        pixelWidth > 0 || pixelHeight > 0
          ? makeViewport({
              // It's not important whether the geometry is visible in this viewport, because
              // vertices will not use the standard project_to_clipspace in the DRAW_TO_HEIGHT_MAP shader
              // However the viewport must have the same center and zoom as the screen viewport
              // So that projection uniforms used for calculating z are the same
              bounds: [centerMerc[0] - 1, centerMerc[1] - 1, centerMerc[0] + 1, centerMerc[1] + 1],
              zoom: viewport.zoom,
              width: Math.min(pixelWidth, MAP_MAX_SIZE),
              height: Math.min(pixelHeight, MAP_MAX_SIZE),
              viewport
            })
          : null;
      return true;
    }
    return false;
  }

  delete() {
    this.tileBounds?.destroy();
    // The render target owns its texture (see createRenderTarget)
    this.fbo?.destroy();
  }
}
