// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {MapView, OrthographicView, LayerManager} from 'deck.gl';

import {SolidPolygonLayer} from '@deck.gl/layers';
import {CollisionFilterExtension} from '@deck.gl/extensions';
import MaskEffect from '@deck.gl/extensions/mask/mask-effect';
import CollisionFilterEffect, {
  getCollisionGridOffset
} from '@deck.gl/extensions/collision-filter/collision-filter-effect';
import * as FIXTURES from 'deck.gl-test/data';
import {device} from '@deck.gl/test-utils/vitest';

const testViewport = new MapView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: -122, latitude: 37, zoom: 13}
});
const testViewport2 = new MapView().makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: -100, latitude: 37, zoom: 13}
});

class TestLayer extends SolidPolygonLayer {
  get isLoaded() {
    return this._isLoadedOverride === undefined ? super.isLoaded : this._isLoadedOverride;
  }
}

const TEST_LAYER = new TestLayer({
  data: FIXTURES.polygons.slice(0, 3),
  getPolygon: f => f,
  extensions: [new CollisionFilterExtension()],
  collisionGroup: 'COLLISION_GROUP'
});

const PRERENDEROPTIONS = {
  pass: 'screen',
  preRenderStats: {},
  viewports: [testViewport]
};

test('CollisionFilterEffect#constructor', () => {
  const collisionFilterEffect = new CollisionFilterEffect();
  expect(collisionFilterEffect, 'Collision filter effect created').toBeTruthy();
  expect(
    collisionFilterEffect.useInPicking,
    'Collision filter effect enabled for picking render'
  ).toBeTruthy();
  expect(
    collisionFilterEffect.collisionFBOs,
    'Collision filter effect created with no passes'
  ).toEqual({});
  expect(
    collisionFilterEffect.channels,
    'Collision filter effect created with no channels'
  ).toEqual({});
  collisionFilterEffect.cleanup();
});

test('CollisionFilterEffect#cleanup', () => {
  const collisionFilterEffect = new CollisionFilterEffect();

  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([TEST_LAYER]);
  layerManager.updateLayers();

  collisionFilterEffect.setup({device});
  collisionFilterEffect.preRender({
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport,
    ...PRERENDEROPTIONS
  });

  expect(collisionFilterEffect.collisionFilterPass, 'CollisionFilterPass is created').toBeTruthy();
  expect(
    collisionFilterEffect.collisionFBOs['COLLISION_GROUP'],
    'Collision FBO is created'
  ).toBeTruthy();
  expect(collisionFilterEffect.dummyCollisionMap, 'Dummy collision map is created').toBeTruthy();
  expect(collisionFilterEffect.channels['COLLISION_GROUP'], 'Channel is created').toBeTruthy();
  expect(collisionFilterEffect.lastViewport, 'Last viewport is saved').toBe(testViewport);

  collisionFilterEffect.cleanup();

  expect(collisionFilterEffect.collisionFBOs, 'Collision FBOs is removed').toEqual({});
  expect(collisionFilterEffect.dummyCollisionMap, 'Dummy collision map is deleted').toBeFalsy();
  expect(collisionFilterEffect.channels, 'Channels are removed').toEqual({});
  expect(collisionFilterEffect.lastViewport, 'Last viewport is deleted').toBeFalsy();

  layerManager.finalize();
});

test('CollisionFilterEffect#update', () => {
  const collisionFilterEffect = new CollisionFilterEffect();
  collisionFilterEffect.setup({device});

  const TEST_LAYER_2 = TEST_LAYER.clone({id: 'test-layer-2'});
  const TEST_LAYER_DIFFERENT_GROUP = TEST_LAYER.clone({
    id: 'test-layer-different-group',
    collisionGroup: 'COLLISION_GROUP_2'
  });

  const layerManager = new LayerManager(device, {viewport: testViewport});

  const preRenderWithLayers = (layers, description) => {
    console.log(description);
    layerManager.setLayers(layers);
    layerManager.updateLayers();

    collisionFilterEffect.preRender({
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      ...PRERENDEROPTIONS
    });
  };

  preRenderWithLayers([TEST_LAYER], 'Initial render');
  let parameters = collisionFilterEffect.getShaderModuleProps(TEST_LAYER).collision;
  expect(parameters.collisionFBO, 'collision map is in parameters').toBeTruthy();
  expect(parameters.dummyCollisionMap, 'dummy collision map is in parameters').toBeTruthy();

  preRenderWithLayers([TEST_LAYER, TEST_LAYER_2], 'Add second collision layer');
  parameters = collisionFilterEffect.getShaderModuleProps(TEST_LAYER).collision;
  expect(parameters.collisionFBO, 'collision map is in parameters').toBeTruthy();
  expect(parameters.dummyCollisionMap, 'dummy collision map is in parameters').toBeTruthy();
  parameters = collisionFilterEffect.getShaderModuleProps(TEST_LAYER_2).collision;
  expect(parameters.collisionFBO, 'collision map is in parameters').toBeTruthy();
  expect(parameters.dummyCollisionMap, 'dummy collision map is in parameters').toBeTruthy();

  preRenderWithLayers([TEST_LAYER_2], 'Remove first layer');
  parameters = collisionFilterEffect.getShaderModuleProps(TEST_LAYER_2).collision;
  expect(parameters.collisionFBO, 'collision map is in parameters').toBeTruthy();
  expect(parameters.dummyCollisionMap, 'dummy collision map is in parameters').toBeTruthy();

  preRenderWithLayers(
    [TEST_LAYER_2, TEST_LAYER_DIFFERENT_GROUP],
    'Add layer with different collision group'
  );
  parameters = collisionFilterEffect.getShaderModuleProps(TEST_LAYER_2).collision;
  expect(parameters.collisionFBO, 'collision map is in parameters').toBeTruthy();
  expect(parameters.dummyCollisionMap, 'dummy collision map is in parameters').toBeTruthy();
  parameters = collisionFilterEffect.getShaderModuleProps(TEST_LAYER_DIFFERENT_GROUP).collision;
  expect(parameters.collisionFBO, 'collision map is in parameters').toBeTruthy();
  expect(parameters.dummyCollisionMap, 'dummy collision map is in parameters').toBeTruthy();

  collisionFilterEffect.cleanup();
  layerManager.finalize();
});

// Render test using makeSpy to check CollisionFilterPass.render is called including with didRender from Mask
test('CollisionFilterEffect#render', () => {
  const collisionFilterEffect = new CollisionFilterEffect();
  collisionFilterEffect.setup({device});

  const layerManager = new LayerManager(device, {viewport: testViewport});
  const TEST_LAYER_2 = TEST_LAYER.clone({id: 'test-layer-2'});

  const preRenderWithLayers = (layers, description, opts) => {
    console.log(description);
    layerManager.setLayers(layers);
    layerManager.updateLayers();

    collisionFilterEffect.preRender({
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      ...PRERENDEROPTIONS,
      ...opts
    });
  };

  preRenderWithLayers([TEST_LAYER], 'Initial render');
  const collisionFilterPass = collisionFilterEffect.collisionFilterPass;
  expect(collisionFilterPass, 'CollisionFilterPass is created').toBeTruthy();
  const spy = vi.spyOn(collisionFilterPass, 'render');

  preRenderWithLayers([TEST_LAYER], 'Initial render');
  expect(spy, 'Should not render if nothing changes').toHaveBeenCalledTimes(0);

  preRenderWithLayers([TEST_LAYER, TEST_LAYER_2], 'add one layer');
  expect(spy, 'Should render when layer added').toHaveBeenCalledTimes(1);

  preRenderWithLayers([TEST_LAYER], 'remove one layer');
  expect(spy, 'Should render when layer removed').toHaveBeenCalledTimes(2);

  preRenderWithLayers([TEST_LAYER], 'change viewport', {viewports: [testViewport2]});
  expect(spy, 'Should render when viewport changes').toHaveBeenCalledTimes(3);

  TEST_LAYER._isLoadedOverride = false;
  preRenderWithLayers([TEST_LAYER], 'isLoaded changed', {viewports: [testViewport2]});
  expect(spy, 'Should render when isLoaded changes').toHaveBeenCalledTimes(4);

  preRenderWithLayers([TEST_LAYER], 'mask effect rendered', {
    viewports: [testViewport2],
    effects: [new MaskEffect()],
    preRenderStats: {'mask-effect': {didRender: true}}
  });
  expect(spy, 'Should render when mask effect renders').toHaveBeenCalledTimes(5);

  preRenderWithLayers([TEST_LAYER], 'mask effect not rendered', {
    viewports: [testViewport2],
    effects: [new MaskEffect()],
    preRenderStats: {'mask-effect': {didRender: false}}
  });
  expect(spy, 'Should not render when mask effect does not render').toHaveBeenCalledTimes(5);

  const [width, height] = device.canvasContext!.getDrawingBufferSize();
  const sizeSpy = vi
    .spyOn(device.canvasContext!, 'getDrawingBufferSize')
    .mockReturnValue([width * 4, height * 4]);
  preRenderWithLayers([TEST_LAYER], 'canvas resized', {viewports: [testViewport2]});
  expect(spy, 'Should render when canvas size changes').toHaveBeenCalledTimes(6);
  const collisionFBO = collisionFilterEffect.collisionFBOs['COLLISION_GROUP'];
  expect(
    [collisionFBO.width, collisionFBO.height],
    'Collision FBO is sized from the drawing buffer'
  ).toEqual([width * 2, height * 2]);

  preRenderWithLayers([TEST_LAYER], 'canvas size unchanged', {viewports: [testViewport2]});
  expect(spy, 'Should not render when canvas size is unchanged').toHaveBeenCalledTimes(6);
  sizeSpy.mockRestore();

  collisionFilterEffect.cleanup();
  layerManager.finalize();
});

/** Returns the fraction of `value` in [0, 1). */
function fract(value: number): number {
  return value - Math.floor(value);
}

/**
 * Returns the texel position of the world origin, after the grid offset, in a collision map of
 * `mapWidth` x `mapHeight`. The x and y parts must be texel centers (fraction 0.5).
 */
function getOriginTexel(viewport, origin: number[], gridOffset: number[], mapWidth, mapHeight) {
  const [x, y] = viewport.project(origin);
  return [
    (x * mapWidth) / viewport.width + (gridOffset[0] * mapWidth) / 2,
    (y * mapHeight) / viewport.height - (gridOffset[1] * mapHeight) / 2
  ];
}

// Two viewports of the same size and zoom must each get their own grid phase, also when they are
// drawn in turns, and a pan of one viewport must not change the phase of the other.
test('CollisionFilterEffect#grid phase follows the current viewport only', () => {
  const mapSize = {width: 50, height: 40};
  const cases = [
    {
      name: 'OrthographicView',
      origin: [0, 0, 0],
      make: (target: number[]) =>
        new OrthographicView().makeViewport({
          width: 100,
          height: 80,
          viewState: {target, zoom: 0}
        }),
      a: [0.13, 0.41, 0],
      b: [20.77, -3.29, 0],
      // Pan by 0.3 pixels in x and 0.2 pixels in y
      aPanned: [0.13 - 0.3, 0.41 - 0.2, 0]
    },
    {
      name: 'MapView',
      // Common-space origin of the Web Mercator projection
      origin: [-180, 85.0511287798066],
      make: ([longitude, latitude]: number[]) =>
        new MapView().makeViewport({
          width: 100,
          height: 80,
          viewState: {longitude, latitude, zoom: 13}
        }),
      a: [-122.4001, 37.7801],
      b: [-122.3907, 37.7713],
      aPanned: [-122.40011, 37.78012]
    }
  ];

  for (const {name, origin, make, a, b, aPanned} of cases) {
    const viewportA = make(a);
    const viewportB = make(b);
    const viewportAPanned = make(aPanned);
    const offsetA = getCollisionGridOffset(viewportA, mapSize);
    const offsetB = getCollisionGridOffset(viewportB, mapSize);
    expect(offsetA, `${name}: views have different phases`).not.toEqual(offsetB);

    for (const [viewport, offset, label] of [
      [viewportA, offsetA, 'A'],
      [viewportB, offsetB, 'B'],
      [viewportAPanned, getCollisionGridOffset(viewportAPanned, mapSize), 'A panned']
    ] as const) {
      const texel = getOriginTexel(viewport, origin, offset, mapSize.width, mapSize.height);
      expect(fract(texel[0]), `${name} ${label}: origin x is on a texel center`).toBeCloseTo(
        0.5,
        6
      );
      expect(fract(texel[1]), `${name} ${label}: origin y is on a texel center`).toBeCloseTo(
        0.5,
        6
      );
    }

    // Draw the two views in turns, then pan only view A
    const effect = new CollisionFilterEffect();
    effect.setup({device});
    const layerManager = new LayerManager(device, {viewport: viewportA});
    layerManager.setLayers([TEST_LAYER]);
    layerManager.updateLayers();
    const preRender = viewport =>
      effect.preRender({
        layers: layerManager.getLayers(),
        onViewportActive: layerManager.activateViewport,
        pass: 'screen',
        preRenderStats: {},
        viewports: [viewport]
      });
    // The first call creates the collision map, the second draws it
    preRender(viewportA);
    const collisionFBO = effect.collisionFBOs['COLLISION_GROUP'];
    const spy = vi.spyOn(effect.collisionFilterPass, 'renderCollisionMap');
    const getDrawnOffset = () => spy.mock.lastCall![1].shaderModuleProps.collision.gridOffset;
    const getLayerOffset = viewport => {
      layerManager.activateViewport(viewport);
      return effect.getShaderModuleProps(layerManager.getLayers()[0]).collision.gridOffset;
    };

    const sequence = [viewportB, viewportA, viewportB, viewportA, viewportAPanned, viewportB];
    for (const viewport of sequence) {
      preRender(viewport);
      const expected = getCollisionGridOffset(viewport, collisionFBO);
      expect(getDrawnOffset(), `${name}: map is drawn with the phase of its view`).toEqual(
        expected
      );
      expect(getLayerOffset(viewport), `${name}: layer reads with the phase of its view`).toEqual(
        expected
      );
    }
    expect(spy, `${name}: each view change draws the map`).toHaveBeenCalledTimes(sequence.length);
    expect(
      getCollisionGridOffset(viewportB, collisionFBO),
      `${name}: a pan of view A does not change the phase of view B`
    ).toEqual(getCollisionGridOffset(make(b), collisionFBO));
    expect(
      getCollisionGridOffset(viewportAPanned, collisionFBO),
      `${name}: the phase of view A follows the pan`
    ).not.toEqual(getCollisionGridOffset(viewportA, collisionFBO));

    effect.cleanup();
    layerManager.finalize();
  }
});

test('CollisionFilterEffect#collision map has a whole size when the canvas size is odd', () => {
  const effect = new CollisionFilterEffect();
  effect.setup({device});
  const layerManager = new LayerManager(device, {viewport: testViewport});
  const size = vi.spyOn(device.canvasContext!, 'getDrawingBufferSize').mockReturnValue([101, 81]);
  try {
    layerManager.setLayers([TEST_LAYER]);
    layerManager.updateLayers();
    effect.preRender({
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport,
      pass: 'screen',
      preRenderStats: {},
      viewports: [testViewport]
    });
    const collisionFBO = effect.collisionFBOs['COLLISION_GROUP'];
    const {texture} = collisionFBO.colorAttachments[0];
    expect([collisionFBO.width, collisionFBO.height]).toEqual([50, 40]);
    expect([texture.width, texture.height]).toEqual([50, 40]);
  } finally {
    size.mockRestore();
    effect.cleanup();
    layerManager.finalize();
  }
});

test('CollisionFilterEffect#render ignores the layerFilter of one draw', () => {
  const deckLayerFilter = vi.fn(() => true);
  const collisionFilterEffect = new CollisionFilterEffect();
  collisionFilterEffect.setup({device, deck: {props: {layerFilter: deckLayerFilter}}} as any);

  const layerManager = new LayerManager(device, {viewport: testViewport});
  layerManager.setLayers([TEST_LAYER.clone({id: 'collision-layer-slot-a'})]);
  layerManager.updateLayers();

  // Create the pass, then spy on the next collision map render
  collisionFilterEffect.preRender({
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport,
    ...PRERENDEROPTIONS
  });
  const spy = vi.spyOn(collisionFilterEffect.collisionFilterPass, 'render');

  // An interleaved overlay draws one map slot with a filter for that slot only
  const slotLayerFilter = vi.fn(() => false);
  collisionFilterEffect.preRender({
    layers: layerManager.getLayers(),
    onViewportActive: layerManager.activateViewport,
    ...PRERENDEROPTIONS,
    viewports: [testViewport2],
    layerFilter: slotLayerFilter
  });

  expect(spy, 'Collision map renders').toHaveBeenCalledTimes(1);
  expect(spy.mock.calls[0][0].layerFilter, 'Collision map uses the deck layerFilter').toBe(
    deckLayerFilter
  );
  expect(slotLayerFilter, 'The layerFilter of the draw is not called').not.toHaveBeenCalled();
  expect(deckLayerFilter, 'The deck layerFilter is called').toHaveBeenCalled();

  collisionFilterEffect.cleanup();
  layerManager.finalize();
});
