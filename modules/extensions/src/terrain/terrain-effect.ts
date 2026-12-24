// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Texture} from '@luma.gl/core';
import {log} from '@deck.gl/core';

import {terrainPlugin, TerrainModuleProps} from './shader-module';
import {TerrainCover} from './terrain-cover';
import {TerrainPass} from './terrain-pass';
import {TerrainPickingPass, TerrainPickingPassRenderOptions} from './terrain-picking-pass';
import {HeightMapBuilder} from './height-map-builder';

import type {
  Effect,
  EffectContext,
  PreRenderOptions,
  Layer,
  LayerExtension,
  Viewport
} from '@deck.gl/core';

/** Terrain decisions from a single color pick, reused when reading its depth. */
type TerrainPickingStats = {
  /** Layers rendered into the terrain cover for this query. */
  drapeLayers: Layer[];
  /** Whether the picked viewport was rendered with terrain. */
  hasTerrain: boolean;
};

/** Class to manage terrain effect */
export class TerrainEffect implements Effect {
  id = 'terrain-effect';
  props = null;
  useInPicking = true;

  /** true if picking in the current pass */
  private isPicking: boolean = false;
  /** Surface availability captured by the color pick that requested this depth pass. */
  private depthHasTerrain = false;
  /** Interleaved maps and view-state changes recreate viewports but preserve view IDs. */
  private terrainViewIds = new Set<string>();
  /** true if should use in the current pass */
  private isDrapingEnabled: boolean = false;
  /** An empty texture as placeholder */
  private dummyHeightMap?: Texture;
  /** A texture encoding the ground elevation, updated once per redraw. Used by layers with offset mode */
  private heightMap?: HeightMapBuilder;
  /** Supplies the application's view filter before basemap group filtering. */
  private deck!: EffectContext['deck'];
  private terrainPass!: TerrainPass;
  private terrainPickingPass!: TerrainPickingPass;
  /** One texture for each primitive terrain layer, into which the draped layers render */
  private terrainCovers: Map<string, TerrainCover> = new Map();

  setup({device, deck}: EffectContext) {
    this.deck = deck;
    this.dummyHeightMap = device.createTexture({
      width: 1,
      height: 1,
      data: new Uint8Array([0, 0, 0, 0])
    });

    this.terrainPass = new TerrainPass(device, {id: 'terrain'});
    this.terrainPickingPass = new TerrainPickingPass(device, {id: 'terrain-picking'});

    if (HeightMapBuilder.isSupported(device)) {
      this.heightMap = new HeightMapBuilder(device);
    } else {
      log.warn('Terrain offset mode is not supported by this browser')();
    }

    deck._addDefaultShaderPlugin(terrainPlugin);
  }

  /** Prepare the terrain targets and report which layers were draped for this pick. */
  preRender(opts: PreRenderOptions): TerrainPickingStats | void {
    // @ts-expect-error pickZ only defined in picking pass
    if (opts.pickZ) {
      // A redraw or another canvas may have rendered during the async color read.
      const pick: TerrainPickingStats | undefined = opts.preRenderStats?.[this.id];
      this.isPicking = true;
      this.isDrapingEnabled = false;
      this.depthHasTerrain = Boolean(pick?.hasTerrain);
      return;
    }

    const {viewports} = opts;
    const isPicking = opts.pass.startsWith('picking');
    this.isPicking = isPicking;
    this.isDrapingEnabled = true;

    let viewport = viewports[0];
    let layers: Layer[] = [];
    let terrainLayers: Layer[] = [];
    if (isPicking) {
      // Picking filters restrict hits. The screen pass determines the surface.
      layers = this.terrainPickingPass.getRenderableLayers(
        viewport,
        opts as TerrainPickingPassRenderOptions
      );
      terrainLayers = layers.filter(layer => layer.props.operation.includes('terrain'));
    } else {
      // Mapbox and MapLibre split one view into layer groups. Build the offscreen
      // inputs from the whole visible scene, even when the surface draws first.
      if (opts.clearCanvas === false && opts.clearStack !== undefined) {
        opts = {...opts, layerFilter: this.deck.props?.layerFilter ?? undefined};
      }
      if (opts.views) {
        for (const id of this.terrainViewIds) {
          if (!Object.hasOwn(opts.views, id)) this.terrainViewIds.delete(id);
        }
      }
      for (const view of viewports) {
        const visibleLayers = this.terrainPass.getRenderableLayers(view, opts);
        const surfaces = visibleLayers.filter(layer => layer.props.operation.includes('terrain'));
        if (surfaces.length) {
          this.terrainViewIds.add(view.id);
          // The shared targets use the first view with a surface, even if a flat view draws first.
          if (!terrainLayers.length) {
            viewport = view;
            layers = visibleLayers;
            terrainLayers = surfaces;
          }
        } else if (opts.clearCanvas !== false || opts.clearStack !== undefined) {
          // A final basemap pass may draw only layers outside the interleaved groups.
          this.terrainViewIds.delete(view.id);
        }
      }
    }

    const hasTerrain = this.terrainViewIds.has(viewport.id);
    if (terrainLayers.length === 0 || !hasTerrain) {
      if (isPicking) return {drapeLayers: [], hasTerrain};
      // A view filter can hide terrain for just one canvas. Only release the shared
      // targets when no visible terrain primitive remains in the whole scene.
      if (
        !opts.layers.some(
          layer =>
            !layer.isComposite && layer.props.visible && layer.props.operation.includes('terrain')
        )
      ) {
        this._releaseTerrainTargets();
      }
      return;
    }

    if (!isPicking) {
      const offsetLayers = layers.filter(l => getTerrainDrawMode(l) === 'offset');
      if (offsetLayers.length > 0) {
        this._updateHeightMap(terrainLayers, viewport, opts);
      }
    }

    const drapeLayers = layers.filter(l => getTerrainDrawMode(l) === 'drape');
    // Filter out the terrain effect itself to avoid feedback loops when rendering terrain covers
    // (the terrain cover FBO would be both read and written to). Other effects like MaskEffect
    // need to be passed through so they can apply to draped layers.
    const nonTerrainEffects = opts.effects?.filter(e => e !== this);
    this._updateTerrainCovers(terrainLayers, drapeLayers, viewport, {
      ...opts,
      effects: nonTerrainEffects
    });
    if (isPicking) return {drapeLayers, hasTerrain};
  }

  getShaderModuleProps(
    layer: Layer,
    otherShaderModuleProps: Record<string, any>
  ): {terrain: Partial<TerrainModuleProps>} {
    // Mask layers need the terrain_map binding satisfied but shouldn't use terrain features
    if (layer.props.operation.includes('mask')) {
      return {
        terrain: {
          dummyHeightMap: this.dummyHeightMap!
        }
      };
    }

    const hasTerrain = this.isDrapingEnabled
      ? this.terrainViewIds.has(otherShaderModuleProps.project.viewport.id)
      : this.depthHasTerrain;
    const terrainDrawMode = getTerrainDrawMode(layer);
    const terrainCover =
      this.isDrapingEnabled && hasTerrain ? (this.terrainCovers.get(layer.id) ?? null) : null;

    // Communicate cover FBO availability to getLayerParameters for blend factor selection
    if (this.isPicking && layer.props.operation.includes('terrain')) {
      layer.state._hasPickingCover = Boolean(terrainCover?.getPickingFramebuffer());
    }

    return {
      terrain: {
        project: otherShaderModuleProps.project,
        isPicking: this.isPicking,
        heightMap: this.heightMap?.getRenderFramebuffer()?.colorAttachments[0].texture || null,
        heightMapBounds: this.heightMap?.bounds,
        dummyHeightMap: this.dummyHeightMap!,
        terrainCover,
        useTerrainHeightMap: hasTerrain && terrainDrawMode === 'offset',
        terrainSkipRender:
          (hasTerrain && terrainDrawMode === 'drape') || !layer.props.operation.includes('draw')
      }
    };
  }

  cleanup({deck}: EffectContext): void {
    this.terrainPass.cleanup();
    this.terrainPickingPass.cleanup();

    if (this.dummyHeightMap) {
      this.dummyHeightMap.destroy();
      this.dummyHeightMap = undefined;
    }

    this._releaseTerrainTargets();
    this.heightMap = undefined;

    deck._removeDefaultShaderPlugin(terrainPlugin);
  }

  /** Release the height map and covers when terrain leaves the scene. */
  private _releaseTerrainTargets(): void {
    this.terrainViewIds.clear();
    this.heightMap?.reset();
    for (const terrainCover of this.terrainCovers.values()) {
      terrainCover.delete();
    }
    this.terrainCovers.clear();
  }

  private _updateHeightMap(terrainLayers: Layer[], viewport: Viewport, opts: PreRenderOptions) {
    if (!this.heightMap) {
      // Not supported
      return;
    }

    const shouldUpdate = this.heightMap.shouldUpdate({layers: terrainLayers, viewport});
    if (!shouldUpdate) {
      return;
    }

    this.terrainPass.renderHeightMap(this.heightMap, {
      ...opts,
      layers: terrainLayers,
      shaderModuleProps: {
        terrain: {
          heightMapBounds: this.heightMap.bounds,
          heightMapRange: this.heightMap.heightRange,
          dummyHeightMap: this.dummyHeightMap,
          drawToTerrainHeightMap: true
        },
        project: {
          devicePixelRatio: 1
        }
      }
    });
  }

  private _updateTerrainCovers(
    terrainLayers: Layer[],
    drapeLayers: Layer[],
    viewport: Viewport,
    opts: PreRenderOptions
  ) {
    // Mark a terrain cover as dirty if one of the drape layers needs redraw
    const layerNeedsRedraw: Record<string, boolean> = {};
    for (const layer of drapeLayers) {
      if (layer.state.terrainCoverNeedsRedraw) {
        layerNeedsRedraw[layer.id] = true;
        layer.state.terrainCoverNeedsRedraw = false;
      }
    }
    for (const terrainCover of this.terrainCovers.values()) {
      terrainCover.isDirty = terrainCover.isDirty || terrainCover.shouldUpdate({layerNeedsRedraw});
    }

    for (const layer of terrainLayers) {
      this._updateTerrainCover(layer, drapeLayers, viewport, opts);
    }

    if (!this.isPicking) {
      this._pruneTerrainCovers();
    }
  }

  private _updateTerrainCover(
    terrainLayer: Layer,
    drapeLayers: Layer[],
    viewport: Viewport,
    opts: PreRenderOptions
  ) {
    const renderPass = this.isPicking ? this.terrainPickingPass : this.terrainPass;
    let terrainCover = this.terrainCovers.get(terrainLayer.id);
    if (!terrainCover) {
      terrainCover = new TerrainCover(terrainLayer);
      this.terrainCovers.set(terrainLayer.id, terrainCover);
    }
    try {
      const isDirty = terrainCover.shouldUpdate({
        targetLayer: terrainLayer,
        viewport,
        layers: drapeLayers
      });
      if (this.isPicking || terrainCover.isDirty || isDirty) {
        renderPass.renderTerrainCover(terrainCover, {
          ...opts,
          layers: drapeLayers,
          shaderModuleProps: {
            terrain: {
              dummyHeightMap: this.dummyHeightMap,
              terrainSkipRender: false
            },
            project: {
              devicePixelRatio: 1
            }
          }
        });

        if (!this.isPicking) {
          // IsDirty refers to the normal fbo, not the picking fbo.
          // Only mark it as not dirty if the normal fbo was updated.
          terrainCover.isDirty = false;
        }
      }
    } catch (err) {
      terrainLayer.raiseError(err as Error, `Error rendering terrain cover ${terrainCover.id}`);
    }
  }

  private _pruneTerrainCovers() {
    /** Prune the cache, remove textures for layers that have been removed */
    const idsToRemove: string[] = [];
    for (const [id, terrainCover] of this.terrainCovers) {
      if (!terrainCover.isActive) {
        terrainCover.delete();
        idsToRemove.push(id);
      }
    }
    for (const id of idsToRemove) {
      this.terrainCovers.delete(id);
    }
  }
}

/** Ignore stale draw modes left on a live layer after its terrain extension is removed. */
function getTerrainDrawMode(layer: Layer): 'drape' | 'offset' | undefined {
  if (
    layer.state.terrainDrawMode &&
    layer.props.extensions.some(
      extension =>
        (extension.constructor as typeof LayerExtension).extensionName === 'TerrainExtension'
    )
  ) {
    return layer.state.terrainDrawMode as 'drape' | 'offset' | undefined;
  }
}
