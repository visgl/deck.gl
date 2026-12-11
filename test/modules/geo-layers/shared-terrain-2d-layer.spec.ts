// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {LayerManager, OrthographicViewport} from '@deck.gl/core';
import {Tileset2D, _Terrain2DLayer as Terrain2DLayer} from '@deck.gl/geo-layers';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {device} from '@deck.gl/test-utils/vitest';
import {TerrainSource, type TerrainSourceTile} from '@loaders.gl/tiles/terrain';
import {expect, it, vi} from 'vitest';

it('shares one decoded terrain tile and keeps the remaining consumer mounted', async () => {
  const loadTile = vi.fn(async () => ({
    width: 2,
    height: 2,
    heights: new Float32Array([0, 1, 2, 3]),
    origin: [32, 48] as const,
    columnStep: [1, 0] as const,
    rowStep: [0, 1] as const,
    registration: 'vertex' as const,
    heightReference: 'ellipsoid'
  }));
  const source = new TerrainSource({metadata: {minZoom: 0, maxZoom: 0}, loadTile});
  const tileset = new Tileset2D<TerrainSourceTile>({tileSource: source});
  const viewport = new OrthographicViewport({
    id: 'main',
    width: 20,
    height: 20,
    target: [40, 50],
    zoom: 0
  });
  const layerManager = new LayerManager(device, {viewport});
  const first = new Terrain2DLayer({id: 'first', data: tileset});
  const second = new Terrain2DLayer({id: 'second', data: tileset});
  try {
    layerManager.setLayers([first, second]);
    await vi.waitFor(() => {
      layerManager.updateLayers();
      expect(first.getSubLayers()).toHaveLength(1);
      expect(second.getSubLayers()).toHaveLength(1);
    });

    const firstMesh = first.getSubLayers()[0];
    const secondMesh = second.getSubLayers()[0] as SimpleMeshLayer;
    expect(firstMesh).toBeInstanceOf(SimpleMeshLayer);
    expect(secondMesh).toBeInstanceOf(SimpleMeshLayer);
    expect(secondMesh.props.mesh).not.toBe((firstMesh as SimpleMeshLayer).props.mesh);
    expect(secondMesh.props.coordinateSystem).toBe('cartesian');
    expect(secondMesh.props.data).toEqual([{position: [32, 48, 0]}]);
    expect(secondMesh.props.mesh).toHaveProperty('vertexCount', 6);

    layerManager.setLayers([second]);
    layerManager.updateLayers();
    expect(second.isLoaded).toBe(true);
    expect(second.getSubLayers()).toEqual([secondMesh]);
    expect(secondMesh.state.model).toBeDefined();
    expect(loadTile).toHaveBeenCalledTimes(1);
  } finally {
    layerManager.finalize();
    tileset.finalize();
    source.tileset.finalize();
  }
});
