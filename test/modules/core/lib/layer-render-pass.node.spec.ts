// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {
  Layer,
  LayerExtension,
  LayerManager,
  Viewport,
  _withBatchPipelineParameters
} from '@deck.gl/core';
import {NullDevice} from '@luma.gl/core/test-utils';
import type {RenderPass, RenderPipelineParameters} from '@luma.gl/core';
import type {GPUVectorModel, ModelDrawOptions} from '@luma.gl/engine';

class TestLayer extends Layer {
  static layerName = 'TestLayer';
  initializeState() {}
}

for (const failure of [null, 'extension', 'layer']) {
  test(`Layer restores render-pass parameters after ${failure || 'successful'} draw`, () => {
    const device = new NullDevice({});
    const manager = new LayerManager(device, {viewport: new Viewport()});
    const renderPass = device.beginRenderPass({
      parameters: {blendConstant: [0.1, 0.2, 0.3, 0.4], viewport: [0, 0, 10, 10]}
    });
    const original = renderPass.getParameters();
    const blendConstant: [number, number, number, number] = [1, 0, 0, 1];
    const extension = new LayerExtension();
    const extensionDraw = vi.spyOn(extension, 'draw').mockImplementation(opts => {
      expect(opts.renderPassParameters).toEqual({blendConstant});
      expect(renderPass.getParameters().blendConstant).toEqual(blendConstant);
      renderPass.setParameters({scissorRect: [1, 1, 2, 2]});
      if (failure === 'extension') throw new Error('draw failed');
    });
    const layer = new TestLayer({extensions: [extension]});
    const layerDraw = vi.spyOn(layer, 'draw').mockImplementation(opts => {
      expect(opts.renderPassParameters).toEqual({blendConstant});
      expect(renderPass.getParameters().blendConstant).toEqual(blendConstant);
      renderPass.setParameters({viewport: [1, 1, 2, 2]});
      if (failure === 'layer') throw new Error('draw failed');
    });
    try {
      manager.setLayers([layer]);
      const originalProps = layer.props;
      const draw = () =>
        layer._drawLayer({
          renderPass,
          shaderModuleProps: null,
          uniforms: {},
          parameters: {blendConstant},
          renderPassParameters: {blendConstant}
        });
      if (failure) {
        expect(draw).toThrow('draw failed');
      } else {
        draw();
      }
      expect(extensionDraw).toHaveBeenCalledOnce();
      expect(layerDraw).toHaveBeenCalledTimes(failure === 'extension' ? 0 : 1);
      expect(renderPass.getParameters()).toEqual(original);
      expect(layer.props).toBe(originalProps);
    } finally {
      manager.finalize();
      renderPass.end();
      device.destroy();
    }
  });
}

test('Layer composes WebGPU model parameters from the model, not from the previous pass', () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  // LayerManager catches errors from layer setup and cleanup and reports them here.
  const onError = vi.fn();
  manager.setProps({onError});
  const renderPass = device.beginRenderPass({});
  const drawnParameters: RenderPipelineParameters[] = [];
  const submittedOptions: (ModelDrawOptions | undefined)[] = [];
  // Stands in for a WebGPU model of a single-sided, blended material.
  const model = {
    device: {type: 'webgpu'},
    topology: 'triangle-list',
    parameters: {cullMode: 'back', blend: true} as RenderPipelineParameters,
    shaderInputs: {setProps() {}},
    setParameters(parameters: RenderPipelineParameters) {
      this.parameters = parameters;
    },
    draw(_pass: RenderPass, options?: ModelDrawOptions) {
      submittedOptions.push(options);
      drawnParameters.push({...this.parameters, ...options?.pipelineParameters});
      return true;
    },
    drawBatches(_pass: RenderPass) {
      drawnParameters.push(this.parameters);
      throw new Error('batch draw failed');
    },
    destroy() {}
  };
  const originalBatchDraw = model.drawBatches;
  const originalDraw = model.draw;
  let polygonOffset: [number, number] = [0, 0];
  const layer = new TestLayer({getPolygonOffset: () => polygonOffset});
  const layerDraw = vi.spyOn(layer, 'draw');
  const getModels = vi
    .spyOn(layer, 'getModels')
    .mockReturnValue([model as unknown as GPUVectorModel]);
  const draw = (parameters: RenderPipelineParameters) =>
    layer._drawLayer({
      renderPass,
      shaderModuleProps: null,
      uniforms: {},
      parameters,
      pipelineParameters: parameters
    });
  try {
    manager.setLayers([layer]);
    // A shadow caster pass draws first. The screen pass after it sets neither blend nor cullMode.
    const originalParameters = model.parameters;
    draw({blend: false, cullMode: 'none'});
    draw({depthWriteEnabled: true});
    expect(model.parameters).toBe(originalParameters);
    expect(model.draw).toBe(originalDraw);
    expect(drawnParameters[0]).toMatchObject({blend: false, cullMode: 'none'});
    expect(drawnParameters[1]).toMatchObject({
      blend: true,
      cullMode: 'back',
      depthWriteEnabled: true
    });

    // Parameters that the owner sets between draws become the new base.
    model.setParameters({cullMode: 'front'});
    draw({depthWriteEnabled: true});
    expect(drawnParameters[2]).toEqual({
      cullMode: 'front',
      depthBias: 0,
      depthBiasSlopeScale: 0,
      depthWriteEnabled: true
    });

    getModels.mockReturnValue([
      model,
      {...model, topology: 'triangle-strip'},
      {...model, topology: 'line-list'},
      {...model, topology: 'point-list'}
    ] as unknown as GPUVectorModel[]);
    polygonOffset = [1, 3.6];
    draw({blend: true});
    const [triangle, strip, line, point] = submittedOptions.slice(-4);
    const callbackOptions = layerDraw.mock.lastCall?.[0];
    expect(triangle).toBe(callbackOptions?.triangleModelDrawOptions);
    expect(strip).toBe(triangle);
    expect(line).toBe(callbackOptions?.modelDrawOptions);
    expect(point).toBe(line);
    expect(triangle?.pipelineParameters).toEqual({
      blend: true,
      depthBias: 4,
      depthBiasSlopeScale: 1
    });
    expect(line?.pipelineParameters).toEqual({blend: true});

    // Explicit GPU batches bypass Model.draw() in luma.gl 10.0.2.
    layerDraw.mockImplementation(({modelDrawOptions}) => {
      expect(modelDrawOptions).toEqual({pipelineParameters: {blend: false}});
      _withBatchPipelineParameters(
        model as unknown as GPUVectorModel,
        modelDrawOptions?.pipelineParameters,
        () => model.drawBatches(renderPass)
      );
    });
    expect(() => draw({blend: false})).toThrow('batch draw failed');
    expect(drawnParameters.at(-1)).toMatchObject({cullMode: 'front', blend: false});
    expect(model.parameters).toEqual({cullMode: 'front'});
    expect(model.drawBatches).toBe(originalBatchDraw);
  } finally {
    manager.finalize();
    renderPass.end();
    device.destroy();
  }
  expect(onError).not.toHaveBeenCalled();
});
