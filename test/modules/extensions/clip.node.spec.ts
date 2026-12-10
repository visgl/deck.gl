// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import type {Layer} from '@deck.gl/core';
import {PROJECTION_MODE} from '../../../modules/core/src/shaderlib/project/constants';
import ClipExtension, {
  type ClipExtensionProps,
  type ClipModuleProps
} from '../../../modules/extensions/src/clip/clip-extension';

/** Gets the clip uniforms with a controlled result for each projected sample. */
function getClipUniforms(projectPosition: (position: number[]) => number[]): ClipModuleProps {
  const layer = {
    props: {clipBounds: [0, 0, 4, 4]},
    context: {viewport: {projectionMode: PROJECTION_MODE.CUSTOM_GEOSPATIAL, scale: 1}},
    state: {clipByInstance: false},
    projectPosition,
    usePositionTransforms: () => ({transform: null})
  } as unknown as Layer<Required<ClipExtensionProps>>;
  return new ClipExtension().getAggregationShaderProps.call(layer).clip;
}

test.each([NaN, Infinity])('ClipExtension drops an outline vertex with %s', invalid => {
  const clip = getClipUniforms(position => {
    const [x, y] = position;
    return x === 4 && y === 0 ? [invalid, -100, 0] : position;
  });

  expect(clip.bounds).toEqual([0, 0, 4, 4]);
  expect(clip.polygonSize).toBe(3);
  expect(clip.polygon.slice(0, 2)).toEqual([
    [0, 0, 4, 4],
    [0, 4, 0, 0]
  ]);
});

test('ClipExtension clips to a rectangle when only two opposite corners are finite', () => {
  const clip = getClipUniforms(([x, y, z]) => [x === y ? x : NaN, y, z]);

  expect(clip.bounds).toEqual([0, 0, 4, 4]);
  expect(clip.polygonSize).toBe(0);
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
