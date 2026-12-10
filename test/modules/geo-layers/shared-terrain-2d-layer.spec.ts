// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {OrthographicViewport} from '@deck.gl/core';
import {Tileset2D} from '@deck.gl/geo-layers';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {Terrain2DLayer} from '@deck.gl/proposals/layers';
import {testLayerAsync} from '@deck.gl/test-utils/vitest';
import {TerrainSource, type TerrainSourceTile} from '@loaders.gl/tiles/terrain';
import {expect, it, vi} from 'vitest';

it('uses one decoded terrain request across layer consumers and renders a tile-local mesh', async () => {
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
  try {
    for (const id of ['left', 'right']) {
      let checkedMesh = false;
      await testLayerAsync({
        Layer: Terrain2DLayer,
        viewport: new OrthographicViewport({
          id,
          width: 20,
          height: 20,
          target: [40, 50],
          zoom: 0
        }),
        testCases: [
          {
            props: {id, data: tileset, viewIds: [id]},
            onAfterUpdate: ({layer, subLayers}) => {
              if (!layer.isLoaded) return;
              checkedMesh = true;
              expect(subLayers).toHaveLength(1);
              const meshLayer = subLayers[0] as SimpleMeshLayer;
              expect(meshLayer).toBeInstanceOf(SimpleMeshLayer);
              expect(meshLayer.props.coordinateSystem).toBe('cartesian');
              expect(meshLayer.props.data).toEqual([{position: [32, 48, 0]}]);
              expect(meshLayer.props.mesh).toHaveProperty('vertexCount', 6);
            }
          }
        ]
      });
      expect(checkedMesh).toBe(true);
    }
    expect(loadTile).toHaveBeenCalledTimes(1);
  } finally {
    tileset.finalize();
    source.tileset.finalize();
  }
});
