// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Layer, project32, picking, _GPUVectorModel as GPUVectorModel} from '@deck.gl/core';
import {Geometry} from '@luma.gl/engine';

import vs from './bezier-curve-layer-vertex.glsl';
import fs from './bezier-curve-layer-fragment.glsl';
import {bezierUniforms} from './bezier-curve-layer-uniforms';

/** Number of line segments that approximate each curve. */
const NUM_SEGMENTS = 40;
/** Color used when `getColor` is not supplied. */
const DEFAULT_COLOR = [0, 0, 0, 255];

/** Default props of {@link BezierCurveLayer}. */
const defaultProps = {
  strokeWidth: {type: 'number', min: 0, value: 1},
  getSourcePosition: {type: 'accessor', value: x => x.sourcePosition},
  getTargetPosition: {type: 'accessor', value: x => x.targetPosition},
  getControlPoint: {type: 'accessor', value: x => x.controlPoint},
  getColor: {type: 'accessor', value: DEFAULT_COLOR}
};

/** Renders quadratic bezier curves with one control point as screen-space strokes. */
export default class BezierCurveLayer extends Layer {
  /** Returns the layer shaders and the modules they use. */
  getShaders() {
    return super.getShaders({vs, fs, modules: [project32, picking, bezierUniforms]});
  }

  /** Declares the per-curve attributes. */
  initializeState() {
    const attributeManager = this.getAttributeManager();

    attributeManager.addInstanced({
      instanceSourcePositions: {
        size: 3,
        transition: true,
        accessor: 'getSourcePosition'
      },
      instanceTargetPositions: {
        size: 3,
        transition: true,
        accessor: 'getTargetPosition'
      },
      instanceControlPoints: {
        size: 3,
        transition: false,
        accessor: 'getControlPoint'
      },
      instanceColors: {
        size: 4,
        type: 'unorm8',
        transition: true,
        accessor: 'getColor',
        defaultValue: DEFAULT_COLOR
      }
    });
  }

  /** Rebuilds the model when extensions change. */
  updateState(params) {
    super.updateState(params);

    if (params.changeFlags.extensionsChanged) {
      this.state.model?.destroy();
      this.state.model = this._getModel();
      this.getAttributeManager().invalidateAll();
    }
  }

  /** Draws all curves in one instanced draw call. */
  draw() {
    const {model} = this.state;
    model.shaderInputs.setProps({
      bezier: {numSegments: NUM_SEGMENTS, strokeWidth: this.props.strokeWidth}
    });
    model.draw(this.context.renderPass);
  }

  /** Creates the instanced model whose geometry is a strip along the curve parameter. */
  _getModel() {
    /*
     *  (0, -1)-------------_(1, -1)
     *       |          _,-"  |
     *       o      _,-"      o
     *       |  _,-"          |
     *   (0, 1)"-------------(1, 1)
     */
    const positions = [];
    for (let i = 0; i <= NUM_SEGMENTS; i++) {
      positions.push(i, -1, 0, i, 1, 0);
    }

    return new GPUVectorModel(this.context.device, {
      ...this.getShaders(),
      id: this.props.id,
      bufferLayout: this.getAttributeManager().getBufferLayouts(),
      geometry: new Geometry({
        topology: 'triangle-strip',
        attributes: {positions: {size: 3, value: new Float32Array(positions)}}
      }),
      isInstanced: true
    });
  }
}

BezierCurveLayer.layerName = 'BezierCurveLayer';
BezierCurveLayer.defaultProps = defaultProps;
