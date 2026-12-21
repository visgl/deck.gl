// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {Deck, GlobeViewport, WebMercatorViewport} from '@deck.gl/core';
import type {Viewport} from '@deck.gl/core';
import {Tile3DLayer} from '@deck.gl/geo-layers';
import {webgl2Adapter} from '@luma.gl/core/webgl';

const WIDTH = 400;
const HEIGHT = 300;

// Low, tilted camera, close enough that the root tile (about 500 m wide) is larger than the screen
const VIEW_STATE = {
  longitude: -75.61209423,
  latitude: 40.042530625,
  zoom: 17,
  pitch: 75,
  bearing: 20
};

/** Same as Tile3DLayer, but never skips a tile because of where the pick point is. */
class UnculledTile3DLayer extends Tile3DLayer {
  static layerName = 'UnculledTile3DLayer';
  filterSubLayer(context: Parameters<Tile3DLayer['filterSubLayer']>[0]): boolean {
    return super.filterSubLayer({...context, isPicking: false});
  }
}

/** Creates a Deck that renders the test tileset, and waits until it has loaded. */
function createDeck(LayerClass: typeof Tile3DLayer): {deck: Deck; loaded: Promise<void>} {
  const layer = new LayerClass({
    id: 'tiles',
    data: './test/data/3d-tiles/tileset.json',
    pickable: true,
    // Keep one level of detail so the same tiles are drawn in both runs
    loadOptions: {tileset: {maximumScreenSpaceError: 1e6}}
  });
  const deck = new Deck({
    deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
    width: WIDTH,
    height: HEIGHT,
    useDevicePixels: false,
    viewState: VIEW_STATE,
    controller: false,
    layers: [layer]
  });
  const loaded = new Promise<void>(resolve => {
    deck.setProps({
      onAfterRender: () => {
        // @ts-expect-error private member
        if (deck.layerManager && !deck.layerManager.needsUpdate() && layer.isLoaded) {
          resolve();
        }
      }
    });
  });
  return {deck, loaded};
}

/** Loads the tileset, picks a grid of points and releases the Deck, also when a step fails. */
async function pickTileset(LayerClass: typeof Tile3DLayer): Promise<Set<string>> {
  const {deck, loaded} = createDeck(LayerClass);
  try {
    await loaded;
    return pickGrid(deck);
  } finally {
    deck.finalize();
  }
}

function pickGrid(deck: Deck): Set<string> {
  const hits = new Set<string>();
  for (let x = 5; x < WIDTH; x += 10) {
    for (let y = 5; y < HEIGHT; y += 10) {
      if (deck.pickObject({x, y, radius: 0})) {
        hits.add(`${x},${y}`);
      }
    }
  }
  return hits;
}

test('Tile3DLayer#picking finds every tile that is drawn under the pick point', async () => {
  const expected = await pickTileset(UnculledTile3DLayer);
  const actual = await pickTileset(Tile3DLayer);

  expect(expected.size, 'the tile covers part of the screen').toBeGreaterThan(20);
  const missed = [...expected].filter(point => !actual.has(point));
  expect(
    missed,
    `${missed.length} of ${expected.size} pick points on the tile found nothing`
  ).toEqual([]);
});

test('Tile3DLayer#filterSubLayer skips tiles away from the pick area when picking', () => {
  const viewport = new WebMercatorViewport({
    width: WIDTH,
    height: HEIGHT,
    ...VIEW_STATE,
    pitch: 0,
    bearing: 0
  });
  const {longitude, latitude} = VIEW_STATE;
  const d = 0.0002;
  const tile = {
    selected: true,
    viewportIds: [viewport.id],
    content: {cartographicOrigin: [longitude, latitude, 0]},
    boundingBox: [
      [longitude - d, latitude - d, 0],
      [longitude + d, latitude + d, 50]
    ]
  };
  const layer = new Tile3DLayer({id: 'tiles'});
  const filter = (
    x: number,
    y: number,
    {isPicking = true, subLayerProps = {}, filterViewport = viewport as Viewport} = {}
  ) =>
    layer.filterSubLayer({
      layer: {props: {tile, ...subLayerProps}},
      viewport: filterViewport,
      isPicking,
      cullRect: {x, y, width: 1, height: 1}
    } as unknown as Parameters<Tile3DLayer['filterSubLayer']>[0]);

  expect(filter(WIDTH / 2, HEIGHT / 2), 'pick area inside the tile').toBe(true);
  expect(filter(0, 0), 'pick area outside the tile').toBe(false);
  expect(filter(0, 0, {isPicking: false}), 'not picking').toBe(true);

  // The right edge of the tile on screen, which its top corners set, and a pick area 6 pixels past it
  const edgeX = Math.max(
    ...[-d, d].map(dy => viewport.project([longitude + d, latitude + dy, 50])[0])
  );
  const pastEdge = Math.ceil(edgeX) + 6;
  expect(filter(pastEdge, HEIGHT / 2), '6 pixels past the edge of a mesh').toBe(false);
  expect(
    filter(pastEdge, HEIGHT / 2, {subLayerProps: {pointSize: 10, sizeUnits: 'pixels'}}),
    '6 pixels past the edge, inside 10-pixel points'
  ).toBe(true);
  expect(
    filter(0, 0, {subLayerProps: {pointSize: 1, sizeUnits: 'meters'}}),
    'points sized in meters'
  ).toBe(true);

  const globe = new GlobeViewport({width: WIDTH, height: HEIGHT, longitude, latitude, zoom: 3});
  // GlobeViewport ids differ from the Web Mercator viewport's
  tile.viewportIds.push(globe.id);
  expect(filter(0, 0, {filterViewport: globe}), 'a globe viewport').toBe(true);
});
