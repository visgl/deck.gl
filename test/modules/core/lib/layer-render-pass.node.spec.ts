// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Layer, LayerExtension, LayerManager, Viewport} from '@deck.gl/core';
import {NullDevice} from '@luma.gl/core/test-utils';
import type {RenderPass, RenderPipelineParameters} from '@luma.gl/core';
import type {GPUVectorModel, ModelDrawOptions} from '@luma.gl/engine';

class TestLayer extends Layer {
  static layerName = 'TestLayer';
  initializeState() {}

  getTestModelDrawOptions(model: GPUVectorModel, opts: Parameters<Layer['draw']>[0]) {
    return this.getModelDrawOptions(model, opts);
  }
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

test.each(['webgl', 'webgpu'])('Layer scopes model parameters on %s', backend => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  // LayerManager catches errors from layer setup and cleanup and reports them here.
  const onError = vi.fn();
  manager.setProps({onError});
  const renderPass = device.beginRenderPass({});
  const drawnParameters: RenderPipelineParameters[] = [];
  const model = {
    device: {type: backend},
    topology: 'triangle-list',
    parameters: {
      cullMode: 'back',
      blend: true,
      depthBias: 0,
      depthWriteEnabled: false
    } as RenderPipelineParameters,
    shaderInputs: {setProps() {}},
    setParameters(parameters: RenderPipelineParameters) {
      this.parameters = parameters;
    },
    draw(_pass: RenderPass, options?: ModelDrawOptions) {
      drawnParameters.push({...this.parameters, ...options?.pipelineParameters});
      return true;
    },
    drawBatches(_pass: RenderPass, _batches: object, options?: ModelDrawOptions) {
      drawnParameters.push({...this.parameters, ...options?.pipelineParameters});
      throw new Error('batch draw failed');
    },
    destroy() {}
  };
  const originalBatchDraw = model.drawBatches;
  const originalDraw = model.draw;
  const layer = new TestLayer({});
  const layerDraw = vi.spyOn(layer, 'draw');
  vi.spyOn(layer, 'getModels').mockReturnValue([model as unknown as GPUVectorModel]);
  const draw = (parameters: RenderPipelineParameters) =>
    layer._drawLayer({
      renderPass,
      shaderModuleProps: null,
      uniforms: {layerIndex: 2},
      parameters,
      pipelineParameters: parameters
    });
  try {
    manager.setLayers([layer]);
    const originalParameters = model.parameters;
    draw({depthWriteEnabled: undefined});
    draw({depthWriteEnabled: true, blend: false, cullMode: 'none'});
    draw({});
    expect(model.parameters).toBe(originalParameters);
    expect(model.draw).toBe(originalDraw);
    const screenParameters = {
      blend: true,
      cullMode: 'back',
      depthWriteEnabled: false,
      depthBias: 0,
      depthCompare: 'less-equal'
    };
    expect(drawnParameters).toEqual([
      screenParameters,
      {...screenParameters, depthWriteEnabled: true, blend: false, cullMode: 'none'},
      screenParameters
    ]);

    model.setParameters({cullMode: 'front'});
    draw({});
    expect(drawnParameters.at(-1)).toEqual({
      cullMode: 'front',
      depthBias: -200,
      depthCompare: 'less-equal',
      depthWriteEnabled: true
    });

    const resolveOptions = layerDraw.mock.lastCall?.[0];
    if (!resolveOptions) throw new Error('Expected draw options');
    const unauthored = {...model, parameters: {}};
    const authored = {...model, parameters: screenParameters as RenderPipelineParameters};
    const partial = {...model, parameters: {depthBias: 0}};
    const getOptions = (value: typeof model | typeof unauthored) =>
      layer.getTestModelDrawOptions(value as unknown as GPUVectorModel, resolveOptions);
    expect(getOptions(unauthored)).toBe(resolveOptions.modelDrawOptionsWithDepthDefaults);
    expect(getOptions(authored)).toBe(resolveOptions.modelDrawOptions);
    expect(getOptions(partial)?.pipelineParameters).toEqual({
      depthCompare: 'less-equal',
      depthWriteEnabled: true
    });

    layerDraw.mockImplementation(opts => {
      model.drawBatches(
        renderPass,
        {},
        layer.getTestModelDrawOptions(model as unknown as GPUVectorModel, opts)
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

test.each([
  {autoDepthBias: false, getPolygonOffset: () => [1, -100] as [number, number]},
  {autoDepthBias: true, getPolygonOffset: null},
  {autoDepthBias: true, getPolygonOffset: () => [1, -3.6] as [number, number]}
])('Layer resolves automatic and legacy depth offsets with %o', props => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const renderPass = device.beginRenderPass({});
  const getPolygonOffset = props.getPolygonOffset && vi.fn(props.getPolygonOffset);
  const layer = new TestLayer({autoDepthBias: props.autoDepthBias, getPolygonOffset});
  const draw = vi.fn();
  const model = {
    parameters: {},
    shaderInputs: {setProps() {}},
    draw,
    destroy() {}
  };
  vi.spyOn(layer, 'getModels').mockReturnValue([model as unknown as GPUVectorModel]);
  try {
    manager.setLayers([layer]);
    const uniforms = {layerIndex: 1};
    const drawLayer = () =>
      layer._drawLayer({renderPass, shaderModuleProps: null, uniforms, parameters: {}});
    const legacyOffset = props.autoDepthBias && props.getPolygonOffset;
    drawLayer();
    const options = draw.mock.lastCall?.[1] as ModelDrawOptions;
    if (legacyOffset) {
      expect(getPolygonOffset).toHaveBeenCalledWith(uniforms);
      expect(options.pipelineParameters).toMatchObject({depthBias: -4, depthBiasSlopeScale: 1});
    } else {
      if (getPolygonOffset) expect(getPolygonOffset).not.toHaveBeenCalled();
      expect(options.pipelineParameters).not.toHaveProperty('depthBias');
      expect(options.pipelineParameters).not.toHaveProperty('depthBiasSlopeScale');
    }
  } finally {
    manager.finalize();
    renderPass.end();
    device.destroy();
  }
});
