// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Deck, DirectionalLight, LayerExtension, LightingEffect} from '@deck.gl/core';
import {CollisionFilterExtension, _TerrainExtension as TerrainExtension} from '@deck.gl/extensions';
import {ScatterplotLayer, SolidPolygonLayer} from '@deck.gl/layers';

import type {Layer} from '@deck.gl/core';

test('LightingEffect binds shadow samplers in terrain, collision and picking draws', async () => {
  const bindings = new Map<string, number[]>();
  class RecordShadowBindings extends LayerExtension {
    static extensionName = 'RecordShadowBindings';

    override draw(this: Layer, {renderPass, shaderModuleProps}: Parameters<Layer['draw']>[0]) {
      const framebufferId = renderPass.props.framebuffer?.id;
      const pass =
        framebufferId === 'height-map' || framebufferId === 'collision-default'
          ? framebufferId
          : shaderModuleProps.picking?.isActive
            ? 'picking'
            : null;
      if (pass) {
        const {directionalShadowTexture, spotShadowTexture, pointShadowTexture} =
          this.getModels()[0].shaderInputs.getBindingValues();
        bindings.set(pass, [
          directionalShadowTexture?.width,
          spotShadowTexture?.width,
          pointShadowTexture?.width
        ]);
      }
    }
  }

  const recordShadowBindings = new RecordShadowBindings();
  const layers = [
    new SolidPolygonLayer({
      id: 'terrain',
      data: [
        [
          [-0.04, -0.04],
          [0.04, -0.04],
          [0.04, 0.04],
          [-0.04, 0.04]
        ]
      ],
      getPolygon: polygon => polygon,
      // These layers never draw in the shadow pass, so they cannot inherit its bindings.
      operation: 'terrain',
      extensions: [recordShadowBindings]
    }),
    new ScatterplotLayer({
      id: 'overlay',
      shadowEnabled: false,
      data: [[0.007, 0]],
      getPosition: point => point,
      radiusUnits: 'pixels',
      getRadius: 8,
      pickable: true,
      extensions: [new TerrainExtension(), new CollisionFilterExtension(), recordShadowBindings]
    }),
    new ScatterplotLayer({
      id: 'pick-target',
      shadowEnabled: false,
      data: [[0, 0]],
      getPosition: point => point,
      radiusUnits: 'pixels',
      getRadius: 8,
      pickable: true,
      extensions: [recordShadowBindings]
    })
  ];
  const lighting = new LightingEffect({
    light: new DirectionalLight({direction: [1, 1, -1], castShadows: true})
  });
  let resolveFrame: () => void;
  const frame = new Promise<void>(resolve => {
    resolveFrame = resolve;
  });
  const errors: Error[] = [];
  const deck = new Deck({
    width: 128,
    height: 128,
    useDevicePixels: false,
    initialViewState: {longitude: 0, latitude: 0, zoom: 12},
    layers,
    effects: [lighting],
    layerFilter: ({layer, renderPass}) =>
      layer.id !== 'terrain' || !renderPass.startsWith('picking'),
    onAfterRender: () => resolveFrame(),
    onError: error => errors.push(error)
  });
  try {
    await frame;
    const hit = await deck.pickObjectAsync({x: 64, y: 64});
    expect(errors).toEqual([]);
    // Each pass must bind the three neutral 1×1 shadow textures.
    expect(Object.fromEntries(bindings)).toEqual({
      'height-map': [1, 1, 1],
      'collision-default': [1, 1, 1],
      picking: [1, 1, 1]
    });
    expect(hit?.layer?.id).toBe('pick-target');
  } finally {
    const context = deck.getCanvas()?.getContext('webgl2');
    deck.finalize();
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  }
});
