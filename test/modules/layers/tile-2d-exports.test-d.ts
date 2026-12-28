// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expectTypeOf, test} from 'vitest';
import type {Viewport} from '@deck.gl/core';
import * as geo from '@deck.gl/geo-layers';
import * as deck from 'deck.gl';
import {Tileset2D, type Tileset2DAdapter} from '@loaders.gl/tiles/tileset-2d';

test('classic imports and loaders.gl adapters use separate tilesets', () => {
  expectTypeOf(deck._Tileset2D).toEqualTypeOf(geo._Tileset2D);
  expectTypeOf(deck._Tile2DHeader).toEqualTypeOf(geo._Tile2DHeader);
  expectTypeOf<deck._TileLoadProps>().toEqualTypeOf<geo._TileLoadProps>();
  expectTypeOf<deck._Tileset2DProps>().toEqualTypeOf<geo._Tileset2DProps>();
  const adapter: Tileset2DAdapter<Viewport> = geo.tile2DDeckAdapter;
  const tileset = new Tileset2D<string, Viewport>({adapter, getTileData: () => 'tile'});
  new deck._Tile2DLayer<string>({data: tileset});
  // @ts-expect-error The classic tileset cannot serve as a loaders.gl cache.
  new geo._Tile2DLayer<string>({data: new geo._Tileset2D<string>({getTileData: () => 'tile'})});
});
