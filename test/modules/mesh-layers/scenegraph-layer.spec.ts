// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {testLayer, generateLayerTests} from '@deck.gl/test-utils/vitest';

import {OrbitViewport, WebMercatorViewport, project32} from '@deck.gl/core';
import type {Viewport} from '@deck.gl/core';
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

test('ScenegraphLayer#environment up axis follows the view', () => {
  // Image-based lighting environments are +Y up. Common space is +Y up only in an OrbitView that
  // orbits the Y axis.
  const views: {title: string; viewport: Viewport; zUp: number}[] = [
    {
      title: 'map view',
      viewport: new WebMercatorViewport({
        width: 100,
        height: 100,
        longitude: -122.4,
        latitude: 37.8,
        zoom: 11,
        pitch: 60
      }),
      zUp: 1
    },
    {
      title: 'orbit view about Z',
      viewport: new OrbitViewport({width: 100, height: 100, orbitAxis: 'Z'}),
      zUp: 1
    },
    {
      title: 'orbit view about Y',
      viewport: new OrbitViewport({width: 100, height: 100, orbitAxis: 'Y'}),
      zUp: 0
    }
  ];

  for (const {title, viewport, zUp} of views) {
    let model: Model | undefined;
    testLayer({
      Layer: ScenegraphLayer,
      viewport,
      testCases: [
        {
          title,
          props: {
            data: [{position: [0, 0]}],
            getPosition: d => d.position,
            scenegraph: true,
            _lighting: 'pbr',
            getScene: (_scenegraph, {device, layer}) => {
              model = new Model(device!, {
                ...layer.getShaders(),
                geometry: new CubeGeometry(),
                isInstanced: true,
                bufferLayout: layer.getAttributeManager()!.getBufferLayouts()
              });
              return new GroupNode([new ModelNode({model})]);
            }
          },
          onAfterUpdate: () => {
            const {scenegraph} = model!.shaderInputs.getUniformValues() as Record<
              string,
              Record<string, unknown>
            >;
            expect(scenegraph.zUp, title).toBe(zUp);
          }
        }
      ],
      onError: err => expect(err).toBeFalsy()
    });
  }
});

test('ScenegraphLayer#PBR shaders convert directions before every environment lookup', () => {
  const shaders = [
    {
      language: 'GLSL',
      stage: 'fs',
      functionStart: /^\w+ \w+\(/gm,
      lookup: /texture(?:Lod)?\(pbr_(?:diffuse|specular)EnvSampler,/g
    },
    {
      language: 'WGSL',
      stage: 'source',
      functionStart: /^fn \w+\(/gm,
      lookup: /textureSampleLevel\(\s*pbr_(?:diffuse|specular)EnvSampler,/g
    }
  ];
  testLayer({
    Layer: ScenegraphLayer,
    testCases: [
      {
        props: {data: [], scenegraph: null, _lighting: 'pbr'},
        onAfterUpdate: ({layer}) => {
          const pbr = layer.getShaders().modules.find(module => module.name === 'pbrMaterial');
          for (const {language, stage, functionStart, lookup} of shaders) {
            const shader: string = pbr[stage];
            const functionStarts = [...shader.matchAll(functionStart)].map(match => match.index);
            const lookups = [...shader.matchAll(lookup)].map(match => match.index);
            expect(lookups.length, `${language} environment lookups`).toBeGreaterThan(0);
            for (const index of lookups) {
              const start = Math.max(...functionStarts.filter(position => position < index));
              expect(
                shader.slice(start, index),
                `${language} ${shader.slice(start, shader.indexOf('(', start))}`
              ).toContain('scenegraph_getEnvironmentDirection(');
            }
          }
        }
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
});
