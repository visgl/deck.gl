// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Layer, Viewport, Effect, EffectContext, PreRenderOptions, log} from '@deck.gl/core';
import type {Texture} from '@luma.gl/core';
import {equals} from '@math.gl/core/matrix';
import MaskPass from './mask-pass';
import {
  joinLayerBounds,
  getRenderBounds,
  makeViewport,
  getFlatReferenceViewport,
  getFlatCommonBounds,
  isCustomProjectionViewport,
  Bounds
} from '../utils/projection-utils';
// import {debugFBO} from '../utils/debug';

type Mask = {
  /** The channel index */
  index: 0 | 1 | 2 | 3;
  /** Mask viewport bounds: WGS84 for geospatial views, local coordinates otherwise. */
  bounds: Bounds;
  /** Flat common bounds of the mask viewport. Set only in a custom projection. */
  commonBounds?: Bounds;
};

type Channel = {
  id: string;
  index: 0 | 1 | 2 | 3;
  layers: Layer[];
  bounds: Bounds | null;
  maskBounds: Bounds;
  maskCommonBounds?: Bounds;
  layerBounds: Bounds[];
};

export type MaskPreRenderStats = {
  didRender: boolean;
};

// Class to manage mask effect
export default class MaskEffect implements Effect {
  id = 'mask-effect';
  props = null;
  useInPicking = true;
  order = 0;

  private dummyMaskMap?: Texture;
  private channels: (Channel | null)[] = [];
  private masks: Record<string, Mask> | null = null;
  private maskPass?: MaskPass;
  private maskMap?: Texture;
  private lastViewport?: Viewport;
  /** The owning Deck, to read the app's `layerFilter` when the masks are drawn. */
  private context?: EffectContext;

  setup(context: EffectContext) {
    this.context = context;
    const {device} = context;
    this.dummyMaskMap = device.createTexture({
      width: 1,
      height: 1
    });

    this.maskPass = new MaskPass(device, {id: 'default-mask'});
    this.maskMap = this.maskPass.maskMap;
  }

  preRender({
    layers,
    viewports,
    onViewportActive,
    views,
    effects,
    isPicking
  }: PreRenderOptions): MaskPreRenderStats {
    let didRender = false;

    if (isPicking) {
      // Do not update on picking pass
      return {didRender};
    }

    const maskLayers = layers.filter(l => l.props.visible && l.props.operation.includes('mask'));
    if (maskLayers.length === 0) {
      const removedMasks = this.masks !== null;
      this.masks = null;
      this.channels.length = 0;
      this._updateMaskedAggregations(layers, removedMasks);
      return {didRender};
    }
    const previousMasks = this.masks;
    this.masks = {};

    // Map layers to channels
    const channelMap = this._sortMaskChannels(maskLayers);
    // TODO - support multiple views
    const viewport = viewports[0];
    const viewportChanged = !this.lastViewport || !this.lastViewport.equals(viewport);

    // A mask channel holds all mask layers of a group. Do not use the layerFilter of this draw:
    // an interleaved overlay draws each map slot with a filter for that slot only, and the mask
    // is drawn again only when it or the viewport changes. The app's own layerFilter still applies.
    const layerFilter = this.context?.deck?.props.layerFilter ?? null;

    for (const maskId in channelMap) {
      const result = this._renderChannel(channelMap[maskId], {
        layerFilter,
        onViewportActive,
        views,
        effects,
        viewport,
        viewportChanged
      });
      didRender ||= result;
    }

    const channelRemoved =
      previousMasks && Object.keys(previousMasks).some(id => !this.masks?.[id]);
    this._updateMaskedAggregations(layers, didRender || Boolean(channelRemoved));
    return {didRender};
  }

  /** Refreshes aggregations after the mask texture for this frame is available. */
  private _updateMaskedAggregations(layers: Layer[], maskChanged: boolean): void {
    const props = this.getShaderModuleProps();
    for (const layer of layers) {
      const aggregation = layer as Layer & {
        _updateAggregationMask?: (props: Record<string, unknown>, maskChanged: boolean) => void;
      };
      aggregation._updateAggregationMask?.(props.mask, maskChanged);
    }
  }

  /* eslint-disable-next-line complexity */
  private _renderChannel(
    channelInfo: Channel,
    {
      layerFilter,
      onViewportActive,
      views,
      effects,
      viewport,
      viewportChanged
    }: {
      layerFilter: PreRenderOptions['layerFilter'];
      onViewportActive: PreRenderOptions['onViewportActive'];
      views: PreRenderOptions['views'];
      effects: PreRenderOptions['effects'];
      viewport: Viewport;
      viewportChanged: boolean;
    }
  ): boolean {
    let didRender = false;
    const oldChannelInfo = this.channels[channelInfo.index];
    if (!oldChannelInfo) {
      return didRender;
    }

    const maskChanged =
      // If a channel is new
      channelInfo === oldChannelInfo ||
      // If sublayers have changed
      channelInfo.layers.length !== oldChannelInfo.layers.length ||
      channelInfo.layers.some(
        (layer, i) =>
          // Layer instance is updated
          // Layer props might have changed
          // Undetermined props could have an effect on the output geometry of a mask layer,
          // for example getRadius+updateTriggers, radiusScale, modelMatrix
          layer !== oldChannelInfo.layers[i] ||
          // Some prop is in transition
          layer.props.transitions
      ) ||
      // If a sublayer's positions have been updated, the cached bounds will change shallowly
      channelInfo.layerBounds.some((b, i) => b !== oldChannelInfo.layerBounds[i]);

    channelInfo.bounds = oldChannelInfo.bounds;
    channelInfo.maskBounds = oldChannelInfo.maskBounds;
    channelInfo.maskCommonBounds = oldChannelInfo.maskCommonBounds;
    this.channels[channelInfo.index] = channelInfo;

    if (maskChanged || viewportChanged) {
      // Recalculate mask bounds
      this.lastViewport = viewport;

      // The mask texture is rendered flat (the target CRS in a custom projection, else absolute
      // Mercator for geospatial views); layers read it back through projectToFlatCommon /
      // project_common_position_to_flat, not the active viewport.
      const layerBounds = joinLayerBounds(channelInfo.layers, getFlatReferenceViewport(viewport));
      channelInfo.bounds = layerBounds && getRenderBounds(layerBounds, viewport);

      if (maskChanged || !equals(channelInfo.bounds, oldChannelInfo.bounds)) {
        // Rerender mask FBO
        const {maskPass, maskMap} = this;

        const maskViewport =
          layerBounds &&
          makeViewport({
            bounds: channelInfo.bounds!,
            viewport,
            width: maskMap!.width,
            height: maskMap!.height,
            border: 1
          });

        channelInfo.maskBounds = maskViewport ? maskViewport.getBounds() : [0, 0, 1, 1];
        // A target CRS rectangle has no WGS84 rectangle: keep its common bounds
        channelInfo.maskCommonBounds =
          maskViewport && isCustomProjectionViewport(maskViewport)
            ? getFlatCommonBounds(maskViewport)
            : undefined;

        // @ts-ignore (2532) This method is only called from preRender where maskPass is defined
        maskPass.render({
          pass: 'mask',
          channel: channelInfo.index,
          layers: channelInfo.layers,
          layerFilter,
          viewports: maskViewport ? [maskViewport] : [],
          onViewportActive,
          views,
          effects,
          shaderModuleProps: {
            // Mask writers must not bind the attachment they are rendering into.
            mask: {maskMap: this.dummyMaskMap, maskChannels: null},
            project: {
              devicePixelRatio: 1
            }
          }
        });

        didRender = true;
      }
    }

    // @ts-ignore (2532) This method is only called from preRender where masks is defined
    this.masks[channelInfo.id] = {
      index: channelInfo.index,
      bounds: channelInfo.maskBounds,
      commonBounds: channelInfo.maskCommonBounds
    };

    return didRender;
  }

  /**
   * Find a channel to render each mask into
   * If a maskId already exists, diff and update the existing channel
   * Otherwise replace a removed mask
   * Otherwise create a new channel
   * Returns a map from mask layer id to channel info
   */
  private _sortMaskChannels(maskLayers: Layer[]): Record<string, Channel> {
    const channelMap = {};
    let channelCount = 0;
    for (const layer of maskLayers) {
      const {id} = layer.root;
      let channelInfo = channelMap[id];
      if (!channelInfo) {
        if (++channelCount > 4) {
          log.warn('Too many mask layers. The max supported is 4')();
          continue; // eslint-disable-line no-continue
        }
        channelInfo = {
          id,
          index: this.channels.findIndex(c => c?.id === id),
          layers: [],
          layerBounds: []
        };
        channelMap[id] = channelInfo;
      }
      channelInfo.layers.push(layer);
      channelInfo.layerBounds.push(layer.getBounds());
    }

    for (let i = 0; i < 4; i++) {
      const channelInfo = this.channels[i];
      if (!channelInfo || !(channelInfo.id in channelMap)) {
        // The mask id at this channel no longer exists
        this.channels[i] = null;
      }
    }

    for (const maskId in channelMap) {
      const channelInfo = channelMap[maskId];

      if (channelInfo.index < 0) {
        channelInfo.index = this.channels.findIndex(c => !c);
        this.channels[channelInfo.index] = channelInfo;
      }
    }
    return channelMap;
  }

  getShaderModuleProps(): {
    mask: {
      maskMap: Texture;
      maskChannels: Record<string, Mask> | null;
    };
  } {
    return {
      mask: {
        maskMap: this.masks ? this.maskMap! : this.dummyMaskMap!,
        maskChannels: this.masks
      }
    };
  }

  cleanup(): void {
    if (this.dummyMaskMap) {
      this.dummyMaskMap.destroy();
      this.dummyMaskMap = undefined;
    }

    if (this.maskPass) {
      this.maskPass.delete();
      this.maskPass = undefined;
      this.maskMap = undefined;
    }

    this.lastViewport = undefined;
    this.masks = null;
    this.channels.length = 0;
  }
}
