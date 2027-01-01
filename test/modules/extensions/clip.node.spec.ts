// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {_CustomProjectionView as CustomProjectionView, log} from '@deck.gl/core';
import type {Layer} from '@deck.gl/core';
import {PROJECTION_MODE} from '../../../modules/core/src/shaderlib/project/constants';
import {WGS84_CRS} from '../../../modules/core/src/utils/crs';
import ClipExtension, {
  type ClipExtensionProps,
  type ClipModuleProps
} from '../../../modules/extensions/src/clip/clip-extension';

/** Gets the clip uniforms with a controlled result for each projected sample. */
function getClipUniforms(
  projectPosition: (position: number[]) => number[],
  clipBounds: NonNullable<ClipExtensionProps['clipBounds']> = [0, 0, 4, 4]
): ClipModuleProps {
  const layer = {
    props: {clipBounds},
    context: {viewport: {projectionMode: PROJECTION_MODE.CUSTOM_GEOSPATIAL, scale: 1}},
    internalState: {sourceCrs: WGS84_CRS},
    state: {clipByInstance: false},
    projectPosition,
    usePositionTransforms: () => ({transform: null})
  } as unknown as Layer<Required<ClipExtensionProps>>;
  return new ClipExtension().getAggregationShaderProps.call(layer).clip;
}

test('ClipExtension projects WebGPU geometry into the aggregation viewport', () => {
  const viewport = {projectionMode: PROJECTION_MODE.CUSTOM_GEOSPATIAL, scale: 1};
  const aggregatorViewport = {...viewport, scale: 8};
  const layer = {
    props: {clipBounds: [0, 0, 4, 4]},
    context: {viewport},
    internalState: {sourceCrs: WGS84_CRS},
    state: {clipByInstance: false, aggregatorType: 'webgpu', aggregatorViewport},
    projectPosition: ([x, y]: number[], options?: {viewport?: unknown}) =>
      options?.viewport === aggregatorViewport ? [x - 10, y - 20, 0] : [x, y, 0],
    usePositionTransforms: () => ({transform: null})
  } as unknown as Layer<Required<ClipExtensionProps>>;
  const {clip} = new ClipExtension().getAggregationShaderProps.call(layer);
  expect(clip.polygonSize).toBe(4);
  expect(clip.polygon?.slice(0, 2)).toEqual([
    [-10, -20, -6, -20],
    [-6, -16, -10, -16]
  ]);
  expect(clip.bounds).toEqual([-10, -20, -6, -16]);
});

test('ClipExtension shears a Cartesian clip polygon in the WebGPU aggregation viewport', () => {
  const aggregatorViewport = {isGeospatial: false, scale: 8};
  const layer = {
    props: {
      clipBounds: [0, 0, 4, 4],
      modelMatrix: [1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    },
    context: {viewport: {isGeospatial: false, scale: 1}},
    state: {clipByInstance: false, aggregatorType: 'webgpu', aggregatorViewport},
    projectPosition: ([x, y]: number[], options?: {viewport?: unknown}) =>
      options?.viewport === aggregatorViewport ? [x + y - 10, y - 20, 0] : [x + y, y, 0]
  } as unknown as Layer<Required<ClipExtensionProps>>;
  const {clip} = new ClipExtension().getAggregationShaderProps.call(layer);
  expect(clip.polygonSize).toBe(4);
  expect(clip.polygon?.slice(0, 2)).toEqual([
    [-10, -20, -6, -20],
    [-2, -16, -6, -16]
  ]);
  expect(clip.bounds).toEqual([-10, -20, -2, -16]);
});

test.each([NaN, Infinity])('ClipExtension drops an outline vertex with %s', invalid => {
  const clip = getClipUniforms(position => {
    const [x, y] = position;
    return x === 4 && y === 0 ? [invalid, -100, 0] : position;
  });

  expect(clip.bounds).toEqual([0, 0, 4, 4]);
  expect(clip.polygonSize).toBe(3);
  expect(clip.polygon?.slice(0, 2)).toEqual([
    [0, 0, 4, 4],
    [0, 4, 0, 0]
  ]);
});

test('ClipExtension clips to a rectangle when only two opposite corners are finite', () => {
  const clip = getClipUniforms(([x, y, z]) => [x === y ? x : NaN, y, z]);

  expect(clip.bounds).toEqual([0, 0, 4, 4]);
  expect(clip.polygonSize).toBe(0);
});

test('ClipExtension sends no polygon when the shader does not read it', () => {
  const rectangle = getClipUniforms(([x, y, z]) => [x === y ? x : NaN, y, z]);
  expect(rectangle).toEqual({bounds: [0, 0, 4, 4], worldWidth: 0, polygonSize: 0});

  const skipped = getClipUniforms(() => [NaN, Infinity, 0]);
  expect(skipped).toEqual({bounds: [0, 0, 0, 0], worldWidth: 0, polygonSize: -1});
});

test('ClipExtension skips clipping when no finite rectangle is available', () => {
  const clip = getClipUniforms(([x, y, z]) => [y === 0 ? x : NaN, y, z]);

  expect(clip.bounds.every(Number.isFinite)).toBe(true);
  expect(clip.polygonSize).toBe(-1);
});

test('ClipExtension skips clipping when no finite vertices remain', () => {
  const clip = getClipUniforms(() => [NaN, Infinity, 0]);

  expect(clip.bounds.every(Number.isFinite)).toBe(true);
  expect(clip.polygonSize).toBe(-1);
});

test.for([
  {name: 'Equal Earth', crs: '+proj=eqearth +datum=WGS84 +units=m'},
  {name: 'EPSG:3857', crs: 'EPSG:3857'}
])('ClipExtension skips crossing bounds in $name', async ({crs}) => {
  const view = new CustomProjectionView({crs});
  await view.initialize();
  const viewport = view.makeViewport({
    width: 256,
    height: 256,
    viewState: {center: [0, 0, 0], zoom: 0}
  })!;
  const projectPosition = viewport.projectPosition.bind(viewport);
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  try {
    const clip = getClipUniforms(projectPosition, [170, -20, -170, 20]);
    expect(clip.polygonSize).toBe(-1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('clipBounds cross the antimeridian'));

    const west = getClipUniforms(projectPosition, [-180, -20, -170, 20]);
    const east = getClipUniforms(projectPosition, [170, -20, 180, 20]);
    const [centerX] = projectPosition([0, 0]);
    expect(west.polygonSize).toBeGreaterThanOrEqual(4);
    expect(east.polygonSize).toBeGreaterThanOrEqual(4);
    expect(west.bounds[2]).toBeLessThan(centerX);
    expect(east.bounds[0]).toBeGreaterThan(centerX);
    expect(warn).toHaveBeenCalledTimes(1);
    // The same interval can be supplied continuously in either world copy.
    expect(getClipUniforms(projectPosition, [170, -20, 190, 20]).polygonSize).toBe(-1);
    expect(getClipUniforms(projectPosition, [-190, -20, -170, 20]).polygonSize).toBe(-1);
  } finally {
    warn.mockRestore();
  }
});

test('ClipExtension keeps crossing bounds in polar stereographic', async () => {
  const view = new CustomProjectionView({
    crs: '+proj=stere +lat_0=90 +lat_ts=70 +lon_0=-45 +datum=WGS84 +units=m'
  });
  await view.initialize();
  const viewport = view.makeViewport({
    width: 256,
    height: 256,
    viewState: {center: [180, 75, 0], zoom: 4}
  })!;
  const clip = getClipUniforms(viewport.projectPosition.bind(viewport), [170, 70, -170, 80]);
  expect(clip.polygonSize).toBeGreaterThanOrEqual(4);
});
