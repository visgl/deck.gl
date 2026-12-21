// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {ExternalHeightMap} from './external-height-map';
import {getExternalTerrain} from './external-terrain';
import {TerrainPickingSurface} from './terrain-picking-surface';
import {makeViewport} from '../utils/projection-utils';

import type {Device, Texture} from '@luma.gl/core';
import type {Deck, Layer, PreRenderOptions, Viewport} from '@deck.gl/core';
import type {ExternalTerrain, ExternalTerrainDrapeRenderer} from './external-terrain';
import type {HeightMapBuilder} from './height-map-builder';
import type {TerrainModuleProps} from './shader-module';
import type {TerrainPass} from './terrain-pass';
import type {TerrainPickingPass} from './terrain-picking-pass';

/**
 * Pixels around the offset layers covered by a height map of external terrain, which keeps
 * objects on the edge of the layers' bounds, or a single point, inside the height map
 */
const HEIGHT_MAP_PADDING = 32;

/** What the manager shares with the TerrainEffect, which owns and releases it */
export type ExternalTerrainManagerProps = {
  /** The device that draws the terrain and the layers */
  device: Device;
  /** The Deck whose `layerFilter` applies to the draped layers */
  deck: Deck<any>;
  /** The height map that offset layers read, if the device supports it */
  heightMap?: HeightMapBuilder;
  /** An empty texture as placeholder */
  dummyHeightMap: Texture;
  /** Draws the draped layers into a framebuffer of the terrain's renderer */
  terrainPass: TerrainPass;
  /** Draws the picking colors of the draped layers */
  terrainPickingPass: TerrainPickingPass;
};

/**
 * Lets offset and draped layers follow terrain drawn by another renderer, which a terrain layer
 * stands for: draws its elevation into the height map, hands it the draped layers to draw, and draws
 * a surface in its place when picking.
 */
export class ExternalTerrainManager {
  /** Resources shared with the TerrainEffect */
  private props: ExternalTerrainManagerProps;
  /** The terrain that the layers follow */
  private terrain: ExternalTerrain | null = null;
  /** The layer that stands for the terrain, which draws the picking surface */
  private terrainLayerId: string | null = null;
  /** Draws the elevation of the terrain into the height map */
  private externalHeightMap?: ExternalHeightMap;
  /** The `id` of the terrain that the height map holds */
  private heightMapId: string | null = null;
  /**
   * Layers draped over the terrain, with the options to draw them and the `layerFilter` of Deck when
   * they were last drawn
   */
  private drape: {
    layers: Layer[];
    opts: PreRenderOptions;
    viewport: Viewport;
    layerFilter: Deck['props']['layerFilter'];
  } | null = null;
  /** Stands in for the terrain in the picking buffer, once draped layers are pickable */
  private pickingSurface?: TerrainPickingSurface;
  /** What the picking surface draws in the current pass, if anything */
  private pickingSurfaceMode: 'color' | 'depth' | null = null;

  /** The shaders that convert the elevation and draw the picking surface are GLSL only */
  static isSupported(device: Device): boolean {
    return device.type === 'webgl';
  }

  /** Creates a manager that follows no terrain yet. */
  constructor(props: ExternalTerrainManagerProps) {
    this.props = props;
  }

  /** True if the layers follow external terrain */
  get isActive(): boolean {
    return this.terrain !== null;
  }

  /**
   * Follows the external terrain that the terrain layers stand for, unless deck.gl draws one of them.
   * Visible terrain layers take precedence over hidden ones.
   */
  setTerrainLayers(terrainLayers: Layer[]): void {
    const visibleLayers = terrainLayers.filter(layer => layer.props.visible);
    const leadingLayers = visibleLayers.length > 0 ? visibleLayers : terrainLayers;
    const layer = leadingLayers.every(getExternalTerrain) ? leadingLayers[0] : undefined;
    this.terrainLayerId = layer?.id ?? null;
    this._setTerrain(layer ? getExternalTerrain(layer) : null);
  }

  /** Brings the height map and the draped layers up to date before layers draw to the screen. */
  preRender(viewport: Viewport, opts: PreRenderOptions): void {
    this.pickingSurfaceMode = null;
    if (this.terrain) {
      this._updateHeightMap(this.terrain, opts.layers, viewport);
      this._updateDrape(this.terrain, opts, viewport);
    }
  }

  /**
   * Draws the picking colors of the draped layers over the height map's bounds, like a terrain cover,
   * for the surface that the terrain layer draws in its place.
   * `layers` are the ones that the picking pass draws.
   */
  prePick(layers: Layer[], viewport: Viewport, opts: PreRenderOptions): void {
    this.pickingSurfaceMode = null;
    const {device, heightMap, terrainPickingPass, dummyHeightMap} = this.props;
    const drapeLayers = layers.filter(l => l.state.terrainDrawMode === 'drape');
    const bounds = heightMap?.renderViewport ? heightMap.bounds : null;
    const coverViewport =
      bounds && makeViewport({bounds, zoom: Math.ceil(viewport.zoom + 0.5), viewport});
    if (!this.terrain || !drapeLayers.some(l => l.props.pickable) || !bounds || !coverViewport) {
      return;
    }
    this.pickingSurface ??= new TerrainPickingSurface(device);
    this.pickingSurface.setBounds(bounds);
    const framebuffer = this.pickingSurface.getPickingCover(
      coverViewport.width,
      coverViewport.height
    );
    terrainPickingPass.renderPickingCover(framebuffer, coverViewport, {
      ...opts,
      layers: drapeLayers,
      shaderModuleProps: {
        terrain: {
          dummyHeightMap,
          terrainSkipRender: false
        },
        project: {
          devicePixelRatio: 1
        }
      }
    });
    this.pickingSurfaceMode = 'color';
  }

  /** Draws the depth of the surface that the last picking pass drew, to find the picked coordinate. */
  prePickDepth(): void {
    this.pickingSurfaceMode = this.terrain && this.pickingSurface ? 'depth' : null;
  }

  /** Returns the function that draws the picking surface, for the layer that stands for the terrain. */
  getPickingSurfaceRenderer(layer: Layer): TerrainModuleProps['drawPickingSurface'] {
    return this.pickingSurfaceMode && layer.id === this.terrainLayerId
      ? this._drawPickingSurface
      : null;
  }

  /** Lets go of the terrain and releases the GPU resources. */
  delete(): void {
    this._setTerrain(null);
    this.externalHeightMap?.delete();
    this.externalHeightMap = undefined;
    this.pickingSurface?.delete();
    this.pickingSurface = undefined;
  }

  /**
   * Hands the draped layers to new terrain, and takes them back from the previous one.
   * A new object with the same `id` is the same terrain, so it only receives the renderer.
   */
  private _setTerrain(terrain: ExternalTerrain | null): void {
    const previous = this.terrain;
    if (terrain === previous) {
      return;
    }
    this.terrain = terrain;
    if (terrain?.id !== previous?.id) {
      previous?.setDrapeRenderer?.(null);
      this.heightMapId = null;
      this.drape = null;
    }
    terrain?.setDrapeRenderer?.(this._renderDrape);
  }

  /**
   * Asks the terrain for the ground heights under the offset layers and the pickable draped layers
   * when the viewport, the layers or the terrain change: the tiles a host draws depend on its camera.
   * It covers the layers of every `layerFilter`, since a host that draws the layers in groups shares
   * one height map between them.
   */
  private _updateHeightMap(terrain: ExternalTerrain, layers: Layer[], viewport: Viewport): void {
    const {device, heightMap} = this.props;
    const layersOnTerrain = layers.filter(
      l =>
        !l.isComposite &&
        l.props.visible &&
        (l.state.terrainDrawMode === 'offset' ||
          (l.state.terrainDrawMode === 'drape' && l.props.pickable))
    );
    if (!heightMap || layersOnTerrain.length === 0) {
      return;
    }
    const shouldUpdate = heightMap.shouldUpdate({
      layers: layersOnTerrain,
      viewport,
      padding: HEIGHT_MAP_PADDING
    });
    if (!shouldUpdate && terrain.id === this.heightMapId) {
      return;
    }
    const framebuffer = heightMap.getRenderFramebuffer();
    const {renderViewport, bounds} = heightMap;
    if (!framebuffer || !renderViewport || !bounds) {
      return;
    }
    framebuffer.resize({
      width: Math.ceil(renderViewport.width),
      height: Math.ceil(renderViewport.height)
    });
    this.externalHeightMap ??= new ExternalHeightMap(device);
    this.externalHeightMap.render(terrain, framebuffer, bounds);
    this.heightMapId = terrain.id;
  }

  /**
   * Remembers the draped layers for the terrain, and tells it when they, or the `layerFilter` of
   * Deck, change
   */
  private _updateDrape(terrain: ExternalTerrain, opts: PreRenderOptions, viewport: Viewport): void {
    const layers = opts.layers.filter(l => !l.isComposite && l.state.terrainDrawMode === 'drape');
    const previousLayers = this.drape?.layers ?? [];
    const layerFilter = this.props.deck.props.layerFilter ?? null;
    let changed =
      layers.length !== previousLayers.length ||
      layers.some((l, i) => l.id !== previousLayers[i].id) ||
      layerFilter !== (this.drape?.layerFilter ?? null);
    for (const layer of layers) {
      if (layer.state.terrainCoverNeedsRedraw) {
        layer.state.terrainCoverNeedsRedraw = false;
        changed = true;
      }
    }
    this.drape = {layers, opts, viewport, layerFilter};
    if (changed) {
      terrain.onDrapeChange?.(layers);
    }
  }

  /** Draws the draped layers into a framebuffer of the terrain's renderer */
  private _renderDrape: ExternalTerrainDrapeRenderer = ({
    framebuffer,
    bounds,
    layerFilter,
    devicePixelRatio = 1
  }) => {
    const {drape} = this;
    const {deck, terrainPass, dummyHeightMap} = this.props;
    // The host may draw before the next preRender, after layers were updated or removed
    const layers = drape?.layers
      .map(layer => layer.getCurrentLayer())
      .filter(layer => layer !== null);
    if (!drape || !layers?.length) {
      return;
    }
    const width = framebuffer.width / devicePixelRatio;
    const height = framebuffer.height / devicePixelRatio;
    const viewport = makeViewport({
      bounds,
      width,
      height,
      // Given, because makeViewport caps the zoom it derives at 20
      zoom: Math.log2(Math.min(width / (bounds[2] - bounds[0]), height / (bounds[3] - bounds[1]))),
      viewport: drape.viewport
    });
    if (!viewport) {
      return;
    }
    const deckLayerFilter = deck.props.layerFilter;
    terrainPass.renderDrapedLayers(framebuffer, viewport, {
      ...drape.opts,
      views: undefined,
      layers,
      layerFilter: context =>
        (!deckLayerFilter || deckLayerFilter(context)) && (!layerFilter || layerFilter(context)),
      shaderModuleProps: {
        terrain: {
          dummyHeightMap,
          terrainSkipRender: false
        },
        project: {
          devicePixelRatio
        }
      }
    });
  };

  /** Draws the picking surface when the layer that stands for the terrain draws in the picking pass */
  private _drawPickingSurface: NonNullable<TerrainModuleProps['drawPickingSurface']> = ({
    renderPass,
    parameters,
    shaderModuleProps
  }) => {
    const heightMap = this.props.heightMap?.getRenderFramebuffer()?.colorAttachments[0].texture;
    if (heightMap) {
      this.pickingSurface?.draw({
        renderPass,
        parameters,
        project: shaderModuleProps.project,
        heightMap,
        depth: this.pickingSurfaceMode === 'depth'
      });
    }
  };
}
