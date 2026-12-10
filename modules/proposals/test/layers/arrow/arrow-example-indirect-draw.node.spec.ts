// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Model} from '@luma.gl/engine';
import {GPUCulledTraceLayer} from '../../../../../examples-v10/gpu-graph/culled-trace/gpu-culled-trace-layer';
import {GPUCulledArrowTextLayer} from '../../../../../examples-v10/gpu-graph/culled-trace/gpu-culled-arrow-text-layer';

for (const text of [false, true]) {
  test(`${text ? 'text' : 'trace'} forwards scoped options to the indirect draw`, () => {
    const drawCommands = {buffer: {}};
    const renderPass = {};
    const modelDrawOptions = {pipelineParameters: {depthWriteEnabled: false}};
    const draw = vi.spyOn(Model.prototype, 'drawIndirect').mockReturnValue(true);
    const model = Object.create(Model.prototype);
    Object.defineProperty(model, 'device', {value: {type: 'webgpu'}});
    model.setAttributes = vi.fn();
    const layer = text
      ? Object.assign(Object.create(GPUCulledArrowTextLayer.prototype), {
          culledDraw: {selectedGlyphRecords: {}, drawCommands}
        })
      : Object.assign(Object.create(GPUCulledTraceLayer.prototype), {
          state: {model, renderUniforms: {write: vi.fn()}},
          props: {drawCommands}
        });
    const render = () =>
      text
        ? (GPUCulledArrowTextLayer.prototype as any).drawTextRenderer.call(
            layer,
            {model, resolvedModel: 'storage-row-indexed'},
            renderPass,
            {modelDrawOptions}
          )
        : GPUCulledTraceLayer.prototype.draw.call(
            layer as any,
            {renderPass, modelDrawOptions} as any
          );
    try {
      render();
      expect(draw).toHaveBeenCalledExactlyOnceWith(
        renderPass,
        drawCommands.buffer,
        0,
        modelDrawOptions
      );
    } finally {
      draw.mockRestore();
    }
  });
}
