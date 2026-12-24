// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Texture} from '@luma.gl/core';
import {Geometry} from '@luma.gl/engine';
import {
  Layer,
  color,
  picking,
  UpdateParameters,
  Color,
  _GPUVectorModel as GPUVectorModel
} from '@deck.gl/core';
import {createColorRangeTexture, updateColorRangeTexture} from '../common/utils/color-utils';
import source from './screen-grid-cell-layer.wgsl';
import vs from './screen-grid-layer-vertex.glsl';
import fs from './screen-grid-layer-fragment.glsl';
import {ScreenGridProps, screenGridUniforms} from './screen-grid-layer-uniforms';
import type {ScaleType} from '../common/types';

/** Proprties added by ScreenGridCellLayer. */
export type _ScreenGridCellLayerProps = {
  cellSizePixels: number;
  cellMarginPixels: number;
  colorScaleType: ScaleType;
  colorDomain: () => [number, number];
  colorRange?: Color[];
};

export default class ScreenGridCellLayer<ExtraPropsT extends {} = {}> extends Layer<
  ExtraPropsT &
    Required<_ScreenGridCellLayerProps> & {
      /** Whether plain-array palette entries are normalized. */
      normalizedColorRange?: boolean;
      /** Whether the bins and weights can be drawn. */
      isDrawable?: () => boolean;
    }
> {
  static layerName = 'ScreenGridCellLayer';

  state!: {
    model?: GPUVectorModel;
    colorTexture: Texture;
  };

  getShaders() {
    return super.getShaders({source, vs, fs, modules: [color, picking, screenGridUniforms]});
  }

  initializeState() {
    this.getAttributeManager()!.addInstanced({
      instancePositions: {
        size: 2,
        type: 'float32',
        accessor: 'getBin'
      },
      instanceWeights: {
        size: 1,
        type: 'float32',
        accessor: 'getWeight'
      }
    });

    this.state.model = this._getModel();
  }

  updateState(params: UpdateParameters<this>) {
    super.updateState(params);

    const {props, oldProps, changeFlags} = params;
    const model = this.state.model!;

    if (
      oldProps.colorRange !== props.colorRange ||
      oldProps.normalizedColorRange !== props.normalizedColorRange
    ) {
      this.state.colorTexture?.destroy();
      this.state.colorTexture = createColorRangeTexture(
        this.context.device,
        props.colorRange,
        props.colorScaleType,
        props.normalizedColorRange
      );
      const screenGridProps: Partial<ScreenGridProps> = {colorRange: this.state.colorTexture};
      model.shaderInputs.setProps({screenGrid: screenGridProps});
    } else if (oldProps.colorScaleType !== props.colorScaleType) {
      updateColorRangeTexture(this.state.colorTexture, props.colorScaleType);
    }

    if (
      oldProps.cellMarginPixels !== props.cellMarginPixels ||
      oldProps.cellSizePixels !== props.cellSizePixels ||
      changeFlags.viewportChanged
    ) {
      const {width, height} = this.context.viewport;
      const {cellSizePixels: gridSize, cellMarginPixels} = this.props;
      const cellSize = Math.max(gridSize - cellMarginPixels, 0);

      const screenGridProps: Partial<ScreenGridProps> = {
        gridSizeClipspace: [(gridSize / width) * 2, (gridSize / height) * 2],
        cellSizeClipspace: [(cellSize / width) * 2, (cellSize / height) * 2]
      };
      model.shaderInputs.setProps({screenGrid: screenGridProps});
    }
  }

  finalizeState(context) {
    super.finalizeState(context);

    this.state.colorTexture?.destroy();
  }

  draw(opts) {
    if (this.props.isDrawable?.() === false) return;
    const colorDomain = this.props.colorDomain();
    const model = this.state.model!;

    const screenGridProps: Partial<ScreenGridProps> = {colorDomain};
    model.shaderInputs.setProps({screenGrid: screenGridProps});
    model.draw(this.context.renderPass, this.getModelDrawOptions(model, opts));
  }

  // Private Methods

  _getModel(): GPUVectorModel {
    return new GPUVectorModel(this.context.device, {
      ...this.getShaders(),
      id: this.props.id,
      bufferLayout: this.getAttributeManager()!.getBufferLayouts(),
      geometry: new Geometry({
        topology: 'triangle-strip',
        attributes: {
          positions: {
            value: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
            size: 2
          }
        }
      }),
      isInstanced: true
    });
  }
}
