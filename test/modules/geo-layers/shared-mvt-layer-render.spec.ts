// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Tileset2D} from '@loaders.gl/tiles/tileset-2d';
import {Deck, MapView, GlobeView, OrthographicView} from '@deck.gl/core';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {expect, test, vi} from 'vitest';
import {_MVT2DLayer as MVT2DLayer, _Tile2DLayer as Tile2DLayer} from '@deck.gl/geo-layers';
import {GeoJsonLayer} from '@deck.gl/layers';
import {Matrix4} from '@math.gl/core/matrix';
import {lngLatToWorld} from '@math.gl/geospatial/web-mercator';

/** Simultaneous projection modes must draw and pick regardless of activation order. */
test('one MVT layer renders simultaneous map and globe views in either order', async () => {
  const parent = document.createElement('div');
  document.body.append(parent);
  const tileset = new Tileset2D({
    maxZoom: 0,
    getTileData: async () => [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0.45, 0.45],
              [0.55, 0.45],
              [0.55, 0.55],
              [0.45, 0.55],
              [0.45, 0.45]
            ]
          ]
        }
      }
    ]
  });
  let deck: Deck<any> | undefined;
  let capture: ((counts: number[]) => void) | undefined;
  const frame = () =>
    new Promise<number[]>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('No simultaneous loaded frame')), 20000);
      capture = counts => {
        clearTimeout(timer);
        capture = undefined;
        resolve(counts);
      };
    });
  const map = new MapView({id: 'map', x: 0, width: '50%'});
  const globe = new GlobeView({id: 'globe', x: '50%', width: '50%'});
  const layers = () => [
    new MVT2DLayer({
      id: 'mixed',
      data: tileset,
      pickable: true,
      getFillColor: [255, 0, 0],
      stroked: false,
      parameters: {cullMode: 'none'}
    })
  ];
  try {
    const ready = frame();
    deck = new Deck({
      parent,
      width: 256,
      height: 128,
      useDevicePixels: false,
      deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
      views: [map, globe],
      initialViewState: {longitude: 0, latitude: 0, zoom: 0},
      layers: layers(),
      onError: error => {
        throw error;
      },
      onAfterRender: () => {
        if (!capture || !(deck as any)?.layerManager.getLayers().every(layer => layer.isLoaded))
          return;
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 128;
        const context = canvas.getContext('2d')!;
        context.drawImage(deck!.getCanvas()!, 0, 0);
        const pixels = context.getImageData(0, 0, 256, 128).data;
        const counts = [0, 0];
        for (let y = 0; y < 128; y++)
          for (let x = 0; x < 256; x++) {
            const i = (y * 256 + x) * 4;
            if (pixels[i] > 200 && pixels[i + 1] < 60 && pixels[i + 2] < 60)
              counts[x < 128 ? 0 : 1]++;
          }
        capture(counts);
      }
    });
    const assertViews = (counts: number[]) => {
      expect(counts.every(count => count > 20)).toBe(true);
      for (const x of [64, 192]) {
        const info = deck!.pickObject({x, y: 64});
        expect(info?.object).toBeTruthy();
        expect(info!.object.geometry.coordinates[0][0][0]).toBeCloseTo(-18, 5);
      }
    };
    assertViews(await ready);
    const reversed = frame();
    deck.setProps({views: [globe, map], layers: layers()});
    assertViews(await reversed);
  } finally {
    const device = deck?.device;
    deck?.finalize();
    device?.destroy();
    (device?.handle as WebGL2RenderingContext | undefined)
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
    tileset.finalize();
    parent.remove();
  }
}, 90000);

/** A real Deck, rather than a mocked getter, drives view retention and cache reuse. */
test('shared consumers follow real Deck view removal, renaming and recreation', async () => {
  const parent = document.createElement('div');
  document.body.append(parent);
  const getTileData = vi.fn(async () => []);
  const tileset = new Tileset2D({getTileData});
  let deck: Deck<any> | undefined;
  const viewState = {
    main: {longitude: 0, latitude: 0, zoom: 4},
    mini: {longitude: 90, latitude: 0, zoom: 5},
    mini2: {longitude: 90, latitude: 0, zoom: 5}
  };
  const createDeck = () =>
    new Deck({
      parent,
      width: 256,
      height: 256,
      deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
      views: [new MapView({id: 'main'}), new MapView({id: 'mini'})],
      viewState,
      layers: [new Tile2DLayer({id: 'lifecycle', data: tileset, renderSubLayers: () => null})]
    });
  const wait = async (count: number) => {
    await vi.waitFor(
      () => {
        expect(tileset.stats.get('Consumers').count).toBe(count);
        expect(tileset.loadingTiles.length).toBe(0);
      },
      {timeout: 20000}
    );
  };
  const destroy = () => {
    const device = deck?.device;
    deck?.finalize();
    device?.destroy();
    (device?.handle as WebGL2RenderingContext | undefined)
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
    deck = undefined;
  };
  try {
    deck = createDeck();
    await wait(2);
    deck.setProps({views: [new MapView({id: 'main'})]});
    await wait(1);
    expect(tileset.selectedTiles!.every(tile => tile.zoom === 4)).toBe(true);
    deck.setProps({views: [new MapView({id: 'main'}), new MapView({id: 'mini2'})]});
    await wait(2);
    const ids = () =>
      Array.from((deck as any).layerManager.getLayers()[0].state.tilesetViews.keys());
    expect(ids().sort()).toEqual(['main', 'mini2']);
    const requests = getTileData.mock.calls.length;
    const cached = tileset.tiles.length;
    destroy();
    expect(tileset.stats.get('Consumers').count).toBe(0);
    expect(tileset.tiles).toHaveLength(cached);
    deck = createDeck();
    await wait(2);
    expect(getTileData).toHaveBeenCalledTimes(requests);
  } finally {
    destroy();
    tileset.finalize();
    parent.remove();
  }
}, 90000);

/** A real deck.gl view switch must redraw geographic content without decoding it again. */
test('shared MVT consumers draw in map, globe and map again', async () => {
  const parent = document.createElement('div');
  document.body.append(parent);
  let deck: Deck<any> | undefined;
  let requests = 0;
  const fetch = async (_url: string, options: any) => {
    requests++;
    expect(options.loadOptions.mvt.coordinates).toBe('local');
    return [
      {
        type: 'Feature',
        properties: {layerName: 'water'},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0.45, 0.45],
              [0.55, 0.45],
              [0.55, 0.55],
              [0.45, 0.55],
              [0.45, 0.45]
            ]
          ]
        }
      }
    ];
  };
  const loader = new MVT2DLayer({data: 'https://example.com/{z}/{x}/{y}.pbf', fetch});
  const tileset = new Tileset2D({...loader._getTilesetOptions(), maxZoom: 0});
  const getLayers = () => [
    new MVT2DLayer({
      id: 'fills',
      pickable: true,
      data: tileset,
      filled: true,
      stroked: false,
      getFillColor: [255, 0, 0],
      parameters: {cullMode: 'none'}
    }),
    new MVT2DLayer({
      id: 'outlines',
      data: tileset,
      filled: false,
      stroked: true,
      getLineColor: [255, 0, 0],
      getLineWidth: 2,
      lineWidthUnits: 'pixels',
      parameters: {cullMode: 'none'}
    })
  ];
  let complete: (() => void) | undefined;
  let latest = '';
  let modeName = 'map';
  const waitFrame = () =>
    new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error(`No loaded red frame in ${modeName}: ${latest}`)),
        30000
      );
      complete = () => {
        clearTimeout(timeout);
        resolve();
      };
    });
  try {
    const ready = waitFrame();
    deck = new Deck({
      parent,
      width: 128,
      height: 128,
      useDevicePixels: false,
      deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
      views: new MapView({id: 'view'}),
      initialViewState: {longitude: 0, latitude: 0, zoom: 0},
      layers: getLayers(),
      onError: error => {
        throw error;
      },
      onAfterRender: () => {
        if (
          !complete ||
          !(deck as any)?.layerManager.getLayers().every((layer: any) => layer.isLoaded)
        )
          return;
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const context = canvas.getContext('2d')!;
        context.drawImage(deck!.getCanvas()!, 0, 0);
        const pixels = context.getImageData(0, 0, 128, 128).data;
        let red = 0;
        for (let i = 0; i < pixels.length; i += 4)
          if (pixels[i] > 200 && pixels[i + 1] < 60 && pixels[i + 2] < 60) red++;
        latest += ` red=${red} requests=${requests}`;
        if (red > 20) {
          const done = complete;
          complete = undefined;
          done();
        }
      }
    });
    await ready;
    const checkPicking = () => {
      const info = deck!.pickObject({x: 64, y: 64});
      expect(info?.object).toBeTruthy();
      const ring = info!.object.geometry.coordinates[0];
      expect(ring[0][0]).toBeCloseTo(-18, 5);
      expect(
        ring.every(
          ([longitude, latitude]) => Math.abs(longitude) <= 180 && Math.abs(latitude) <= 90
        )
      ).toBe(true);
    };
    checkPicking();
    for (const mode of ['globe', 'map'] as const) {
      modeName = mode;
      const loaded = waitFrame();
      deck.setProps({
        views: mode === 'globe' ? new GlobeView({id: 'view'}) : new MapView({id: 'view'}),
        layers: getLayers()
      });
      await loaded;
      checkPicking();
    }
    expect(requests).toBe(1);
  } finally {
    const device = deck?.device;
    deck?.finalize();
    device?.destroy();
    // Deck.finalize removes its canvas but does not release the browser context.
    // Leave room for other tests in the shared headless browser.
    (device?.handle as WebGL2RenderingContext | undefined)
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
    tileset.finalize();
    parent.remove();
  }
  // Software WebGL shader compilation can exceed the unit-test timeout.
}, 90000);

/** Guards the off-center latitude error without double-applying viewport height scaling. */
test('low-zoom MVT extrusions match geographic geometry at off-center latitudes', async () => {
  const parent = document.createElement('div');
  document.body.append(parent);
  const ring = [
    [-0.5, 59.75],
    [0.5, 59.75],
    [0.5, 60.25],
    [-0.5, 60.25],
    [-0.5, 59.75]
  ];
  const geographic = [
    {type: 'Feature', properties: {}, geometry: {type: 'Polygon', coordinates: [ring]}}
  ];
  const local = [
    {
      ...geographic[0],
      geometry: {
        type: 'Polygon',
        coordinates: [
          ring.map(position => {
            const [x, y] = lngLatToWorld(position);
            return [x / 512, 1 - y / 512];
          })
        ]
      }
    }
  ];
  const tileset = new Tileset2D({maxZoom: 0, getTileData: async () => local});
  const style = {
    extruded: true,
    getElevation: 100000,
    getFillColor: [255, 0, 0],
    stroked: false,
    material: false,
    parameters: {cullMode: 'none' as const}
  };
  let deck: Deck<any> | undefined;
  let capture: ((extent: number[]) => void) | undefined;
  const frame = () =>
    new Promise<number[]>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('No loaded extrusion frame')), 20000);
      capture = extent => {
        clearTimeout(timer);
        capture = undefined;
        resolve(extent);
      };
    });
  try {
    const first = frame();
    deck = new Deck({
      parent,
      width: 512,
      height: 512,
      useDevicePixels: false,
      deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
      views: new MapView({id: 'map'}),
      initialViewState: {longitude: 0, latitude: 60, zoom: 3, pitch: 60},
      layers: [new GeoJsonLayer({id: 'reference', data: geographic, ...style})],
      onAfterRender: () => {
        if (
          !capture ||
          !(deck as any)?.layerManager.getLayers().every((layer: any) => layer.isLoaded)
        )
          return;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 512;
        const context = canvas.getContext('2d')!;
        context.drawImage(deck!.getCanvas()!, 0, 0);
        const pixels = context.getImageData(0, 0, 512, 512).data;
        let minY = 512;
        let maxY = -1;
        for (let y = 0; y < 512; y++)
          for (let x = 0; x < 512; x++) {
            const i = (y * 512 + x) * 4;
            if (pixels[i] > 200 && pixels[i + 1] < 60 && pixels[i + 2] < 60) {
              minY = Math.min(minY, y);
              maxY = Math.max(maxY, y);
            }
          }
        if (maxY - minY > 5) capture([minY, maxY]);
      }
    });
    await first;
    for (const latitude of [60, 54, 45]) {
      const referenceFrame = frame();
      deck.setProps({
        viewState: {longitude: 0, latitude, zoom: 3, pitch: 60},
        layers: [new GeoJsonLayer({id: 'reference', data: geographic, ...style})]
      });
      const reference = await referenceFrame;
      const tileFrame = frame();
      deck.setProps({layers: [new MVT2DLayer({id: 'tiled', data: tileset, ...style})]});
      const tiled = await tileFrame;
      expect(Math.abs(tiled[0] - reference[0])).toBeLessThanOrEqual(1);
      expect(Math.abs(tiled[1] - reference[1])).toBeLessThanOrEqual(1);
    }
  } finally {
    const device = deck?.device;
    deck?.finalize();
    device?.destroy();
    (device?.handle as WebGL2RenderingContext | undefined)
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
    tileset.finalize();
    parent.remove();
  }
}, 120000);

test('Cartesian vector tiles render and pick in grid coordinates without changing cached features', async () => {
  const parent = document.createElement('div');
  document.body.append(parent);
  const feature = {
    type: 'Feature',
    properties: {},
    geometry: {type: 'Point', coordinates: [0.25, 0.5]}
  };
  const tileset = new Tileset2D({minZoom: 0, maxZoom: 0, getTileData: async () => [feature]});
  const layer = new MVT2DLayer({
    id: 'cartesian-vector',
    data: tileset,
    pickable: true,
    pointRadiusUnits: 'pixels',
    getPointRadius: 12,
    stroked: false
  });
  const deck = new Deck({
    parent,
    width: 128,
    height: 128,
    useDevicePixels: false,
    deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
    views: new OrthographicView(),
    initialViewState: {target: [128, 256, 0], zoom: 0},
    layers: [layer]
  });
  try {
    await vi.waitFor(() => expect(layer.isLoaded && layer.getSubLayers().length > 0).toBe(true), {
      timeout: 10000
    });
    const info = deck.pickObject({x: 64, y: 64});
    expect(info?.object.geometry.coordinates).toEqual([128, 256]);
    expect(info?.layer.id).toBe('cartesian-vector');
    expect(feature.geometry.coordinates).toEqual([0.25, 0.5]);
  } finally {
    const device = deck.device;
    deck.finalize();
    device?.destroy();
    (device?.handle as WebGL2RenderingContext | undefined)
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
    tileset.finalize();
    parent.remove();
  }
});

test('rotated Cartesian polygons are clipped to the tile diamond', async () => {
  const parent = document.createElement('div');
  document.body.append(parent);
  // Extend beyond all four edges so a bounding rectangle would leak geometry.
  const feature = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-1, -1],
          [2, -1],
          [2, 2],
          [-1, 2],
          [-1, -1]
        ]
      ]
    }
  };
  const layer = new MVT2DLayer({
    id: 'rotated-vector',
    data: '/{z}/{x}/{y}',
    getTileData: async ({index}) => (index.x === 0 && index.y === 0 ? [feature] : null),
    modelMatrix: new Matrix4().rotateZ(Math.PI / 4),
    extent: [0, 0, 512, 512],
    minZoom: 0,
    maxZoom: 0,
    pickable: true,
    stroked: false
  });
  const deck = new Deck({
    parent,
    width: 600,
    height: 600,
    useDevicePixels: false,
    deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
    views: new OrthographicView(),
    initialViewState: {target: [0, 256 * Math.SQRT2, 0], zoom: 0},
    layers: [layer]
  });
  try {
    await vi.waitFor(() => expect(layer.isLoaded && layer.getSubLayers().length > 0).toBe(true), {
      timeout: 10000
    });
    expect(deck.pickObject({x: 440, y: 300})?.layer.id).toBe('rotated-vector');
    expect(deck.pickObject({x: 530, y: 530})).toBeNull();
  } finally {
    const device = deck.device;
    deck.finalize();
    device?.destroy();
    (device?.handle as WebGL2RenderingContext | undefined)
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
    parent.remove();
  }
});
