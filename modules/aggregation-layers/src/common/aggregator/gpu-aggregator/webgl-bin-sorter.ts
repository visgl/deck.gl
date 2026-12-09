// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Model, ModelProps} from '@luma.gl/engine';
import type {WebGLDevice} from '@luma.gl/core/webgl';
import {createRenderTarget} from './utils';

import type {Device, Framebuffer, Texture} from '@luma.gl/core';
import type {WebGLAggregatorProps} from './webgl-aggregator';
import type {AggregationOperation} from '../aggregator';
import {BinSorterProps, binSorterUniforms} from './bin-sorter-uniforms';

const COLOR_CHANNELS = [0x1, 0x2, 0x4, 0x8]; // GPU color mask RED, GREEN, BLUE, ALPHA
const MAX_FLOAT32 = 3e38;
const EMPTY_MASKS = {SUM: 0, MEAN: 0, MIN: 0, MAX: 0, COUNT: 0};

export const TEXTURE_WIDTH = 1024;

/**
 * This class manages the resources for performing the first step of aggregation
 * Sort a list of data points into a number of bins
 */
export class WebGLBinSorter {
  device: Device;
  model: Model;

  /**
   * A packed texture in which each pixel represents a bin.
   * The index of the pixel in the memory layout is the bin index.
   * Alpha value is the count of data points that fall into this bin
   * R,G,B values are the aggregated values of each channel:
   *   - Sum of all data points if operation is 'SUM', or 'MEAN'
   *   - Min of all data points if operation is 'MIN'
   *   - Max of all data points if operation is 'MAX'
   */
  private binsFBO: Framebuffer | null = null;

  constructor(device: Device, props: WebGLAggregatorProps) {
    this.device = device;
    this.model = createModel(device, props);
  }

  get texture(): Texture | null {
    return this.binsFBO ? this.binsFBO.colorAttachments[0].texture : null;
  }

  destroy() {
    this.model.destroy();
    this.binsFBO?.colorAttachments[0].texture.destroy();
    this.binsFBO?.destroy();
  }

  getBinValues(index: number): Float32Array | null {
    if (!this.binsFBO) {
      return null;
    }
    const x = index % TEXTURE_WIDTH;
    const y = Math.floor(index / TEXTURE_WIDTH);
    const buffer = this.device.readPixelsToArrayWebGL(this.binsFBO, {
      sourceX: x,
      sourceY: y,
      sourceWidth: 1,
      sourceHeight: 1
    }).buffer;
    return new Float32Array(buffer);
  }

  setDimensions(binCount: number, binIdRange: [number, number][]) {
    const width = TEXTURE_WIDTH;
    // Framebuffer attachments must have a nonzero extent, even with no bins.
    const height = Math.max(1, Math.ceil(binCount / width));

    // Only destroy existing texture if it is not large enough
    if (!this.binsFBO) {
      this.binsFBO = createRenderTarget(this.device, width, height);
    } else if (this.binsFBO.height < height) {
      this.binsFBO.resize({width, height});
    }

    const binSorterProps: BinSorterProps = {
      binIdRange: [
        binIdRange[0][0],
        binIdRange[0][1],
        binIdRange[1]?.[0] || 0,
        binIdRange[1]?.[1] || 0
      ],
      targetSize: [this.binsFBO.width, this.binsFBO.height]
    };
    this.model.shaderInputs.setProps({binSorter: binSorterProps});
  }

  setModelProps(
    props: Pick<ModelProps, 'vertexCount' | 'uniforms' | 'attributes' | 'constantAttributes'> & {
      shaderModuleProps?: Record<string, any>;
    }
  ) {
    const model = this.model;
    if (props.attributes) {
      model.setAttributes(props.attributes);
    }
    if (props.constantAttributes) {
      model.setConstantAttributes(props.constantAttributes);
    }
    if (props.vertexCount !== undefined) {
      model.setVertexCount(props.vertexCount);
    }
    if (props.shaderModuleProps) {
      model.shaderInputs.setProps(props.shaderModuleProps);
    }
  }

  /** Update aggregation */
  update(
    /** The aggregation operation for each channel. Use null to skip update. */
    operations: (AggregationOperation | null)[]
  ) {
    if (!this.binsFBO) {
      return;
    }
    const masks = getMaskByOperation(operations);
    let sumMask = masks.SUM + masks.MEAN;
    if (masks.COUNT && !sumMask && !masks.MIN && !masks.MAX) {
      // COUNT reads the point count from the alpha channel, which only these passes write
      sumMask = COLOR_CHANNELS[3];
    }
    this._updateBins('SUM', sumMask);
    this._updateBins('MIN', masks.MIN);
    this._updateBins('MAX', masks.MAX);
  }

  /** Recalculate aggregation on the given channels using the given operation */
  private _updateBins(
    operation: AggregationOperation,
    /** GPU bit mask of one or more channels that should be updated */
    colorMask: number
  ) {
    if (colorMask === 0) {
      return;
    }
    colorMask |= COLOR_CHANNELS[3]; // Also renders to the alpha channel (point count)

    const model = this.model;
    const target = this.binsFBO!;

    const initialValue = operation === 'MAX' ? -MAX_FLOAT32 : operation === 'MIN' ? MAX_FLOAT32 : 0;
    // Clearing one operation must preserve channels assigned to other operations.
    (this.device as WebGLDevice).withParametersWebGL(
      {
        colorMask: [
          Boolean(colorMask & 1),
          Boolean(colorMask & 2),
          Boolean(colorMask & 4),
          Boolean(colorMask & 8)
        ]
      },
      () => {
        const renderPass = this.device.beginRenderPass({
          id: `gpu-aggregation-${operation}`,
          framebuffer: target,
          parameters: {
            viewport: [0, 0, target.width, target.height]
          },
          clearColor: [initialValue, initialValue, initialValue, 0],
          clearDepth: false,
          clearStencil: false
        });
        model.draw(renderPass, {
          pipelineParameters: {
            colorMask,
            blend: true,
            blendColorSrcFactor: 'one',
            blendColorDstFactor: 'one',
            blendAlphaSrcFactor: 'one',
            blendAlphaDstFactor: 'one',
            blendColorOperation: operation === 'MAX' ? 'max' : operation === 'MIN' ? 'min' : 'add',
            blendAlphaOperation: 'add'
          }
        });
        renderPass.end();
      }
    );
  }
}

/** Convert a [channel -> operation] map to a [operation -> GPU color mask] map */
function getMaskByOperation(
  operations: (AggregationOperation | null)[]
): Record<AggregationOperation, number> {
  const result: Record<AggregationOperation, number> = {...EMPTY_MASKS};
  for (let channel = 0; channel < operations.length; channel++) {
    const op = operations[channel];
    if (op) {
      result[op] += COLOR_CHANNELS[channel];
    }
  }
  return result;
}

function createModel(device: Device, props: WebGLAggregatorProps): Model {
  let userVs = props.vs;

  if (props.dimensions === 2) {
    // If user provides 2d bin IDs, convert them to 1d indices for data packing
    userVs += /* glsl */ `
void getBin(out int binId) {
  ivec2 binId2;
  getBin(binId2);
  if (binId2.x < binSorter.binIdRange.x || binId2.x >= binSorter.binIdRange.y) {
    binId = -1;
  } else {
    binId = (binId2.y - binSorter.binIdRange.z) * (binSorter.binIdRange.y - binSorter.binIdRange.x) + binId2.x;
  }
}
`;
  }

  const vs = `\
#version 300 es
#define SHADER_NAME gpu-aggregation-sort-bins-vertex

${userVs}

out vec3 v_Value;

void main() {
  int binIndex;
  getBin(binIndex);
  binIndex = binIndex - binSorter.binIdRange.x;
  if (binIndex < 0) {
    gl_Position = vec4(0.);
    return;
  }
  int row = binIndex / binSorter.targetSize.x;
  int col = binIndex - row * binSorter.targetSize.x;
  vec2 position = (vec2(col, row) + 0.5) / vec2(binSorter.targetSize) * 2.0 - 1.0;
  gl_Position = vec4(position, 0.0, 1.0);
  gl_PointSize = 1.0;

#if NUM_CHANNELS == 3
  getValue(v_Value);
#elif NUM_CHANNELS == 2
  getValue(v_Value.xy);
#else
  getValue(v_Value.x);
#endif
}
`;
  const fs = /* glsl */ `\
#version 300 es
#define SHADER_NAME gpu-aggregation-sort-bins-fragment

precision highp float;

in vec3 v_Value;
out vec4 fragColor;

void main() {
  fragColor.xyz = v_Value;

  #ifdef MODULE_GEOMETRY
  geometry.uv = vec2(0.);
  DECKGL_FILTER_COLOR(fragColor, geometry);
  #endif

  fragColor.w = 1.0;
}
`;
  const model = new Model(device, {
    shaderAssembler: props.shaderAssembler,
    plugins: props.plugins,
    bufferLayout: props.bufferLayout,
    modules: [...(props.modules || []), binSorterUniforms],
    defines: {...props.defines, NON_INSTANCED_MODEL: 1, NUM_CHANNELS: props.channelCount},
    isInstanced: false,
    vs,
    fs,
    topology: 'point-list',
    disableWarnings: true
  });
  return model;
}
