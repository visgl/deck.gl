// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {_GlobeViewport as GlobeViewport} from '@deck.gl/core';
import {getOSMTileIndices} from '../../../../modules/geo-layers/src/tileset-2d/tile-2d-traversal';

/** Returns true if the tile contains the position. */
function isTileAt({x, y, z}: {x: number; y: number; z: number}, [lng, lat]: number[]): boolean {
  const scale = 2 ** z;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const mercatorY = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
  return x === Math.floor(((lng + 180) / 360) * scale) && y === Math.floor(mercatorY * scale);
}

test.each([
  {name: 'below sea level', altitude: -400, zRange: [-450, -350]},
  {name: 'above sea level', altitude: 4000, zRange: [3950, 4050]},
  {name: 'below and above the camera', altitude: 0, zRange: [0, 1000]}
])('GlobeViewport selects the tile of terrain $name', ({altitude, zRange}) => {
  const center = [35.5, 31.5];
  const viewport = new GlobeViewport({
    width: 800,
    height: 600,
    longitude: center[0],
    latitude: center[1],
    position: [0, 0, altitude],
    zoom: 19
  });
  const tiles = getOSMTileIndices(viewport, 19, zRange as [number, number]);
  expect(tiles.filter(tile => isTileAt(tile, center))).toHaveLength(1);
});

test('GlobeViewport selects the tile of content that is visible above the horizon', () => {
  const viewport = new GlobeViewport({
    width: 800,
    height: 600,
    longitude: 0,
    latitude: 4,
    zoom: 7,
    pitch: 60
  });
  const position = [0.01, 16.7, 10000];
  const [x, y] = viewport.project(position);
  expect(x > 0 && x < 800 && y > 0 && y < 600).toBe(true);
  const tiles = getOSMTileIndices(viewport, 7, [10000, 10000]);
  expect(tiles.filter(tile => isTileAt(tile, position))).toHaveLength(1);
});
