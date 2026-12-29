// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {AmbientLight, LightingEffect} from '@deck.gl/core';
import {_CameraLight as CameraLight, DirectionalLight, PointLight, log} from '@deck.gl/core';
import {_SunLight as SunLight} from '@deck.gl/core';
import {CompositeLayer, MapView, LayerManager, WebMercatorViewport} from '@deck.gl/core';
import {PolygonLayer} from '@deck.gl/layers';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {CubeGeometry} from '@luma.gl/engine';
import {equals, Matrix4} from '@math.gl/core/matrix';
import * as FIXTURES from 'deck.gl-test/data';
import {device} from '@deck.gl/test-utils/vitest';

const testViewport = new MapView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: -122, latitude: 37, zoom: 13}
});

function makeMockContext(device, layerManager) {
  return {
    device,
    deck: {
      _addDefaultShaderPlugin: layerManager.addDefaultShaderPlugin.bind(layerManager),
      _removeDefaultShaderPlugin: layerManager.removeDefaultShaderPlugin.bind(layerManager)
    }
  };
}

test('LightingEffect#constructor', () => {
  const lightingEffect = new LightingEffect();
  expect(lightingEffect, 'Lighting effect created').toBeTruthy();
  expect(lightingEffect.ambientLight, 'Default ambient light created').toBeTruthy();
  expect(lightingEffect.directionalLights.length, 'Default directional lights created').toBe(2);
});

test('LightingEffect#getShaderModuleProps', () => {
  const cameraLight = new CameraLight();
  const pointLight = new PointLight();
  const lightingEffect = new LightingEffect({cameraLight, pointLight});

  const layer = new PolygonLayer({
    data: FIXTURES.polygons.slice(0, 3),
    getPolygon: f => f,
    getFillColor: (f, {index}) => [index, 0, 0]
  });

  layer.context = {viewport: testViewport};
  pointLight.intensity = 2.0;
  pointLight.color = [255, 0, 0];

  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([layer]);

  const effectContext = makeMockContext(device, layerManager);
  lightingEffect.setup(effectContext);
  lightingEffect.preRender({
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport,
    viewports: [testViewport],
    pixelRatio: 1
  });

  const {lighting} = lightingEffect.getShaderModuleProps(layer);
  expect(lighting.lights.length, 'Lights are exported').toBe(2);
  expect(
    equals(lighting.lights[0].position, [0, 0, 0.018310546875]),
    'Camera light projection is ok'
  ).toBeTruthy();
  expect(lighting.lights[1].color, 'point light color is ok').toEqual([1, 0, 0]);
  expect(lighting.useByteColors).toBe(false);
  expect(pointLight.color, 'public light remains byte-valued').toEqual([255, 0, 0]);
  pointLight.color = [0, 128, 255];
  const updated = lightingEffect.getShaderModuleProps(layer);
  expect(updated.lighting.lights[1].color).toEqual([0, 128 / 255, 1]);

  expect(lighting.ambientLight, 'Lighting effect getGLParameters is ok').toBe(undefined);
  expect(lighting.directionalLights, 'Lighting effect getGLParameters is ok').toBe(undefined);
  expect(lighting.pointLights, 'Lighting effect getGLParameters is ok').toBe(undefined);

  lightingEffect.cleanup(effectContext);
  layerManager.finalize();
});

test('LightingEffect uses Deck color conventions for custom light colors', () => {
  const directional = new DirectionalLight({color: [0.5, 0.25, 1]});
  const ambient = new AmbientLight({color: [1, 0.5, 0.25]});
  const point = new PointLight({color: [0.25, 1, 0.5]});
  const defaultDirectional = new DirectionalLight();
  const effect = new LightingEffect({ambient, directional, point, defaultDirectional});
  const layer = new PolygonLayer();
  const manager = new LayerManager(device, {viewport: testViewport});
  manager.setProps({normalizedColors: true});
  manager.setLayers([layer]);

  const getColors = () =>
    effect.getShaderModuleProps(layer, {}).lighting.lights.map(light => light.color);
  expect(getColors()).toEqual([
    [1, 0.5, 0.25],
    [0.25, 1, 0.5],
    [0.5, 0.25, 1],
    [1, 1, 1]
  ]);
  expect(
    new LightingEffect().getShaderModuleProps(layer, {}).lighting.lights.map(light => light.color)
  ).toEqual([
    [1, 1, 1],
    [1, 1, 1],
    [1, 1, 1]
  ]);
  manager.setProps({normalizedColors: false});
  expect(getColors()).toEqual([
    [1 / 255, 0.5 / 255, 0.25 / 255],
    [0.25 / 255, 1 / 255, 0.5 / 255],
    [0.5 / 255, 0.25 / 255, 1 / 255],
    [1, 1, 1]
  ]);
  manager.finalize();
});

/** Creates a directional light that casts shadows when `castShadows` is set. */
function makeDirectionalLight(
  castShadows: boolean,
  color = [255, 255, 255] as [number, number, number]
) {
  return new DirectionalLight({color, intensity: 1.0, direction: [10, -20, -30], castShadows});
}

/** Creates a polygon layer with some fixture data. */
function makePolygonLayer() {
  return new PolygonLayer({
    data: FIXTURES.polygons.slice(0, 3),
    getPolygon: f => f,
    getFillColor: (f, {index}) => [index, 0, 0]
  });
}

test('DirectionalLight#castShadows maps the deprecated _shadow alias', () => {
  const deprecated = vi.spyOn(log, 'deprecated').mockReturnValue(() => {});
  try {
    expect(new DirectionalLight().castShadows, 'defaults to false').toBe(false);
    expect(new DirectionalLight({castShadows: true}).castShadows).toBe(true);
    expect(deprecated, 'castShadows does not warn').not.toHaveBeenCalled();

    const light = new DirectionalLight({_shadow: true});
    expect(light.castShadows, '_shadow maps to castShadows').toBe(true);
    expect(light.shadow, 'shadow reads castShadows').toBe(true);
    expect(deprecated).toHaveBeenCalledWith('_shadow', 'castShadows');
    expect(
      new DirectionalLight({_shadow: true, castShadows: false}).castShadows,
      'castShadows wins over _shadow'
    ).toBe(false);

    const sunLight = new SunLight({timestamp: 0, _shadow: true});
    expect(sunLight.castShadows, 'SunLight maps _shadow').toBe(true);
  } finally {
    deprecated.mockRestore();
  }
});

test('LightingEffect#setProps creates and releases the shadow renderer', () => {
  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([makePolygonLayer()]);
  const hasShadowModule = () =>
    layerManager.context.defaultShaderModules.some(module => module.name === 'deckShadowMap');

  const lightingEffect = new LightingEffect({dirLight: makeDirectionalLight(false)});
  const effectContext = makeMockContext(device, layerManager);
  lightingEffect.setup(effectContext);
  expect(lightingEffect.shadowRenderer, 'no renderer without casting lights').toBeFalsy();
  expect(hasShadowModule(), 'no shadow module without casting lights').toBe(false);
  expect(lightingEffect.useInPicking, 'skips picking without casting lights').toBe(false);

  lightingEffect.setProps({dirLight: makeDirectionalLight(true)});
  expect(lightingEffect.shadowRenderer, 'renderer is created').toBeTruthy();
  expect(hasShadowModule(), 'shadow module is added').toBe(true);
  expect(lightingEffect.useInPicking, 'joins picking to neutralize receivers').toBe(true);
  layerManager.updateLayers();

  lightingEffect.setProps({dirLight: makeDirectionalLight(false)});
  expect(lightingEffect.shadowRenderer, 'renderer is released').toBeFalsy();
  expect(lightingEffect.emptyShadowProps, 'neutral shadow props are released').toBeFalsy();
  expect(hasShadowModule(), 'shadow module is removed').toBe(false);
  expect(layerManager.needsUpdate(), 'layers are rebuilt without the shadow module').toBeTruthy();
  layerManager.updateLayers();

  lightingEffect.setProps({dirLight: makeDirectionalLight(true)});
  expect(lightingEffect.shadowRenderer, 'renderer is recreated').toBeTruthy();
  expect(hasShadowModule(), 'shadow module is added again').toBe(true);

  lightingEffect.cleanup(effectContext);
  expect(lightingEffect.shadowRenderer, 'cleanup releases the renderer').toBeFalsy();
  expect(hasShadowModule(), 'cleanup removes the shadow module').toBe(false);
  layerManager.finalize();
});

test('LightingEffect casts shadows only from lights with castShadows', () => {
  const red = makeDirectionalLight(false, [255, 0, 0]);
  const green = makeDirectionalLight(true, [0, 255, 0]);
  const blue = makeDirectionalLight(true, [0, 0, 255]);
  const lightingEffect = new LightingEffect({red, green, blue});
  expect(lightingEffect._getCastingLights()).toEqual([green, blue]);
});

test('LightingEffect warns and ignores casting lights beyond the renderer limit', () => {
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  try {
    const lights = Object.fromEntries(
      Array.from({length: 5}, (_, i) => [`light${i}`, makeDirectionalLight(true)])
    );
    const lightingEffect = new LightingEffect(lights);
    const castingLights = lightingEffect._getCastingLights();
    expect(castingLights, 'the first 4 lights cast').toEqual(Object.values(lights).slice(0, 4));
    expect(warn).toHaveBeenCalled();
  } finally {
    warn.mockRestore();
  }
});

test('LightingEffect#preRender renders shadow maps and resets the caster state', () => {
  const lightingEffect = new LightingEffect({
    dirLight0: makeDirectionalLight(true),
    dirLight1: new DirectionalLight({direction: [-10, -20, -30], castShadows: true})
  });
  const layer = makePolygonLayer();
  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([layer]);

  const effectContext = makeMockContext(device, layerManager);
  lightingEffect.setup(effectContext);
  layerManager.updateLayers();

  lightingEffect.preRender({
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport,
    viewports: [testViewport],
    pixelRatio: 1
  });

  expect(lightingEffect.shadowFrame, 'shadow maps are rendered').toBeTruthy();
  let modelCount = 0;
  for (const sublayer of layerManager.getLayers().filter(l => !l.isComposite)) {
    for (const model of sublayer.getModels()) {
      // Passes without this effect, such as the collision pass, must not draw casters.
      expect(model.shaderInputs.getUniformValues().deckShadowMap?.caster, model.id).toBe(0);
      modelCount++;
    }
  }
  expect(modelCount, 'casters were drawn').toBeGreaterThan(0);

  const picking = lightingEffect.getShaderModuleProps(layer, {}, 'picking:hover');
  expect(picking.lighting, 'picking keeps its own lighting').toBe(undefined);
  expect(picking.shadow, 'picking samples neutral shadow maps').toBe(
    lightingEffect.emptyShadowProps
  );
  const screen = lightingEffect.getShaderModuleProps(layer, {}, 'screen');
  expect(screen.shadow, 'screen samples this frame').toBe(lightingEffect.shadowFrame.shadow);
  expect(screen.lighting.lights.length).toBe(2);

  lightingEffect.cleanup(effectContext);
  layerManager.finalize();
  expect(lightingEffect.shadowFrame, 'cleanup releases the frame').toBeFalsy();
});

test('LightingEffect respects inherited and overridden composite shadowEnabled', () => {
  class MeshComposite extends CompositeLayer {
    static layerName = 'MeshComposite';

    renderLayers() {
      return new SimpleMeshLayer(this.getSubLayerProps({id: 'mesh'}), {
        data: [0],
        mesh: new CubeGeometry(),
        getPosition: [-122, 37, 0]
      });
    }
  }

  class NestedMeshComposite extends CompositeLayer {
    static layerName = 'NestedMeshComposite';

    renderLayers() {
      return new MeshComposite(this.getSubLayerProps({id: 'group'}));
    }
  }

  const layerManager = new LayerManager(device, {viewport: testViewport});
  const lightingEffect = new LightingEffect({dirLight: makeDirectionalLight(true)});
  const effectContext = makeMockContext(device, layerManager);
  const render = () =>
    lightingEffect.preRender({
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      viewports: [testViewport],
      pixelRatio: 1
    });
  const leaf = (id: string) =>
    layerManager.getLayers().find(layer => layer.id === `${id}-group-mesh`)!;

  try {
    const disabled = new NestedMeshComposite({id: 'disabled', shadowEnabled: false});
    const implicit = new NestedMeshComposite({id: 'implicit'});
    const override = new NestedMeshComposite({
      id: 'override',
      shadowEnabled: false,
      _subLayerProps: {group: {shadowEnabled: true}}
    });
    lightingEffect.setup(effectContext);
    layerManager.setLayers([disabled, implicit, override]);

    const disabledDraw = vi.spyOn(leaf('disabled'), 'draw');
    const implicitDraw = vi.spyOn(leaf('implicit'), 'draw');
    const overrideDraw = vi.spyOn(leaf('override'), 'draw');
    render();

    expect(lightingEffect.shadowFrame).toBeTruthy();
    expect(implicitDraw).toHaveBeenCalled();
    expect(overrideDraw).toHaveBeenCalled();
    expect(disabledDraw).not.toHaveBeenCalled();
    expect(lightingEffect.getShaderModuleProps(leaf('disabled'), {}, 'screen').shadow).toBe(
      lightingEffect.shadowFrame.shadow
    );

    layerManager.setLayers([disabled.clone({shadowEnabled: true}), implicit, override]);
    const enabledDraw = vi.spyOn(leaf('disabled'), 'draw');
    render();
    expect(enabledDraw).toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
    lightingEffect.cleanup(effectContext);
    layerManager.finalize();
  }
});

test('LightingEffect#preRender follows castShadows changes made after setProps', () => {
  const first = makeDirectionalLight(true);
  const second = makeDirectionalLight(false);
  const lightingEffect = new LightingEffect({first, second});
  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([makePolygonLayer()]);
  const effectContext = makeMockContext(device, layerManager);
  lightingEffect.setup(effectContext);
  layerManager.updateLayers();
  const render = () =>
    lightingEffect.preRender({
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      viewports: [testViewport],
      pixelRatio: 1
    });

  render();
  expect(lightingEffect.shadowFrame.shadow.directionalLights.length).toBe(1);

  second.castShadows = true;
  render();
  expect(lightingEffect.shadowFrame.shadow.directionalLights.length, 'second light casts').toBe(2);

  first.castShadows = false;
  second.castShadows = false;
  render();
  expect(lightingEffect.shadowFrame.shadow.directionalLights.length, 'no light casts').toBe(0);

  lightingEffect.cleanup(effectContext);
  layerManager.finalize();
});

test('LightingEffect#shadowQuality sets the shadow map size and samples', () => {
  const lightingEffect = new LightingEffect({light: makeDirectionalLight(true)});
  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([makePolygonLayer()]);
  const effectContext = makeMockContext(device, layerManager);
  lightingEffect.setup(effectContext);
  layerManager.updateLayers();
  const render = () => {
    lightingEffect.preRender({
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      viewports: [testViewport],
      pixelRatio: 1
    });
    return lightingEffect.shadowFrame.shadow;
  };

  const balanced = render();
  expect(balanced.quality, 'default').toBe('balanced');
  const {width: balancedSize} = balanced.directionalShadowTexture;

  lightingEffect.shadowQuality = 'low';
  const low = render();
  expect(low.quality, 'changes without setProps').toBe('low');
  expect(low.directionalShadowTexture.width).toBeLessThan(balancedSize);
  expect(render().directionalShadowTexture, 'keeps its maps').toBe(low.directionalShadowTexture);

  lightingEffect.shadowQuality = 'cinematic';
  expect(render().directionalShadowTexture.width).toBeGreaterThan(balancedSize);

  lightingEffect.cleanup(effectContext);
  layerManager.finalize();
});

test('LightingEffect#preRender sets up shadows when the first light starts casting', () => {
  const light = makeDirectionalLight(false);
  const lightingEffect = new LightingEffect({light});
  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([makePolygonLayer()]);
  const effectContext = makeMockContext(device, layerManager);
  lightingEffect.setup(effectContext);
  layerManager.updateLayers();
  const preRender = () =>
    lightingEffect.preRender({
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      viewports: [testViewport],
      pixelRatio: 1
    });

  light.castShadows = true;
  preRender();
  expect(lightingEffect.shadowRenderer, 'renderer is created').toBeTruthy();
  expect(layerManager.needsUpdate(), 'layers are rebuilt with the shadow module').toBeTruthy();
  expect(lightingEffect.shadowFrame, 'this frame draws no shadow maps').toBeFalsy();

  layerManager.updateLayers();
  preRender();
  expect(lightingEffect.shadowFrame, 'the next frame draws shadow maps').toBeTruthy();

  for (const [pass, receives] of [
    ['screen', true],
    ['terrain-cover-1', true],
    ['terrain-cover-picking-1', false],
    ['mask', false],
    ['collision-filter', false]
  ] as const) {
    const {shadow} = lightingEffect.getShaderModuleProps(layerManager.getLayers()[0], {}, pass);
    expect(shadow, pass).toBe(
      receives ? lightingEffect.shadowFrame.shadow : lightingEffect.emptyShadowProps
    );
  }

  lightingEffect.cleanup(effectContext);
  layerManager.finalize();
});

// Independently specified WGS84 lights must share the rendered geometry's reference.
test.each(['meter-offsets', 'lnglat-offsets'])(
  'PointLight retains the %s layer reference',
  coordinateSystem => {
    const viewport = new WebMercatorViewport({longitude: -120, latitude: 35, zoom: 14});
    const manager = new LayerManager(device, {viewport});
    const layer = new PolygonLayer({
      coordinateSystem,
      coordinateOrigin: [-122.45, 37.78, 0],
      modelMatrix: new Matrix4().translate([100, 200, 300]),
      data: []
    });
    try {
      manager.setLayers([layer]);
      const light = new PointLight({position: [-122.46, 37.8, 1000]});
      const result = light.getProjectedLight({layer}).position;
      expect(
        equals(result, [-0.014222222222187497, 0.03599369037291922, 0.016187212628251565])
      ).toBe(true);
    } finally {
      manager.finalize();
    }
  }
);

test('PointLight preserves offset altitude scaling below the Mercator auto-offset threshold', () => {
  const viewport = new WebMercatorViewport({longitude: -120, latitude: 35, zoom: 8});
  const manager = new LayerManager(device, {viewport});
  const layer = new PolygonLayer({
    coordinateSystem: 'meter-offsets',
    coordinateOrigin: [-122.45, 37.78, 0],
    data: []
  });
  try {
    manager.setLayers([layer]);
    const result = new PointLight({position: [-122.46, 37.8, 1000]}).getProjectedLight({
      layer
    }).position;
    expect(equals(result, [-0.014222222222187497, 0.03599369037291922, 0.016187212628251565])).toBe(
      true
    );
  } finally {
    manager.finalize();
  }
});
