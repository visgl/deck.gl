// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {log} from '@deck.gl/core';
import createMesh from '../../../modules/layers/src/bitmap-layer/create-mesh';

test('adaptive bitmap mesh rethrows a nonfinite refinement sample', () => {
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  try {
    const bounds = [
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0]
    ];
    // The sample at x = 1/8 is only reached after the first split.
    const transform = ([x, y, z]: number[]) => [x, x === 0.125 ? NaN : y + x * x, z];
    const scale: [number, number, number] = [1, 1, 1];
    expect(createMesh(bounds, 0, {transform, tolerance: 0.4, scale}).vertexCount).toBe(6);
    expect(() => createMesh(bounds, 0, {transform, tolerance: 0.1, scale})).toThrow(
      'Transform returned nonfinite coordinates'
    );
    expect(warn).not.toHaveBeenCalled();
  } finally {
    warn.mockRestore();
  }
});

test('adaptive bitmap mesh coarsens a tolerance that exceeds the vertex limit', () => {
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  try {
    const bounds = [
      [0, 0, 0],
      [0, 1000, 0],
      [1000, 1000, 0],
      [1000, 0, 0]
    ];
    const transform = ([x, y, z]: number[]) => [x, y + (x * x) / 1000, z];
    const mesh = createMesh(bounds, 0, {transform, tolerance: 0.01, scale: [1, 1, 1]});
    expect(mesh.positions.length / 3).toBeGreaterThan(4);
    expect(mesh.positions.length / 3).toBeLessThanOrEqual(65536);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'BitmapLayer: _projectionTolerance 0.01 needs too many vertices; using 0.04'
    );
  } finally {
    warn.mockRestore();
  }
});
