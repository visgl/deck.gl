// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {Deck, GlobeViewport, WebMercatorViewport} from '@deck.gl/core';
import type {Viewport} from '@deck.gl/core';
import {Tile3DLayer} from '@deck.gl/geo-layers';
import type {Tile3DLayerProps} from '@deck.gl/geo-layers';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {Ellipsoid} from '@math.gl/geospatial/ellipsoid';
import {makeOBBFromRegion} from '@math.gl/geospatial/globe';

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

/** Props of the test tileset in the repo, seen from VIEW_STATE */
const SAMPLE_TILESET = {
  data: './test/data/3d-tiles/tileset.json',
  // Keep one level of detail so the same tiles are drawn in both runs
  loadOptions: {tileset: {maximumScreenSpaceError: 1e6}}
};

/** [west, south, east, north] in degrees */
type Bounds = [number, number, number, number];

/** Props of a tileset with one point cloud tile that fills `bounds` and has points at `lngLats` */
function makePointTileset(bounds: Bounds, lngLats: [number, number][]) {
  const origin = Ellipsoid.WGS84.cartographicToCartesian([...lngLats[0], 0]);
  const positions = new Float32Array(
    lngLats.flatMap(lngLat =>
      Ellipsoid.WGS84.cartographicToCartesian([...lngLat, 0]).map((x, i) => x - origin[i])
    )
  );
  const featureTable = JSON.stringify({
    POINTS_LENGTH: lngLats.length,
    POSITION: {byteOffset: 0}
  }).padEnd(60);
  const byteLength = 28 + featureTable.length + positions.byteLength;
  const files = {
    'points.pnts': new Blob([
      'pnts',
      new Uint32Array([1, byteLength, featureTable.length, positions.byteLength, 0, 0]),
      featureTable,
      positions
    ]),
    'tileset.json': JSON.stringify({
      asset: {version: '1.0'},
      geometricError: 1e6,
      root: {
        boundingVolume: {region: [...bounds.map(x => (x * Math.PI) / 180), 0, 50]},
        geometricError: 0,
        refine: 'ADD',
        transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...origin, 1],
        content: {uri: 'points.pnts'}
      }
    })
  };
  const fetch = async (url: string) => new Response(files[url.split('/').pop()!]);
  return {data: 'http://localhost/tileset.json', loadOptions: {core: {fetch, worker: false}}};
}

/** Creates a Deck that renders a tileset, and waits until it has loaded. */
function createDeck(
  LayerClass: typeof Tile3DLayer,
  layerProps: Partial<Tile3DLayerProps>,
  viewState: typeof VIEW_STATE
): {deck: Deck; loaded: Promise<void>} {
  const layer = new LayerClass({
    data: '',
    ...layerProps,
    id: 'tiles',
    pickable: true
  });
  const deck = new Deck({
    deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
    width: WIDTH,
    height: HEIGHT,
    useDevicePixels: false,
    viewState,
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
async function pickTileset(
  LayerClass: typeof Tile3DLayer,
  layerProps: Partial<Tile3DLayerProps>,
  viewState: typeof VIEW_STATE
): Promise<Set<string>> {
  const {deck, loaded} = createDeck(LayerClass, layerProps, viewState);
  try {
    await loaded;
    return pickGrid(deck);
  } finally {
    deck.finalize();
  }
}

/** Expects Tile3DLayer to find every pick point that hits a tile when no tile is skipped. */
async function expectNoMissedPicks(
  layerProps: Partial<Tile3DLayerProps>,
  viewState: typeof VIEW_STATE
): Promise<void> {
  const expected = await pickTileset(UnculledTile3DLayer, layerProps, viewState);
  const actual = await pickTileset(Tile3DLayer, layerProps, viewState);

  expect(expected.size, 'the tile covers part of the screen').toBeGreaterThan(20);
  const missed = [...expected].filter(point => !actual.has(point));
  expect(
    missed,
    `${missed.length} of ${expected.size} pick points on the tile found nothing`
  ).toEqual([]);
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
  await expectNoMissedPicks(SAMPLE_TILESET, VIEW_STATE);
});

test('Tile3DLayer#picking finds the near edge of a 1 degree tile', async () => {
  // Content is drawn on a plane at the tile's center, so the edge is tens of meters away from its
  // longitude and latitude
  const south = 39.5;
  const edge = Array.from({length: 101}, (_, i): [number, number] => [(i - 50) / 500, south]);
  await expectNoMissedPicks(
    {...makePointTileset([-0.5, south, 0.5, south + 1], edge), pointSize: 5},
    {longitude: 0, latitude: south, zoom: 12, pitch: 75, bearing: 0}
  );
});

test('Tile3DLayer#picking finds points that are enlarged by perspective', async () => {
  const viewState = {...VIEW_STATE, bearing: 0};
  const viewport = new WebMercatorViewport({width: WIDTH, height: HEIGHT, ...viewState});
  // At the bottom of the screen, close to the camera, a point is drawn larger than `pointSize`
  const [longitude, latitude] = viewport.unproject([WIDTH / 2, HEIGHT - 20]);
  const d = 1e-6;
  await expectNoMissedPicks(
    {
      ...makePointTileset(
        [longitude - d, latitude - d, longitude + d, latitude + d],
        [[longitude, latitude]]
      ),
      pointSize: 40
    },
    viewState
  );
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
  const boundingVolume = makeOBBFromRegion(
    [longitude - d, latitude - d, longitude + d, latitude + d, 0, 50],
    Ellipsoid.WGS84,
    {units: 'degrees'}
  );
  const tile = {
    selected: true,
    viewportIds: [viewport.id],
    content: {cartesianOrigin: boundingVolume.center},
    boundingVolume
  };
  const layer = new Tile3DLayer({id: 'tiles'});
  const filter = (
    x: number,
    y: number,
    {isPicking = true, subLayerProps = {}, filterViewport = viewport as Viewport} = {}
  ) =>
    layer.filterSubLayer({
      layer: {
        props: {
          tile,
          coordinateSystem: 'meter-offsets',
          coordinateOrigin: Ellipsoid.WGS84.cartesianToCartographic(boundingVolume.center),
          ...subLayerProps
        }
      },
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
  const metersPerPixel = viewport.metersPerPixel;
  expect(
    filter(pastEdge, HEIGHT / 2, {
      subLayerProps: {pointSize: 10 * metersPerPixel, sizeUnits: 'meters'}
    }),
    '6 pixels past the edge, inside points as large as 10 pixels in meters'
  ).toBe(true);
  expect(
    filter(pastEdge, HEIGHT / 2, {
      subLayerProps: {pointSize: metersPerPixel, sizeUnits: 'meters'}
    }),
    '6 pixels past the edge, outside points as large as 1 pixel in meters'
  ).toBe(false);
  // Applications can move a tile by changing the origin of its content
  expect(
    filter(WIDTH / 2, HEIGHT / 2, {
      subLayerProps: {coordinateOrigin: [longitude + 0.01, latitude, 0]}
    }),
    'pick area inside the original place of a tile that was moved'
  ).toBe(false);
  expect(
    filter(0, 0, {subLayerProps: {coordinateSystem: 'lnglat-offsets'}}),
    'content that is not in meter offsets'
  ).toBe(true);

  const globe = new GlobeViewport({width: WIDTH, height: HEIGHT, longitude, latitude, zoom: 3});
  // GlobeViewport ids differ from the Web Mercator viewport's
  tile.viewportIds.push(globe.id);
  expect(
    filter(WIDTH / 2, HEIGHT / 2, {filterViewport: globe}),
    'pick area inside the tile on a globe'
  ).toBe(true);
  expect(filter(0, 0, {filterViewport: globe}), 'pick area outside the tile on a globe').toBe(
    false
  );
});
