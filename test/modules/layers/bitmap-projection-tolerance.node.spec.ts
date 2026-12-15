// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {log, OrthographicViewport, WebMercatorViewport, type Viewport} from '@deck.gl/core';
import LayerState from '../../../modules/core/src/lib/layer-state';
import {resolveCRS} from '../../../modules/core/src/utils/crs';
import BitmapLayer from '../../../modules/layers/src/bitmap-layer/bitmap-layer';
import createMesh from '../../../modules/layers/src/bitmap-layer/create-mesh';

/** Build the bounds mesh with real preprojection and without GPU resources. */
class TestBitmapLayer extends BitmapLayer {
  /** Name used by the layer lifecycle. */
  static override layerName = 'TestBitmapLayer';

  /** Prepare the viewport and source CRS, then build the CPU mesh. */
  async createMesh(viewport: Viewport) {
    Object.assign(this, {context: {viewport, layerManager: {setNeedsUpdate() {}}}, state: {}});
    this.internalState = new LayerState({layer: this, attributeManager: null});
    this._setSourceCrs(await resolveCRS(this.props.coordinateSystem));
    expect(this.state.packedCrs?.coordinateFrame).toBe('geographic');
    return this._createMesh();
  }
}

test('Mercator adaptive bitmap refines near a polar center', async () => {
  const viewport = new WebMercatorViewport({latitude: 80});
  const layer = new TestBitmapLayer({
    bounds: [1000, -600000, 3000, 600000],
    coordinateSystem: '+proj=stere +lat_0=90 +lat_ts=70 +lon_0=-45 +datum=WGS84 +units=m',
    _projectionTolerance: 10000
  });
  const mesh = await layer.createMesh(viewport);
  expect(mesh.positions.length / 3).toBeGreaterThan(4);
});

test.each([
  // The 255-by-255 grid uses all 65,536 seed vertices.
  {resolution: 400000, tolerance: 10_000_000},
  // The loose tolerance allows the first quad to pass the error probes.
  {resolution: 0, tolerance: 40_000_000}
])(
  'Mercator adaptive bitmap rejects an antimeridian jump at $resolution resolution',
  async ({resolution, tolerance}) => {
    const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    try {
      const viewport = new WebMercatorViewport({resolution});
      const layer = new TestBitmapLayer({
        bounds: [820000, 0, 845500, 25500],
        coordinateSystem: 'EPSG:32660',
        _projectionTolerance: tolerance
      });
      await expect(layer.createMesh(viewport).then(() => undefined)).rejects.toThrow(
        'crosses the Mercator antimeridian'
      );
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  }
);

test('Mercator adaptive bitmap accepts wide continuous edges', async () => {
  const layer = new TestBitmapLayer({
    bounds: [10, 250, 502, 260],
    coordinateSystem: 'OSMTile512',
    _projectionTolerance: 100
  });
  const mesh = await layer.createMesh(new WebMercatorViewport());
  expect(mesh.positions.length / 3).toBe(4);
});

test('adaptive bitmap rejects geographic packing in an orthographic viewport', async () => {
  const viewport = new OrthographicViewport({width: 800, height: 600});
  const layer = new TestBitmapLayer({
    bounds: [285000, 4120000, 1399000, 4583000],
    coordinateSystem: 'EPSG:32626',
    _projectionTolerance: 100
  });
  await expect(layer.createMesh(viewport)).rejects.toThrow(
    '_projectionTolerance requires projected coordinates with linear units'
  );
});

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
