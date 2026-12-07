// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {testLayer, generateLayerTests, device} from '@deck.gl/test-utils/vitest';

import {LayerManager, OrbitView, project32} from '@deck.gl/core';
import DrawLayersPass from '@deck.gl/core/passes/draw-layers-pass';
import {ScenegraphLayer} from '@deck.gl/mesh-layers';
import source from '@deck.gl/mesh-layers/scenegraph-layer/scenegraph-layer.wgsl';
import {CubeGeometry, Model, GroupNode, ModelNode} from '@luma.gl/engine';
import {GLTFAnimator} from '@luma.gl/engine/gltf';

import * as FIXTURES from 'deck.gl-test/data';

const fs = `\
#version 300 es
in vec4 vColor;
out vec4 fragColor;

void main(void) {
  fragColor = vColor;
}
`;

const vs = `\
#version 300 es
uniform float sizeScale;

in vec3 positions;

in vec3 instancePositions;
in vec3 instancePositions64Low;
in vec4 instanceColors;
in vec3 instanceTranslation;

out vec4 vColor;

void main(void) {
  vColor = instanceColors / 255.0;

  vec3 pos = (positions + instanceTranslation) * sizeScale;
  pos = project_size(pos);

  vec4 position_commonspace;
  gl_Position = project_position_to_clipspace(instancePositions, instancePositions64Low, pos, position_commonspace);
}
`;

class MockGLTFAnimator extends GLTFAnimator {
  constructor() {
    super({
      animations: [
        {channels: [], samplers: []},
        {channels: [], samplers: []},
        {channels: [], samplers: [], name: 'name'}
      ]
    });
  }
}

test('ScenegraphLayer#WebGPU shader preserves instance picking and highlighting', () => {
  expect(source).toContain('@location(5) pickingColor: vec3<f32>');
  expect(source).toContain('outputs.pickingColor = geometry.pickingColor');
  expect(source).toContain('picking.isActive > 0.5');
  expect(source).toContain('picking_isColorValid(inputs.pickingColor)');
  expect(source).toContain('var extensionColor = vec4<f32>(inputs.pickingColor, 1.0)');
  expect(source).toContain('DECKGL_FILTER_COLOR(&extensionColor, fragmentGeometry)');
  expect(source).toContain('return vec4<f32>(inputs.pickingColor, 1.0)');
  expect(source).toContain('picking.isHighlightActive > 0.5');
});

test('ScenegraphLayer#tests', () => {
  const testCases = generateLayerTests({
    Layer: ScenegraphLayer,
    sampleProps: {
      data: FIXTURES.points,
      getPosition: d => (d as any).COORDINATES,
      getTranslation: d => [0, 0, 2],
      pickable: false,
      sizeScale: 50,
      scenegraph: true,
      _animations: {
        '*': {
          playing: true,
          speed: 10
        },
        1: {
          playing: true,
          speed: 20
        },
        name: {
          playing: true,
          speed: 30
        }
      },
      getScene: (_scenegraph, {device}) => {
        return new GroupNode([
          new ModelNode({
            model: new Model(device!, {
              geometry: new CubeGeometry(),
              vs,
              fs,
              modules: [project32],
              disableWarnings: true
            })
          })
        ]);
      },
      getAnimator: () => new MockGLTFAnimator()
    },
    assert: (cond, msg) => expect(cond, msg).toBeTruthy(),
    onBeforeUpdate: ({testCase}) => console.log(testCase.title),
    onAfterUpdate: ({layer}) => {
      if (layer.props.scenegraph) {
        expect(layer.state.scenegraph, 'State scenegraph').toBeTruthy();
        expect(layer.state.animator, 'State animator').toBeTruthy();
        expect(
          layer.state.animator.getAnimations()[0].speed === 10,
          'Animator speed wildcard'
        ).toBeTruthy();
        expect(
          layer.state.animator.getAnimations()[1].speed === 20,
          'Animator speed by index'
        ).toBeTruthy();
        expect(
          layer.state.animator.getAnimations()[2].speed === 30,
          'Animator speed by name'
        ).toBeTruthy();
      }
    },
    runDefaultAsserts: false
  });

  testLayer({Layer: ScenegraphLayer, testCases, onError: err => expect(err).toBeFalsy()});
});

test('ScenegraphLayer#draws blended models after opaque models', () => {
  const drawOrder: string[] = [];
  const createNode = (id: string, blend: boolean) => {
    const model = new Model(device, {
      id,
      geometry: new CubeGeometry(),
      vs,
      fs,
      modules: [project32],
      parameters: blend ? {blend: true, depthWriteEnabled: false} : {},
      disableWarnings: true
    });
    vi.spyOn(model, 'draw').mockImplementation(() => {
      drawOrder.push(id);
      return true;
    });
    return new ModelNode({model});
  };

  const viewport = new OrbitView().makeViewport({
    width: 100,
    height: 100,
    viewState: {target: [0, 0, 0], zoom: 0}
  });
  const layer = new ScenegraphLayer({
    id: 'scenegraph',
    data: [{position: [0, 0, 0]}],
    getPosition: d => d.position,
    scenegraph: true as any,
    // The asset lists a blended primitive before the opaque ones.
    getScene: () =>
      new GroupNode([
        createNode('blended-1', true),
        createNode('opaque-1', false),
        createNode('blended-2', true),
        createNode('opaque-2', false)
      ])
  });
  const layerManager = new LayerManager(device, {viewport});
  layerManager.setLayers([layer]);
  new DrawLayersPass(device).render({
    viewports: [viewport],
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport,
    onError: err => expect(err).toBeFalsy()
  });

  expect(drawOrder, 'opaque first, then blended in scene order').toEqual([
    'opaque-1',
    'opaque-2',
    'blended-1',
    'blended-2'
  ]);
  layerManager.finalize();
});
