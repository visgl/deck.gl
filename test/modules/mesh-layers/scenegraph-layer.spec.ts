// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {testLayer, testLayerAsync, generateLayerTests, device} from '@deck.gl/test-utils/vitest';

import {
  LayerManager,
  OrbitView,
  OrthographicViewport,
  WebMercatorViewport,
  project32
} from '@deck.gl/core';
import DrawLayersPass from '@deck.gl/core/passes/draw-layers-pass';
import {ScenegraphLayer, type ScenegraphLayerProps} from '@deck.gl/mesh-layers';
import source from '@deck.gl/mesh-layers/scenegraph-layer/scenegraph-layer.wgsl';
import {CubeGeometry, Geometry, Model, GroupNode, ModelNode} from '@luma.gl/engine';
import {GLTFAnimator, type GLTFScenegraphs, type PBREnvironment} from '@luma.gl/engine/gltf';

import {createPrefilteredEnvironment} from '@luma.gl/engine/lighting';
import {DynamicTexture} from '@luma.gl/graph/api';
import {pbrScene} from '@luma.gl/shaders';
import {load} from '@loaders.gl/core';
import {GLTFLoader} from '@loaders.gl/scene/gltf';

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
  expect(source).toContain(
    'return picking_getFragmentOutput(inputs.pickingColor, inputs.position)'
  );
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

test('ScenegraphLayer#lists models of nodes hidden in getScene', () => {
  const createNode = (id: string, display: boolean) =>
    new ModelNode({
      display,
      model: new Model(device, {
        id,
        geometry: new CubeGeometry(),
        vs,
        fs,
        modules: [project32],
        parameters: id === 'hidden-blended' ? {blend: true, depthWriteEnabled: false} : {},
        disableWarnings: true
      })
    });
  const hidden = createNode('hidden', false);
  const viewport = new OrbitView().makeViewport({
    width: 100,
    height: 100,
    viewState: {target: [0, 0, 0], zoom: 0}
  });
  const layer = new ScenegraphLayer({
    id: 'scenegraph-hidden',
    data: [{position: [0, 0, 0]}],
    getPosition: d => d.position,
    scenegraph: true as any,
    getScene: () =>
      new GroupNode([
        createNode('visible', true),
        new GroupNode([hidden, createNode('hidden-blended', false)])
      ])
  });
  const layerManager = new LayerManager(device, {viewport});
  layerManager.setLayers([layer]);

  const ids = layer.getModels().map(model => model.id);
  expect(ids.sort(), 'hidden models are listed too').toEqual([
    'hidden',
    'hidden-blended',
    'visible'
  ]);
  expect(layer.state.blendedModels.size).toBe(1);

  // Showing the node later draws it with the layer's project uniforms.
  hidden.display = true;
  const setProps = vi.spyOn(hidden.model.shaderInputs, 'setProps');
  layer.setShaderModuleProps({project: {viewport}});
  expect(setProps).toHaveBeenCalled();
  layerManager.finalize();
});

/** Creates a small prefiltered environment for the tests. */
function createEnvironment() {
  const source = device.createTexture({
    width: 8,
    height: 4,
    format: 'rgba8unorm',
    data: new Uint8Array(8 * 4 * 4).fill(255)
  });
  const environment = createPrefilteredEnvironment(device, {
    source,
    sourceEncoding: 'srgb',
    format: 'rgba8unorm',
    size: 16,
    irradianceSize: 4,
    brdfLUTSize: 8,
    sampleCount: 4
  });
  source.destroy();
  return environment;
}

/** Reads the environment shader define, textures and uniforms from the first model. */
function getEnvironmentState(layer: ScenegraphLayer) {
  const model = layer.state.models[0];
  const {pbr_diffuseEnvSampler, pbr_specularEnvSampler, pbr_brdfLUT} =
    model.shaderInputs.getBindingValues();
  const {environmentIntensity, environmentRotation, environmentMipCount} =
    model.shaderInputs.getUniformValues().pbrScene!;
  return {
    define: model['props'].defines?.USE_SCENE_ENVIRONMENT,
    bindings: {pbr_diffuseEnvSampler, pbr_specularEnvSampler, pbr_brdfLUT},
    uniforms: {environmentIntensity, environmentRotation, environmentMipCount}
  };
}

test('ScenegraphLayer#prefiltered environment', async () => {
  const gltf = await load('/test/data/BoxAnimated.glb', GLTFLoader);
  const environment = createEnvironment();
  const {textures} = environment;
  const bindings = {
    pbr_diffuseEnvSampler: textures.diffuseTexture,
    pbr_specularEnvSampler: textures.specularTexture,
    pbr_brdfLUT: textures.brdfLUTTexture
  };
  const environmentMipCount = textures.specularTexture.mipLevels;
  expect(environmentMipCount).toBeGreaterThan(1);

  // These props must compile without a cast.
  const props: ScenegraphLayerProps = {
    id: 'scenegraph-prefiltered-environment',
    data: [{position: [0, 0]}],
    scenegraph: gltf,
    _lighting: 'pbr',
    _imageBasedLightingEnvironment: {...textures, intensity: 2, rotation: 0.5}
  };
  const functionProps: ScenegraphLayerProps = {
    ...props,
    scenegraph: {...gltf},
    _imageBasedLightingEnvironment: () => textures
  };

  let models: unknown[] = [];
  let checks = 0;
  await testLayerAsync({
    Layer: ScenegraphLayer,
    onError: err => expect(err).toBeFalsy(),
    testCases: [
      {
        title: 'environment with intensity and rotation',
        props,
        onAfterUpdate: ({layer}) => {
          if (!layer.isLoaded) return;
          checks++;
          models = layer.state.models;
          expect(getEnvironmentState(layer)).toEqual({
            define: true,
            bindings,
            uniforms: {environmentIntensity: 2, environmentRotation: 0.5, environmentMipCount}
          });
        }
      },
      {
        title: 'new intensity and rotation, same scenegraph',
        updateProps: {_imageBasedLightingEnvironment: {...textures, intensity: 0.25, rotation: 1}},
        onAfterUpdate: ({layer}) => {
          checks++;
          expect(layer.state.models, 'the layer keeps its models').toBe(models);
          expect(getEnvironmentState(layer).uniforms).toEqual({
            environmentIntensity: 0.25,
            environmentRotation: 1,
            environmentMipCount
          });
        }
      },
      {
        title: 'function that returns the textures',
        props: functionProps,
        onAfterUpdate: ({layer}) => {
          if (!layer.isLoaded) return;
          checks++;
          expect(getEnvironmentState(layer)).toEqual({
            define: true,
            bindings,
            uniforms: {environmentIntensity: 1, environmentRotation: 0, environmentMipCount}
          });
        }
      }
    ]
  });

  expect(checks, 'each test case made its checks').toBeGreaterThanOrEqual(3);
  expect(textures.diffuseTexture.destroyed, 'the caller owns the textures').toBe(false);
  expect(textures.specularTexture.destroyed, 'the caller owns the textures').toBe(false);
  expect(textures.brdfLUTTexture.destroyed, 'the caller owns the textures').toBe(false);
  environment.destroy();
});

test('ScenegraphLayer#PBREnvironment', async () => {
  const gltf = await load('/test/data/BoxAnimated.glb', GLTFLoader);
  const face = {
    width: 2,
    height: 2,
    format: 'rgba8unorm' as const,
    data: new Uint8Array(16).fill(255)
  };
  const cube = {'+X': face, '-X': face, '+Y': face, '-Y': face, '+Z': face, '-Z': face};
  const environment: PBREnvironment = {
    brdfLutTexture: new DynamicTexture(device, {data: face}),
    diffuseEnvSampler: new DynamicTexture(device, {dimension: 'cube', data: cube}),
    specularEnvSampler: new DynamicTexture(device, {dimension: 'cube', data: cube})
  };
  await Promise.all(Object.values(environment).map(texture => texture.ready));

  const props: ScenegraphLayerProps = {
    id: 'scenegraph-pbr-environment',
    data: [{position: [0, 0]}],
    scenegraph: gltf,
    _lighting: 'pbr',
    _imageBasedLightingEnvironment: environment
  };

  let checks = 0;
  await testLayerAsync({
    Layer: ScenegraphLayer,
    onError: err => expect(err).toBeFalsy(),
    testCases: [
      {
        props,
        onAfterUpdate: ({layer}) => {
          if (!layer.isLoaded) return;
          checks++;
          expect(getEnvironmentState(layer)).toEqual({
            define: undefined,
            bindings: {
              pbr_diffuseEnvSampler: environment.diffuseEnvSampler.texture,
              pbr_specularEnvSampler: environment.specularEnvSampler.texture,
              pbr_brdfLUT: environment.brdfLutTexture.texture
            },
            uniforms: pick(pbrScene.defaultUniforms)
          });
        }
      }
    ]
  });

  expect(checks, 'the test case made its checks').toBeGreaterThanOrEqual(1);
  Object.values(environment).forEach(texture => texture.destroy());
});

/** Selects the environment uniforms asserted by the tests. */
function pick({environmentIntensity, environmentRotation, environmentMipCount}) {
  return {environmentIntensity, environmentRotation, environmentMipCount};
}

test('ScenegraphLayer#uses upstream PBR surface, facing and view inputs', () => {
  expect(source).toContain('@builtin(front_facing) frontFacing: bool');
  expect(source).toContain('pbr_setFrontFacing(frontFacing)');
  expect(source).toContain('outputs.pbrUV1 = inputs.texCoords1');
  expect(source).toContain('inputs.vTexCoord, inputs.pbrUV1');
  expect(source).toContain('pbr_filterColorWithView(fragColor, viewDirection, environmentBasis)');
  expect(source).toContain('transpose(project_get_orientation_matrix(inputs.pbrAnchor))');
});

test('ScenegraphLayer#passes an orthographic direction and the flat environment up axis', () => {
  for (const {viewport, viewDirection, zUp} of [
    {
      viewport: new OrthographicViewport({width: 100, height: 100}),
      viewDirection: [0, 0, 1],
      zUp: 0
    },
    {
      viewport: new WebMercatorViewport({width: 100, height: 100}),
      viewDirection: [0, 0, 0],
      zUp: 1
    },
    {
      viewport: new OrbitView({orbitAxis: 'Y'}).makeViewport({
        width: 100,
        height: 100,
        viewState: {target: [0, 0, 0], zoom: 0}
      }),
      viewDirection: [0, 0, 0],
      zUp: 0
    }
  ]) {
    testLayer({
      Layer: ScenegraphLayer,
      viewport,
      testCases: [
        {
          props: {
            data: [{position: [0, 0, 0]}],
            getPosition: datum => datum.position,
            scenegraph: true,
            _lighting: 'pbr',
            getScene: (_scenegraph, {device, layer}) =>
              new GroupNode([
                new ModelNode({
                  model: new Model(device!, {
                    ...layer.getShaders(),
                    geometry: new CubeGeometry(),
                    isInstanced: true,
                    bufferLayout: layer.getAttributeManager()!.getBufferLayouts()
                  })
                })
              ])
          },
          onAfterUpdate: ({layer}) => {
            const {scenegraph} = layer.state.models[0].shaderInputs.getUniformValues();
            expect(
              Array.from(scenegraph.viewDirection as number[]).map(value => Math.sign(value) || 0)
            ).toEqual(viewDirection);
            expect(scenegraph.zUp).toBe(zUp);
          }
        }
      ],
      onError: error => expect(error).toBeFalsy()
    });
  }
});
