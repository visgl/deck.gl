// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {testLayer, generateLayerTests} from '@deck.gl/test-utils/vitest';

import {project32} from '@deck.gl/core';
import {ScenegraphLayer} from '@deck.gl/mesh-layers';
import source from '@deck.gl/mesh-layers/scenegraph-layer/scenegraph-layer.wgsl';
import {CubeGeometry, Model, GroupNode, ModelNode} from '@luma.gl/engine';
import {GLTFAnimator, type GLTFScenegraphs} from '@luma.gl/engine/gltf';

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

test('ScenegraphLayer preserves a reused custom root and releases each loaded glTF asset', () => {
  const customScene = new GroupNode();
  const loadedAssets: GLTFScenegraphs[] = [];
  const gltf = {
    asset: {version: '2.0'},
    meshes: [],
    nodes: [],
    scenes: [{id: 'authored', nodes: []}]
  };

  testLayer({
    Layer: ScenegraphLayer,
    draw: false,
    testCases: [
      {
        title: 'select a custom scene after loading glTF',
        props: {
          scenegraph: gltf,
          getScene: (asset: GLTFScenegraphs) => {
            loadedAssets.push(asset);
            customScene.add(asset.scenes[0]);
            return customScene;
          }
        }
      },
      {
        title: 'reuse the custom scene after replacing glTF',
        updateProps: {scenegraph: {...gltf}},
        onAfterUpdate: ({layer}) => {
          expect(layer.state.scenegraph).toBe(customScene);
          expect(customScene.destroyed).toBe(false);
          expect(loadedAssets[0].destroyed).toBe(true);
          expect(loadedAssets[1].scenes[0].destroyed).toBe(false);
        }
      }
    ]
  });

  expect(loadedAssets[1].destroyed).toBe(true);
  expect(customScene.destroyed).toBe(true);
});
