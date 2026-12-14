// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expectTypeOf} from 'vitest';
import type {GeoJSONTable} from '@loaders.gl/core/schema';
import {Tileset2D} from '@loaders.gl/tiles/tileset-2d';
import {
  _MVT2DLayer as MVT2DLayer,
  type MVT2DData,
  type MVT2DTileContent
} from '@deck.gl/geo-layers';

test('MVT2DLayer distinguishes cached content from render-ready arrays', () => {
  const arrays = new Tileset2D<MVT2DData>({getTileData: async () => []});
  const tables = new Tileset2D<GeoJSONTable>({getTileData: async () => null});
  const mixed = new Tileset2D<MVT2DTileContent>({getTileData: async () => []});
  new MVT2DLayer({data: arrays});
  new MVT2DLayer({data: tables});
  new MVT2DLayer({
    data: mixed,
    onTileLoad: tile => {
      const content = tile.content;
      if (!content) return;
      // @ts-expect-error Source-owned tiles may contain a table.
      content.map(feature => feature.id);
      if (!Array.isArray(content)) expectTypeOf(content).toEqualTypeOf<GeoJSONTable>();
    },
    renderSubLayers: ({data, tile}) => {
      expectTypeOf(data).toEqualTypeOf<MVT2DData>();
      expectTypeOf(tile.content).toEqualTypeOf<MVT2DTileContent | null>();
      return null;
    }
  });
});
