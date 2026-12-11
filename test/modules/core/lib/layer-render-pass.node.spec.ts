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
}

/**
 * Resolves a draw's pipeline parameters in luma.gl's order: the draw's defaults, the parameters
 * the model defines, then the draw's overrides. An `undefined` value leaves the lower one in place.
 */
function resolveDrawParameters(
  modelParameters: RenderPipelineParameters,
  options?: ModelDrawOptions
): RenderPipelineParameters {
  const resolvedParameters: Record<string, unknown> = {...options?.defaultPipelineParameters};
  for (const [key, value] of Object.entries(modelParameters)) {
    if (value !== undefined) resolvedParameters[key] = value;
  }
  for (const [key, value] of Object.entries(options?.pipelineParameters || {})) {
    if (value !== undefined) resolvedParameters[key] = value;
  }
  return resolvedParameters;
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

test('Layer composes WebGPU depth state and depth bias from the model, under the layer parameters', () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onError = vi.fn();
  manager.setProps({onError});
  const renderPass = device.beginRenderPass({});
  const drawnParameters: RenderPipelineParameters[] = [];
  const makeModel = (parameters: RenderPipelineParameters) => ({
    device: {type: 'webgpu'},
    topology: 'triangle-list',
    parameters,
    shaderInputs: {setProps() {}},
    draw(_pass: RenderPass, options?: ModelDrawOptions) {
      drawnParameters.push(resolveDrawParameters(this.parameters, options));
      return true;
    },
    destroy() {}
  });
  // A decal that its owner gave a depth bias and turned depth writes off for, and a model without
  // depth state of its own.
  const decal = makeModel({depthWriteEnabled: false, depthBias: -8, depthBiasSlopeScale: -1});
  const plain = makeModel({});
  const layer = new TestLayer({getPolygonOffset: () => [1, 100]});
  vi.spyOn(layer, 'getModels').mockReturnValue([decal, plain] as unknown as GPUVectorModel[]);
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
    // A screen pass, a shadow caster pass with its own depth bias, a screen pass whose layer
    // `parameters` turn depth writes on, and a screen pass again.
    draw({colorMask: 0xf});
    draw({colorMask: 0xf, depthBias: 2, depthBiasSlopeScale: 1.5});
    draw({colorMask: 0xf, depthWriteEnabled: true});
    draw({colorMask: 0xf});
    const decalParameters = {
      colorMask: 0xf,
      depthWriteEnabled: false,
      depthCompare: 'less-equal',
      depthBias: -8,
      depthBiasSlopeScale: -1
    };
    const plainParameters = {
      colorMask: 0xf,
      depthWriteEnabled: true,
      depthCompare: 'less-equal',
      depthBias: 100,
      depthBiasSlopeScale: 1
    };
    const casterBias = {depthBias: 2, depthBiasSlopeScale: 1.5};
    expect(drawnParameters.slice(0, 2)).toEqual([decalParameters, plainParameters]);
    expect(drawnParameters.slice(2, 4)).toEqual([
      {...decalParameters, ...casterBias},
      {...plainParameters, ...casterBias}
    ]);
    expect(drawnParameters.slice(4, 6)).toEqual([
      {...decalParameters, depthWriteEnabled: true},
      plainParameters
    ]);
    expect(drawnParameters.slice(6, 8)).toEqual([decalParameters, plainParameters]);
  } finally {
    manager.finalize();
    renderPass.end();
    device.destroy();
  }
  expect(onError).not.toHaveBeenCalled();
});

test('Layer keeps the layer offset for the depth bias components a WebGPU model leaves unset', () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onError = vi.fn();
  manager.setProps({onError});
  const renderPass = device.beginRenderPass({});
  const drawnParameters: RenderPipelineParameters[] = [];
  const makeModel = (parameters: RenderPipelineParameters) => ({
    device: {type: 'webgpu'},
    topology: 'triangle-list',
    parameters,
    shaderInputs: {setProps() {}},
    draw(_pass: RenderPass, options?: ModelDrawOptions) {
      drawnParameters.push(resolveDrawParameters(this.parameters, options));
      return true;
    },
    destroy() {}
  });
  // Models whose owner set one component of the depth bias each.
  const slopeOnly = makeModel({depthBiasSlopeScale: -1});
  const constantOnly = makeModel({depthBias: -8});
  const clampOnly = makeModel({depthBiasClamp: 0.5});
  const layer = new TestLayer({getPolygonOffset: () => [1, 100]});
  vi.spyOn(layer, 'getModels').mockReturnValue([
    slopeOnly,
    constantOnly,
    clampOnly
  ] as unknown as GPUVectorModel[]);
  try {
    manager.setLayers([layer]);
    layer._drawLayer({
      renderPass,
      shaderModuleProps: null,
      uniforms: {},
      parameters: {colorMask: 0xf},
      pipelineParameters: {colorMask: 0xf}
    });
    expect(
      drawnParameters.map(({depthBias, depthBiasSlopeScale, depthBiasClamp}) => ({
        depthBias,
        depthBiasSlopeScale,
        depthBiasClamp
      }))
    ).toEqual([
      {depthBias: 100, depthBiasSlopeScale: -1, depthBiasClamp: undefined},
      {depthBias: -8, depthBiasSlopeScale: 1, depthBiasClamp: undefined},
      {depthBias: 100, depthBiasSlopeScale: 1, depthBiasClamp: 0.5}
    ]);
  } finally {
    manager.finalize();
    renderPass.end();
    device.destroy();
  }
  expect(onError).not.toHaveBeenCalled();
});

test('Layer passes layer parameters to luma.gl unchanged, including undefined keys', () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onError = vi.fn();
  manager.setProps({onError});
  const renderPass = device.beginRenderPass({});
  const drawnParameters: RenderPipelineParameters[] = [];
  const submittedOptions: (ModelDrawOptions | undefined)[] = [];
  const makeModel = (parameters: RenderPipelineParameters) => ({
    device: {type: 'webgpu'},
    topology: 'triangle-list',
    parameters,
    shaderInputs: {setProps() {}},
    draw(_pass: RenderPass, options?: ModelDrawOptions) {
      submittedOptions.push(options);
      drawnParameters.push(resolveDrawParameters(this.parameters, options));
      return true;
    },
    destroy() {}
  });
  const decal = makeModel({
    depthWriteEnabled: false,
    depthCompare: 'always',
    depthBias: -8,
    depthBiasSlopeScale: -1,
    cullMode: 'back'
  });
  const plain = makeModel({});
  const layer = new TestLayer({getPolygonOffset: () => [1, 100]});
  vi.spyOn(layer, 'getModels').mockReturnValue([decal, plain] as unknown as GPUVectorModel[]);
  const parameters: RenderPipelineParameters = {
    colorMask: 0xf,
    depthWriteEnabled: undefined,
    depthCompare: undefined,
    depthBias: undefined,
    depthBiasSlopeScale: undefined,
    cullMode: undefined
  };
  try {
    manager.setLayers([layer]);
    layer._drawLayer({
      renderPass,
      shaderModuleProps: null,
      uniforms: {},
      parameters,
      pipelineParameters: parameters
    });
    // deck.gl passes the parameters through unchanged. luma.gl treats `undefined` as unspecified.
    expect(submittedOptions[0]?.pipelineParameters).toBe(parameters);
    expect(drawnParameters).toStrictEqual([
      {
        colorMask: 0xf,
        depthWriteEnabled: false,
        depthCompare: 'always',
        depthBias: -8,
        depthBiasSlopeScale: -1,
        cullMode: 'back'
      },
      {
        colorMask: 0xf,
        depthWriteEnabled: true,
        depthCompare: 'less-equal',
        depthBias: 100,
        depthBiasSlopeScale: 1
      }
    ]);
  } finally {
    manager.finalize();
    renderPass.end();
    device.destroy();
  }
  expect(onError).not.toHaveBeenCalled();
});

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
      drawnParameters.push(resolveDrawParameters(this.parameters, options));
      return true;
    },
    drawBatches(_pass: RenderPass, _batches: object, options?: ModelDrawOptions) {
      drawnParameters.push(resolveDrawParameters(this.parameters, options));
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
      depthCompare: 'less-equal',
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
    expect(triangle).toBe(callbackOptions?.modelDrawOptions);
    expect(strip).toBe(triangle);
    expect(line).toBe(triangle);
    expect(point).toBe(triangle);
    expect(triangle).toEqual({
      defaultPipelineParameters: {
        depthWriteEnabled: true,
        depthCompare: 'less-equal',
        depthBias: 4,
        depthBiasSlopeScale: 1
      },
      pipelineParameters: {blend: true}
    });

    layerDraw.mockImplementation(({modelDrawOptions}) => {
      model.drawBatches(renderPass, {}, modelDrawOptions);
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
