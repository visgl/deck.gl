// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Model} from '@luma.gl/engine';
import {LayerManager, OrthographicView, log} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {device} from '@deck.gl/test-utils/vitest';

const GLSL_RED = 'color = vec4(1.0, 0.0, 0.0, 1.0); // injected';
const WGSL_RED = '*color = vec4<f32>(1.0, 0.0, 0.0, 1.0); // injected';

/** Adds an injection the deck.gl 9 way. */
class InjectMapLayer extends ScatterplotLayer {
  static layerName = 'InjectMapLayer';
  getShaders() {
    return {...super.getShaders(), inject: {'fs:DECKGL_FILTER_COLOR': GLSL_RED}};
  }
}

/** Adds an injection with source for both shader languages. */
class InjectDescriptorLayer extends ScatterplotLayer {
  static layerName = 'InjectDescriptorLayer';
  getShaders() {
    return {
      ...super.getShaders(),
      inject: [{stage: 'fragment', target: 'DECKGL_FILTER_COLOR', glsl: GLSL_RED, wgsl: WGSL_RED}]
    };
  }
}

for (const backend of ['webgl', 'webgpu'] as const) {
  for (const {Layer, injected, warnings} of [
    {Layer: ScatterplotLayer, injected: false, warnings: 0},
    {Layer: InjectMapLayer, injected: backend === 'webgl', warnings: backend === 'webgl' ? 0 : 1},
    {Layer: InjectDescriptorLayer, injected: true, warnings: 0}
  ]) {
    test(`${Layer.layerName}: shader injections on ${backend}`, async ({skip}) => {
      const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice() : device;
      if (!testDevice) {
        skip();
        return;
      }
      const viewport = new OrthographicView().makeViewport({
        width: 4,
        height: 4,
        viewState: {target: [0, 0, 0], zoom: 0}
      })!;
      const warn = vi.spyOn(log, 'warn');
      const onError = vi.fn();
      const manager = new LayerManager(testDevice, {viewport});
      manager.setProps({onError});
      try {
        const layer = new Layer({
          id: 'injected',
          data: [{position: [0, 0]}],
          getPosition: d => d.position
        });
        manager.setLayers([layer]);
        expect(onError).not.toHaveBeenCalled();

        const model = layer.getModels()[0] as Model;
        const source = backend === 'webgpu' ? model.source : model.fs;
        expect(source.includes('// injected')).toBe(injected);

        const injectWarnings = warn.mock.calls.filter(([message]) => message.includes('`inject`'));
        expect(injectWarnings).toHaveLength(warnings);

        const shader = model.pipeline.fs!;
        await shader.asyncCompilationStatus;
        expect(shader.compilationStatus).toBe('success');
      } finally {
        manager.finalize();
        warn.mockRestore();
      }
    });
  }
}
