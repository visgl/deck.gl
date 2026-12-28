// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import type {RenderPass} from '@luma.gl/core';
import {Model} from '@luma.gl/engine';
import {GPUCulledTraceLayer} from '../../../../../test/apps/examples-v10/gpu-graph/culled-trace/gpu-culled-trace-layer';
import {GPUCulledArrowTextLayer} from '../../../../../test/apps/examples-v10/gpu-graph/culled-trace/gpu-culled-arrow-text-layer';

for (const text of [false, true]) {
  test(`${text ? 'text' : 'trace'} forwards scoped options to the indirect draw`, () => {
    const drawCommands = {buffer: {}};
    const renderPass = {} as RenderPass;
    const modelDrawOptions = {pipelineParameters: {depthWriteEnabled: false}};
    const modelDepthDefaults = {
      depthWriteEnabled: true,
      depthBias: -100,
      depthCompare: 'less-equal'
    };
    const draw = vi.spyOn(Model.prototype, 'drawIndirect').mockReturnValue(true);
    const model = Object.create(Model.prototype);
    Object.defineProperty(model, 'device', {value: {type: 'webgpu'}});
    model.setAttributes = vi.fn();
    model.parameters = {depthBias: -8};
    const layer = text
      ? Object.assign(Object.create(GPUCulledArrowTextLayer.prototype), {
          culledDraw: {selectedGlyphRecords: {}, drawCommands}
        })
      : Object.assign(Object.create(GPUCulledTraceLayer.prototype), {
          state: {model, renderUniforms: {write: vi.fn()}},
          props: {drawCommands}
        });
    const opts = {
      renderPass,
      modelDrawOptions,
      modelDepthDefaults,
      shaderModuleProps: null,
      parameters: {},
      uniforms: {},
      context: layer.context
    };
    const render = () =>
      text
        ? (GPUCulledArrowTextLayer.prototype as any).drawTextRenderer.call(
            layer,
            {model, resolvedModel: 'storage-row-indexed'},
            renderPass,
            opts
          )
        : GPUCulledTraceLayer.prototype.draw.call(layer, opts);
    try {
      render();
      expect(draw).toHaveBeenCalledExactlyOnceWith(renderPass, drawCommands.buffer, 0, {
        pipelineParameters: {depthWriteEnabled: false, depthCompare: 'less-equal'}
      });
    } finally {
      draw.mockRestore();
    }
  });
}
