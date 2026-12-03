// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {testLayer, generateLayerTests} from '@deck.gl/test-utils/vitest';

import {project32} from '@deck.gl/core';
import {ScenegraphLayer} from '@deck.gl/mesh-layers';
import source from '@deck.gl/mesh-layers/scenegraph-layer/scenegraph-layer.wgsl';
import {CubeGeometry, Geometry, Model, GroupNode, ModelNode} from '@luma.gl/engine';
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

test('ScenegraphLayer#WebGPU shader passes TEXCOORD_1 to pbrMaterial', () => {
  // luma.gl's glTF shader reads texCoords1 at the same location.
  expect(source).toMatch(/#ifdef HAS_UV_1\n\s*@location\(4\) texCoords1: vec2<f32>,\n#endif/);
  expect(source).toMatch(/#ifdef HAS_UV_1\n\s*texCoord1 = inputs\.texCoords1;\n#endif/);
  expect(source).toContain('@location(6) pbrUV1: vec2<f32>');
  expect(source).toContain('outputs.pbrUV1 = texCoord1;');
  expect(source).toContain('fragmentInputs.pbr_vUV1 = inputs.pbrUV1;');
});

test('ScenegraphLayer#WebGL PBR shader reads TEXCOORD_1', () => {
  let model: Model | undefined;
  testLayer({
    Layer: ScenegraphLayer,
    testCases: [
      {
        title: 'primitive with TEXCOORD_1',
        props: {
          data: [{position: [0, 0]}],
          getPosition: d => d.position,
          scenegraph: true,
          _lighting: 'pbr',
          getScene: (_scenegraph, {device, layer}) => {
            const shaders = layer.getShaders();
            model = new Model(device!, {
              ...shaders,
              // luma.gl defines HAS_UV_1 for a glTF primitive that has TEXCOORD_1.
              defines: {...shaders.defines, HAS_UV_1: true},
              geometry: new Geometry({
                topology: 'triangle-list',
                attributes: {
                  positions: {size: 3, value: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])},
                  texCoords1: {size: 2, value: new Float32Array([0, 0, 1, 0, 0, 1])}
                }
              }),
              isInstanced: true,
              bufferLayout: layer.getAttributeManager()!.getBufferLayouts()
            });
            return new GroupNode([new ModelNode({model})]);
          }
        },
        onAfterUpdate: () => {
          const attributeNames = model!.pipeline.shaderLayout.attributes.map(({name}) => name);
          expect(attributeNames).toContain('texCoords1');
        }
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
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
