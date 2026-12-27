// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {LayerExtension} from '@deck.gl/core';
import {addBrushingAttributes} from './attributes';
import {brushingPlugin, BrushingModuleProps} from './shader-module';

import type {Layer, LayerContext, Accessor} from '@deck.gl/core';

const defaultProps = {
  getBrushingTarget: {type: 'accessor', value: [0, 0]},

  brushingTarget: 'source',
  brushingEnabled: true,
  brushingRadius: 10000
};

export type BrushingExtensionProps<DataT = any> = {
  /**
   * Called to retrieve an arbitrary position for each object that it will be filtered by.
   * Only effective if `brushingTarget` is set to `custom`.
   */
  getBrushingTarget?: Accessor<DataT, Readonly<[number, number]>>;
  /**
   * Enable/disable brushing. If brushing is disabled, all objects are rendered.
   * @default true
   */
  brushingEnabled?: boolean;
  /**
   * The position used to filter each object by.
   */
  brushingTarget?: 'source' | 'target' | 'source_target' | 'custom';
  /** The brushing radius centered at the pointer, in meters. If a data object is within this circle, it is rendered; otherwise it is hidden.
   * @default 10000
   */
  brushingRadius?: number;
};

/** Adds GPU-based data brushing functionalities to layers. It allows the layer to show/hide objects based on the current pointer position. */
export default class BrushingExtension extends LayerExtension {
  static defaultProps = defaultProps;
  static extensionName = 'BrushingExtension';

  getShaders(): any {
    return {
      plugins: [brushingPlugin]
    };
  }

  initializeState(this: Layer<BrushingExtensionProps>, context: LayerContext, extension: this) {
    const attributeManager = this.getAttributeManager();
    if (attributeManager) {
      addBrushingAttributes(attributeManager);
    }

    // Redraw when the pointer position that `draw` reads from the layer context changes
    const onMouseMove = () => {
      const layer = this.getCurrentLayer() as Layer<BrushingExtensionProps> | null;
      // An undefined prop counts as enabled, as in the shader module
      if (layer && layer.props.brushingEnabled !== false) {
        layer.setNeedsRedraw();
      }
    };
    this.state.onMouseMove = onMouseMove;
    context.layerManager.addMousePositionListener(onMouseMove);
  }

  finalizeState(this: Layer<BrushingExtensionProps>, context: LayerContext, extension: this) {
    context.layerManager.removeMousePositionListener(this.state.onMouseMove as () => void);
  }

  draw(this: Layer<BrushingExtensionProps>, params: any, extension: this) {
    const {viewport, mousePosition} = params.context;
    const {brushingEnabled, brushingRadius, brushingTarget} = this.props;
    const brushingProps: BrushingModuleProps = {
      viewport,
      mousePosition,
      brushingEnabled,
      brushingRadius,
      brushingTarget
    };
    this.setShaderModuleProps({brushing: brushingProps});
  }
}
