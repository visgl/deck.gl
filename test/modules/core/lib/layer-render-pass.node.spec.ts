// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Layer, LayerExtension, LayerManager, Viewport} from '@deck.gl/core';
import {NullDevice} from '@luma.gl/core/test-utils';
import type {RenderPipelineParameters} from '@luma.gl/core';
import type {GPUVectorModel} from '@luma.gl/engine';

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
    const extensionDraw = vi.spyOn(extension, 'draw').mockImplementation(() => {
      expect(renderPass.getParameters().blendConstant).toEqual(blendConstant);
      renderPass.setParameters({scissorRect: [1, 1, 2, 2]});
      if (failure === 'extension') throw new Error('draw failed');
    });
    const layer = new TestLayer({extensions: [extension]});
    const layerDraw = vi.spyOn(layer, 'draw').mockImplementation(() => {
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
          parameters: {blendConstant}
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
  // Stands in for a WebGPU model of a single-sided, blended material.
  const model = {
    device: {type: 'webgpu'},
    topology: 'triangle-list',
    parameters: {cullMode: 'back', blend: true} as RenderPipelineParameters,
    shaderInputs: {setProps() {}},
    setParameters(parameters: RenderPipelineParameters) {
      this.parameters = parameters;
    },
    destroy() {}
  };
  const layer = new TestLayer({getPolygonOffset: null});
  vi.spyOn(layer, 'getModels').mockReturnValue([model as unknown as GPUVectorModel]);
  const drawnParameters: RenderPipelineParameters[] = [];
  vi.spyOn(layer, 'draw').mockImplementation(() => {
    drawnParameters.push(model.parameters);
  });
  const draw = (parameters: RenderPipelineParameters) =>
    layer._drawLayer({renderPass, shaderModuleProps: null, uniforms: {}, parameters});
  try {
    manager.setLayers([layer]);
    // A shadow caster pass draws first. The screen pass after it sets neither blend nor cullMode.
    draw({blend: false, cullMode: 'none'});
    draw({depthWriteEnabled: true});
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
  } finally {
    manager.finalize();
    renderPass.end();
    device.destroy();
  }
  expect(onError).not.toHaveBeenCalled();
});

test('Layer composes WebGL model parameters from the model, under the layer parameters', () => {
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport: new Viewport()});
  const onError = vi.fn();
  manager.setProps({onError});
  const renderPass = device.beginRenderPass({});
  // Stands in for a WebGL model of a single-sided, blended glTF material, to which the application
  // gave a depth bias and turned depth writes off.
  const ownParameters: RenderPipelineParameters = {
    cullMode: 'back',
    blend: true,
    depthWriteEnabled: false,
    depthBias: -8
  };
  const model = {
    device: {type: 'webgl'},
    topology: 'triangle-list',
    parameters: ownParameters,
    shaderInputs: {setProps() {}},
    setParameters(parameters: RenderPipelineParameters) {
      this.parameters = parameters;
    },
    destroy() {}
  };
  const layer = new TestLayer({});
  vi.spyOn(layer, 'getModels').mockReturnValue([model as unknown as GPUVectorModel]);
  const drawnParameters: RenderPipelineParameters[] = [];
  vi.spyOn(layer, 'draw').mockImplementation(() => {
    drawnParameters.push(model.parameters);
  });
  const draw = (parameters: RenderPipelineParameters) =>
    layer._drawLayer({renderPass, shaderModuleProps: null, uniforms: {}, parameters});
  try {
    manager.setLayers([layer]);
    // The layer's `parameters` set the cull mode. A picking pass between two screen passes sets
    // its own blending.
    draw({cullMode: 'none'});
    draw({cullMode: 'none', blend: true, blendColorSrcFactor: 'one'});
    draw({cullMode: 'none'});
    expect(drawnParameters[0]).toEqual({...ownParameters, cullMode: 'none'});
    expect(drawnParameters[1]).toEqual({
      ...ownParameters,
      cullMode: 'none',
      blendColorSrcFactor: 'one'
    });
    expect(drawnParameters[2]).toEqual({...ownParameters, cullMode: 'none'});

    // Parameters that the owner sets between draws become the new base.
    model.setParameters({cullMode: 'back', depthBias: -2});
    draw({cullMode: 'none'});
    expect(drawnParameters[3]).toEqual({cullMode: 'none', depthBias: -2});
  } finally {
    manager.finalize();
    renderPass.end();
    device.destroy();
  }
  expect(onError).not.toHaveBeenCalled();
});
