// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {
  Deck,
  GlobeViewport,
  OrthographicView,
  WebMercatorViewport,
  type Viewport
} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {testLayerAsync} from '@deck.gl/test-utils/vitest';
import {
  TileLayer,
  _Tileset2D as Tileset2D,
  type _TileLoadProps as TileLoadProps,
  _Tile2DLayer as Tile2DLayer
} from '@deck.gl/geo-layers';
import {Tileset2D as SharedTileset} from '@loaders.gl/tiles/tileset-2d';
import {Matrix4} from '@math.gl/core/matrix';
import {webgl2Adapter} from '@luma.gl/core/webgl';

const TILE_LAYERS = [
  {name: 'TileLayer', Layer: TileLayer},
  {name: 'Tile2DLayer', Layer: Tile2DLayer}
];

test('Tile2DLayer honors source zoom limits on an underzoomed globe', async () => {
  const viewport = new GlobeViewport({
    width: 800,
    height: 600,
    longitude: 0,
    latitude: 0,
    zoom: -1.2
  });
  for (const minZoom of [0, 1]) {
    const getTileData = vi.fn(async () => [{position: [0, 0]}]);
    const tileset = new SharedTileset({minZoom, getTileData});
    try {
      await testLayerAsync({
        Layer: Tile2DLayer,
        viewport,
        onError: error => {
          throw error;
        },
        testCases: [
          {
            props: {data: tileset, renderSubLayers: props => new ScatterplotLayer(props)},
            onAfterUpdate: ({layer, subLayers}) => {
              if (layer.isLoaded) expect(subLayers).toHaveLength(minZoom === 0 ? 1 : 0);
            }
          }
        ]
      });
      expect(getTileData).toHaveBeenCalledTimes(minZoom === 0 ? 1 : 0);
    } finally {
      tileset.finalize();
    }
  }
});

test.each(TILE_LAYERS)('$name requests only the root on an underzoomed globe', async ({Layer}) => {
  const viewport = new GlobeViewport({
    width: 800,
    height: 600,
    longitude: 167.79,
    latitude: 76.15,
    zoom: -1.16
  });
  const requests: TileLoadProps['index'][] = [];
  await testLayerAsync<TileLayer | Tile2DLayer>({
    Layer,
    viewport,
    onError: error => {
      throw error;
    },
    testCases: [
      {
        props: {
          data: '/{z}/{x}/{y}',
          getTileData: ({index}) => {
            requests.push(index);
            return [{position: [167.79, 76.15]}];
          },
          renderSubLayers: props => new ScatterplotLayer(props)
        },
        onAfterUpdate: ({layer, subLayers}) => {
          if (layer.isLoaded) expect(subLayers).toHaveLength(1);
        }
      }
    ]
  });
  expect(requests).toMatchObject([{x: 0, y: 0, z: 0}]);
});

test.each(TILE_LAYERS)(
  '$name updates default GeoJSON tile colors without refetching',
  async ({Layer}) => {
    const colorProps = {getFillColor: [1, 0.5, 0, 0]};
    let requests = 0;
    let initialRequests = 0;
    const viewport = new WebMercatorViewport({width: 100, height: 100, zoom: 0});
    /** Verify the cached tile renders the expected color after loading. */
    const checkColor = ({layer, subLayers}, color) => {
      if (layer.isLoaded) {
        expect(subLayers.length).toBeGreaterThan(0);
        const pointLayer = subLayers[0].getSubLayers()[0];
        expect(pointLayer.props.getFillColor).toEqual(color);
      }
    };

    await testLayerAsync<TileLayer | Tile2DLayer>({
      Layer,
      viewport,
      onError: error => {
        throw error;
      },
      testCases: [
        {
          title: 'byte colors',
          props: {
            data: [],
            ...colorProps,
            getTileData: () => {
              requests++;
              return [
                {
                  type: 'Feature',
                  properties: {},
                  geometry: {type: 'Point', coordinates: [0, 0]}
                }
              ];
            }
          },
          onAfterUpdate: update => {
            checkColor(update, [1, 0.5, 0, 0]);
            if (update.layer.isLoaded) initialRequests = requests;
          }
        },
        {
          title: 'enable normalized colors',
          onBeforeUpdate: ({layer}) =>
            layer.context.layerManager.setProps({normalizedColors: true}),
          onAfterUpdate: update => {
            checkColor(update, [255, 128, 0, 0]);
            expect(initialRequests).toBeGreaterThan(0);
            expect(requests).toBe(initialRequests);
          }
        },
        {
          title: 'restore byte colors',
          onBeforeUpdate: ({layer}) =>
            layer.context.layerManager.setProps({normalizedColors: false}),
          onAfterUpdate: update => {
            checkColor(update, [1, 0.5, 0, 0]);
            expect(requests).toBe(initialRequests);
          }
        }
      ]
    });
  }
);

test.each(TILE_LAYERS)(
  '$name picks points in transformed orthographic tiles',
  async ({Layer}) => {
    const parent = document.createElement('div');
    document.body.append(parent);
    let rendered = false;
    let deck: Deck<OrthographicView> | undefined;
    const point = {position: [64, 64]};
    const tileLayer = (modelMatrix: Matrix4) =>
      new Layer({
        id: 'transformed-tile',
        data: null,
        extent: [0, 0, 128, 128],
        tileSize: 128,
        modelMatrix,
        pickable: true,
        getTileData: () => [point],
        renderSubLayers: props =>
          new ScatterplotLayer(props, {data: props.data, getRadius: 8, radiusUnits: 'pixels'})
      });

    let activeTileLayer = tileLayer(new Matrix4().translate([192, 192, 0]));
    try {
      deck = new Deck({
        parent,
        width: 128,
        height: 128,
        useDevicePixels: false,
        deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
        views: new OrthographicView({id: 'ortho'}),
        initialViewState: {target: [256, 256, 0], zoom: 0},
        layers: [activeTileLayer],
        onAfterRender: () => {
          rendered = true;
        }
      });
      const checkPicking = async (x: number, y: number) => {
        await vi.waitFor(
          () => {
            expect(rendered && activeTileLayer.isLoaded).toBe(true);
            const picked = deck!.pickObject({x, y, radius: 0});
            expect(picked?.object).toBe(point);
            expect(picked).toMatchObject({tile: {id: '0-0-0'}, sourceTile: {id: '0-0-0'}});
          },
          {timeout: 6000}
        );
      };
      await checkPicking(64, 64);
      rendered = false;
      activeTileLayer = tileLayer(new Matrix4().translate([336, 192, 0]).rotateZ(Math.PI / 2));
      deck.setProps({layers: [activeTileLayer]});
      await checkPicking(80, 64);
      expect(deck.pickObject({x: 64, y: 64, radius: 0})).toBeNull();
    } finally {
      deck?.finalize();
      parent.remove();
    }
  },
  15000
);

test.each(TILE_LAYERS)('$name uses custom tileset traversal and tile metadata', async ({Layer}) => {
  const viewport = new WebMercatorViewport({width: 100, height: 100, zoom: 0});
  const requests: TileLoadProps[] = [];
  class CustomTileset<DataT, ViewStateT = Viewport> extends Tileset2D<DataT, ViewStateT> {
    getTileIndices(options: Parameters<Tileset2D<DataT, ViewStateT>['getTileIndices']>[0]) {
      expect(options.viewport).toBe(viewport);
      return [{x: 0, y: 0, z: 0}];
    }

    getTileId({x, y, z}: TileLoadProps['index']) {
      return `custom-${x}-${y}-${z}`;
    }

    getTileZoom({z}: TileLoadProps['index']) {
      return z + 2;
    }

    getTileMetadata() {
      return {bbox: {west: -10, south: -20, east: 30, north: 40}};
    }
  }

  class CustomSharedTileset<DataT, ViewStateT = Viewport> extends SharedTileset<DataT, ViewStateT> {
    getTileIndices(options: Parameters<SharedTileset<DataT, ViewStateT>['getTileIndices']>[0]) {
      expect(options.viewState).toBe(viewport);
      return [{x: 0, y: 0, z: 0}];
    }
    getTileId = CustomTileset.prototype.getTileId;
    getTileZoom = CustomTileset.prototype.getTileZoom;
    getTileMetadata = CustomTileset.prototype.getTileMetadata;
  }
  let checked = false;
  await testLayerAsync<TileLayer | Tile2DLayer>({
    Layer,
    viewport,
    onError: error => {
      throw error;
    },
    testCases: [
      {
        title: 'traverse a custom tile index',
        props: {
          data: 'https://example.test/tiles/{z}/{x}/{y}.json',
          TilesetClass: Layer === TileLayer ? CustomTileset : CustomSharedTileset,
          getTileData: tile => {
            requests.push(tile);
            return [{position: [0, 0]}];
          },
          renderSubLayers: props => new ScatterplotLayer(props, {data: props.data})
        },
        onAfterUpdate: ({layer, subLayers}) => {
          if (layer.isLoaded) {
            expect(subLayers).toHaveLength(1);
            expect(subLayers[0].props).toMatchObject({
              tile: {
                id: 'custom-0-0-0',
                zoom: 2,
                boundingBox: [
                  [-10, -20],
                  [30, 40]
                ]
              }
            });
            checked = true;
          }
        }
      }
    ]
  });
  expect(checked).toBe(true);
  expect(requests).toMatchObject([
    {id: 'custom-0-0-0', zoom: 2, url: 'https://example.test/tiles/0/0/0.json'}
  ]);
});
