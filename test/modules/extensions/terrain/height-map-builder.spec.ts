// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {HeightMapBuilder} from '@deck.gl/extensions/terrain/height-map-builder';
import {createRenderTarget} from '@deck.gl/extensions/terrain/utils';
import {WebMercatorViewport, GlobeViewport} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {device} from '@deck.gl/test-utils/vitest';
import {LifecycleTester} from '../utils';
import type {Device} from '@luma.gl/core';
import type {Layer} from '@deck.gl/core';

test('HeightMapBuilder projects preprojected bounds without reapplying transforms', () => {
  const viewport = new WebMercatorViewport({
    width: 400,
    height: 300,
    longitude: 0,
    latitude: 0,
    zoom: 0
  });
  const packedCrs = {id: 'packed'};
  const projectPosition = vi.fn((position: number[], _options: unknown) => position);
  const layer = {
    getBounds: () => [
      [-1, -1, -2],
      [1, 1, 3]
    ],
    state: {preproject: true, packedCrs},
    props: {},
    projectPosition
  } as unknown as Layer;
  const builder = new HeightMapBuilder({type: 'webgpu'} as Device);
  builder.shouldUpdate({layers: [layer], viewport});
  expect(projectPosition).toHaveBeenCalledTimes(10);
  for (const [, options] of projectPosition.mock.calls) {
    expect(options).toMatchObject({
      sourceCrs: packedCrs,
      modelMatrix: null,
      coordinateOrigin: [0, 0, 0]
    });
  }
  expect(builder.heightRange[0]).toBeLessThan(-2);
  expect(builder.heightRange[1]).toBeGreaterThan(3);
});

test('HeightMapBuilder#diffing', async () => {
  const lifecycle = new LifecycleTester();
  let viewport = new WebMercatorViewport({
    width: 400,
    height: 300,
    longitude: -50,
    latitude: 0,
    zoom: 0
  });
  let terrainLayer = new ScatterplotLayer();

  await lifecycle.update({viewport, layers: [terrainLayer]});

  const heightMap = new HeightMapBuilder(terrainLayer.context.device);

  expect(
    heightMap.shouldUpdate({layers: [terrainLayer], viewport}),
    'Height map should not require update'
  ).toBeFalsy();
  expect(heightMap.renderViewport, 'renderViewport is disabled').toBeFalsy();

  terrainLayer = new ScatterplotLayer({
    data: [
      [-90, -40.97989806962013],
      [0, 0]
    ],
    getPosition: d => d
  });
  await lifecycle.update({viewport, layers: [terrainLayer]});

  expect(
    heightMap.shouldUpdate({layers: [terrainLayer], viewport}),
    'Height map needs update (bounds changed)'
  ).toBeTruthy();
  expect(heightMap.bounds, 'Cartesian bounds').toEqual([128, 192, 256, 256]);
  expect(heightMap.renderViewport, 'renderViewport is populated').toBeTruthy();

  expect(
    heightMap.shouldUpdate({layers: [terrainLayer], viewport}),
    'Height map should not require update'
  ).toBeFalsy();

  viewport = new WebMercatorViewport({
    width: 400,
    height: 300,
    longitude: -50,
    latitude: 0,
    zoom: 1
  });
  expect(
    heightMap.shouldUpdate({layers: [terrainLayer], viewport}),
    'Height map needs update (viewport changed)'
  ).toBeTruthy();

  heightMap.delete();
  lifecycle.finalize();
});

test('HeightMapBuilder#diffing#globe', async () => {
  const lifecycle = new LifecycleTester();
  const viewport = new GlobeViewport({
    width: 400,
    height: 300,
    longitude: -50,
    latitude: 0,
    zoom: 0
  });
  const terrainLayer = new ScatterplotLayer({
    data: [
      [-90, -40.97989806962013],
      [0, 0]
    ],
    getPosition: d => d
  });

  await lifecycle.update({viewport, layers: [terrainLayer]});

  const heightMap = new HeightMapBuilder(terrainLayer.context.device);
  expect(
    heightMap.shouldUpdate({layers: [terrainLayer], viewport}),
    'Height map needs update'
  ).toBeTruthy();
  expect(heightMap.bounds, 'Mercator bounds').toEqual([128, 192, 256, 256]);
  expect(heightMap.renderViewport instanceof WebMercatorViewport, 'Render viewport').toBeTruthy();

  heightMap.delete();
  lifecycle.finalize();
});

test.each([
  ['WebMercatorViewport', WebMercatorViewport],
  ['GlobeViewport', GlobeViewport]
] as const)('HeightMapBuilder#padding keeps its size in pixels in %s', async (_, ViewportType) => {
  const lifecycle = new LifecycleTester();
  const [longitude, latitude] = [8, 46.5];
  const makeViewport = (zoom: number) =>
    new ViewportType({width: 400, height: 300, longitude, latitude, zoom});
  const layer = new ScatterplotLayer({data: [[longitude, latitude]], getPosition: d => d});
  await lifecycle.update({viewport: makeViewport(8), layers: [layer]});

  const heightMap = new HeightMapBuilder(layer.context.device);
  for (const zoom of [8, 11, 4]) {
    const viewport = makeViewport(zoom);
    expect(heightMap.shouldUpdate({layers: [layer], viewport, padding: 32})).toBe(true);
    const [minX, minY, maxX, maxY] = heightMap.bounds!;
    expect((maxX - minX) * viewport.scale, `Width at zoom ${zoom}`).toBeCloseTo(64);
    expect((maxY - minY) * viewport.scale, `Height at zoom ${zoom}`).toBeCloseTo(64);
  }

  heightMap.delete();
  lifecycle.finalize();
});

test('HeightMapBuilder#delete releases the height map texture', async () => {
  const lifecycle = new LifecycleTester();
  const viewport = new WebMercatorViewport({
    width: 400,
    height: 300,
    longitude: -50,
    latitude: 0,
    zoom: 0
  });
  const terrainLayer = new ScatterplotLayer({
    data: [
      [-90, -40.97989806962013],
      [0, 0]
    ],
    getPosition: d => d
  });
  await lifecycle.update({viewport, layers: [terrainLayer]});

  const heightMap = new HeightMapBuilder(terrainLayer.context.device);
  heightMap.shouldUpdate({layers: [terrainLayer], viewport});
  const fbo = heightMap.getRenderFramebuffer()!;

  // TerrainPass resizes the height map before drawing into it
  const initialTexture = fbo.colorAttachments[0].texture;
  fbo.resize({width: 256, height: 256});
  expect(initialTexture.destroyed, 'resize() releases the replaced texture').toBe(true);

  const texture = fbo.colorAttachments[0].texture;
  heightMap.delete();
  expect(texture.destroyed, 'delete() releases the height map texture').toBe(true);

  lifecycle.finalize();
});

test('createRenderTarget#releases the height map depth texture', () => {
  // The WebGPU height map also writes depth (see HeightMapBuilder.getRenderFramebuffer)
  const fbo = createRenderTarget(device, {id: 'height-map', float: true, depth: true});
  const getTextures = () => [fbo.colorAttachments[0].texture, fbo.depthStencilAttachment!.texture];

  const initialTextures = getTextures();
  fbo.resize({width: 256, height: 256});
  expect(
    initialTextures.map(texture => texture.destroyed),
    'resize() releases the replaced textures'
  ).toEqual([true, true]);

  const textures = getTextures();
  fbo.destroy();
  expect(
    textures.map(texture => texture.destroyed),
    'destroy() releases the color and depth textures'
  ).toEqual([true, true]);
});
