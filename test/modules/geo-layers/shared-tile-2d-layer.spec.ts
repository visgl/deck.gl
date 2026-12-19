// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Tileset2D, type Tileset2DAdapter} from '@loaders.gl/tiles/tileset-2d';
import {OrthographicViewport, WebMercatorViewport} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {
  _Tile2DHeader as Tile2DHeader,
  tile2DDeckAdapter,
  _Tile2DLayer as Tile2DLayer
} from '@deck.gl/geo-layers';
import {RequestScheduler, type TileSource} from '@loaders.gl/core/loader-utils';
import {testLayerAsync} from '@deck.gl/test-utils/vitest';
import {describe, expect, it} from 'vitest';

import {Tile2DView} from '../../../modules/geo-layers/src/tileset-2d/tile-2d-view';

const mockTilesetAdapter: Tileset2DAdapter<string> = {
  getTileIndices: () => [],
  getTileBoundingBox: (_context, index) => ({
    left: index.x,
    top: index.y,
    right: index.x + 1,
    bottom: index.y + 1
  })
};

type TestTileData = Array<{tileId: string; position: [number, number]}> & {byteLength?: number};

function createTestTileData(tileId: string): TestTileData {
  const result = [{tileId, position: [0, 0]}] as TestTileData;
  result.byteLength = 16;
  return result;
}

function createMockTileSource(
  overrides: Partial<TileSource> & {
    getMetadata?: TileSource['getMetadata'];
    getTileData?: TileSource['getTileData'];
  } = {}
): TileSource {
  return {
    getMetadata: () =>
      Promise.resolve({
        minZoom: 1,
        maxZoom: 4,
        boundingBox: [
          [-10, -20],
          [30, 40]
        ]
      }),
    getTile: () => Promise.resolve(null),
    getTileData: ({id}) => Promise.resolve(createTestTileData(id)),
    ...overrides
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(resolvePromise => {
    resolve = resolvePromise;
  });
  return {promise, resolve};
}

async function waitFor(condition: () => boolean, message: string): Promise<void> {
  for (let i = 0; i < 50; i++) {
    if (condition()) {
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  throw new Error(message);
}

describe('Tile2DLayer', () => {
  it('exports from the package surface', () => {
    expect(Tile2DLayer).toBeDefined();
    expect(Tileset2D).toBeDefined();
    expect(tile2DDeckAdapter).toBeDefined();
  });

  it('builds URL-template requests through the layer path', () => {
    let requestedUrl: string | undefined | null;
    const layer = new Tile2DLayer({
      id: 'shared-tile-url-template',
      data: 'https://example.com/{z}/{x}/{y}.json',
      getTileData: tile => {
        requestedUrl = tile.url;
        return null;
      }
    });

    const tileData = layer.getTileData({
      index: {x: 3, y: 5, z: 2},
      id: '3-5-2',
      bbox: {west: 0, south: 0, east: 1, north: 1},
      zoom: 2
    });

    expect(tileData).toBeNull();
    expect(requestedUrl).toBe('https://example.com/2/3/5.json');
  });

  it('runs the deck layer lifecycle with TileLayer-style rendering and refetches', async () => {
    let tileDataLoadCount = 0;
    let tileLoadCount = 0;
    const unloadedTiles: string[] = [];
    let viewportLoadCount = 0;
    let autoHighlightCount = 0;

    const viewport = new WebMercatorViewport({
      id: 'main',
      width: 100,
      height: 100,
      longitude: 0,
      latitude: 60,
      zoom: 2
    });
    const renderSubLayers = props =>
      new ScatterplotLayer(props, {
        id: `${props.id}-points`,
        data: props.data
      });

    await testLayerAsync({
      Layer: Tile2DLayer,
      viewport,
      testCases: [
        {
          title: 'initial load',
          props: {
            data: 'https://example.com/{z}/{x}/{y}.json',
            getTileData: ({id}) => {
              tileDataLoadCount++;
              return createTestTileData(id);
            },
            onTileLoad: () => {
              tileLoadCount++;
            },
            onTileUnload: tile => unloadedTiles.push(tile.id),
            onViewportLoad: () => {
              viewportLoadCount++;
            },
            renderSubLayers
          },
          onAfterUpdate: ({layer, subLayers}) => {
            if (!layer.isLoaded) {
              return;
            }
            expect(tileDataLoadCount).toBe(2);
            expect(tileLoadCount).toBe(2);
            expect(viewportLoadCount).toBeGreaterThan(0);
            expect(subLayers).toHaveLength(2);
            expect(subLayers.every(subLayer => layer.filterSubLayer({layer: subLayer}))).toBe(true);

            const sourceLayer = subLayers[0];
            sourceLayer.updateAutoHighlight = () => {
              autoHighlightCount++;
            };
            const pickedInfo = layer.getPickingInfo({
              info: {picked: true},
              sourceLayer
            } as any);
            expect(pickedInfo.tile).toBe(sourceLayer.props.tile);
            expect(pickedInfo.sourceTile).toBe(sourceLayer.props.tile);
            expect(pickedInfo.sourceTileSubLayer).toBe(sourceLayer);
            (layer as any)._updateAutoHighlight(pickedInfo);
            expect(autoHighlightCount).toBe(1);

            const unpickedInfo = layer.getPickingInfo({
              info: {picked: false},
              sourceLayer
            } as any);
            expect(unpickedInfo.tile).toBeUndefined();
          }
        },
        {
          title: 'reuse loaded sublayers',
          onAfterUpdate: ({layer, subLayers}) => {
            if (layer.isLoaded) {
              expect(subLayers).toHaveLength(2);
              expect(tileDataLoadCount).toBe(2);
            }
          }
        },
        {
          title: 'invalidate rendered sublayers',
          updateProps: {opacity: 0.5},
          onAfterUpdate: ({layer, subLayers}) => {
            if (layer.isLoaded) {
              expect(subLayers).toHaveLength(2);
              expect(tileDataLoadCount).toBe(2);
            }
          }
        },
        {
          title: 'refetch loaded tiles',
          updateProps: {updateTriggers: {getTileData: 1}},
          onAfterUpdate: ({layer, subLayers}) => {
            if (layer.isLoaded) {
              expect(subLayers).toHaveLength(2);
              expect(tileDataLoadCount).toBe(4);
              expect(tileLoadCount).toBe(4);
            }
          }
        }
      ],
      onError: error => {
        throw error;
      }
    });
    expect(unloadedTiles).toHaveLength(2);
    expect(new Set(unloadedTiles).size).toBe(2);
  });

  it('adopts TileSource metadata with explicit overrides winning', async () => {
    const tileset = Tileset2D.fromTileSource(createMockTileSource(), {minZoom: 2});
    await waitFor(() => tileset.maxZoom === 4, 'expected TileSource metadata to resolve');
    expect(tileset.minZoom).toBe(2);
    expect(tileset.maxZoom).toBe(4);
    expect((tileset as any).opts.extent).toEqual([-10, -20, 30, 40]);
    tileset.finalize();
  });

  it('ignores stale TileSource metadata after the source changes', async () => {
    const firstMetadata = createDeferred<any>();
    const secondMetadata = createDeferred<any>();
    const firstSource = createMockTileSource({getMetadata: () => firstMetadata.promise});
    const secondSource = createMockTileSource({getMetadata: () => secondMetadata.promise});
    const tileset = Tileset2D.fromTileSource(firstSource);

    tileset.setOptions({tileSource: secondSource});
    secondMetadata.resolve({
      minZoom: 2,
      maxZoom: 8,
      boundingBox: [
        [0, 0],
        [1, 1]
      ]
    });
    await waitFor(() => tileset.maxZoom === 8, 'expected second TileSource metadata to resolve');

    firstMetadata.resolve({
      minZoom: 1,
      maxZoom: 4,
      boundingBox: [
        [-1, -1],
        [1, 1]
      ]
    });
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(tileset.minZoom).toBe(2);
    expect(tileset.maxZoom).toBe(8);
    expect((tileset as any).opts.extent).toEqual([0, 0, 1, 1]);
    tileset.finalize();
  });

  it('normalizes TileSource metadata errors for subscribers', async () => {
    let metadataError: Error | null = null;
    const tileset = Tileset2D.fromTileSource(
      createMockTileSource({getMetadata: () => Promise.reject('metadata failure')})
    );
    const unsubscribe = tileset.subscribe({
      onError: error => {
        metadataError = error;
      }
    });

    await waitFor(() => metadataError !== null, 'expected TileSource metadata error');
    expect(metadataError).toBeInstanceOf(Error);
    expect(metadataError?.message).toBe('TileSource metadata error: metadata failure');

    unsubscribe();
    tileset.finalize();
  });

  it('accepts TileSource data in Tile2DLayer options', () => {
    const source = createMockTileSource();
    const layer = new Tile2DLayer({
      id: 'shared-tile-source',
      data: source
    });

    const tilesetOptions = (layer as any)._getTilesetOptions();
    expect(tilesetOptions.source).toBe(source);
    expect(tilesetOptions.getTileData).toBeUndefined();
    expect(tilesetOptions).not.toHaveProperty('minZoom');
    expect(tilesetOptions).not.toHaveProperty('maxZoom');
  });

  it('keeps lodStrategy on the layer for per-view coverage', () => {
    const data = 'https://example.com/{z}/{x}/{y}.json';
    const coverageLayer = new Tile2DLayer({
      id: 'shared-tile-coverage',
      data,
      lodStrategy: 'coverage'
    });
    const defaultLayer = new Tile2DLayer({id: 'shared-tile-default', data});

    expect(coverageLayer.props.lodStrategy).toBe('coverage');
    expect((coverageLayer as any)._getTilesetOptions()).not.toHaveProperty('lodStrategy');
    expect((defaultLayer as any)._getTilesetOptions()).not.toHaveProperty('lodStrategy');
  });

  it('shares one Tileset2D across multiple consumers and views', async () => {
    const sharedTileset = Tileset2D.fromTileSource<TestTileData>(createMockTileSource(), {
      extent: null
    });
    const leftView = new Tile2DView(sharedTileset);
    const rightView = new Tile2DView(sharedTileset);
    let statsChangeCount = 0;
    const unsubscribe = sharedTileset.subscribe({
      onStatsChange: () => {
        statsChangeCount++;
      }
    });

    const leftViewport = new OrthographicViewport({
      id: 'left',
      width: 200,
      height: 200,
      target: [100, 100],
      zoom: 1
    });
    const rightViewport = new OrthographicViewport({
      id: 'right',
      width: 200,
      height: 200,
      target: [500, 500],
      zoom: 1
    });

    try {
      leftView.update(leftViewport);
      rightView.update(rightViewport);

      await waitFor(
        () => Boolean(leftView.isLoaded && rightView.isLoaded),
        'expected both views to finish loading shared tiles'
      );
      leftView.update(leftViewport);
      rightView.update(rightViewport);

      const leftTileIds = new Set(leftView.selectedTiles?.map(tile => tile.id));
      const rightTileIds = new Set(rightView.selectedTiles?.map(tile => tile.id));

      expect(leftTileIds.size).toBeGreaterThan(0);
      expect(rightTileIds.size).toBeGreaterThan(0);
      expect([...leftTileIds].some(id => !rightTileIds.has(id))).toBe(true);
      expect(sharedTileset.tiles.length).toBeGreaterThanOrEqual(
        leftTileIds.size + rightTileIds.size - 1
      );
      expect(sharedTileset.visibleTiles.some(tile => leftTileIds.has(tile.id))).toBe(true);
      expect(sharedTileset.visibleTiles.some(tile => rightTileIds.has(tile.id))).toBe(true);
      expect(sharedTileset.stats.get('Visible Tiles').count).toBe(
        sharedTileset.visibleTiles.length
      );
      expect(sharedTileset.stats.get('Tiles In Cache').count).toBe(sharedTileset.tiles.length);
      expect(sharedTileset.stats.get('Cache Size').count).toBeGreaterThan(0);
      expect(sharedTileset.stats.get('Consumers').count).toBe(2);
      expect(statsChangeCount).toBeGreaterThan(0);

      leftView.finalize();
      rightView.update(rightViewport);
      expect(rightView.selectedTiles?.length).toBeGreaterThan(0);
    } finally {
      unsubscribe();
      rightView.finalize();
      sharedTileset.finalize();
    }
  });

  it('evicts least recently used non-visible tiles once the cache exceeds the high-water mark', () => {
    const tileset = new Tileset2D({
      getTileData: () => null,
      maxCacheSize: 2,
      adapter: mockTilesetAdapter
    });
    tileset.getTileIndices({viewState: 'cache-test', zRange: null});

    const consumerId = Symbol('consumer');
    tileset.attachConsumer(consumerId);

    const tile1 = tileset.getTile({x: 0, y: 0, z: 1}, true);
    const tile2 = tileset.getTile({x: 1, y: 0, z: 1}, true);
    tileset.updateConsumer(consumerId, [tile1, tile2], [tile1, tile2]);

    tileset.getTile({x: 0, y: 0, z: 1}, true);

    const tile3 = tileset.getTile({x: 0, y: 1, z: 1}, true);
    tileset.updateConsumer(consumerId, [tile3], [tile3]);

    expect(tileset.tiles.map(tile => tile.id)).toContain('0-0-1');
    expect(tileset.tiles.map(tile => tile.id)).toContain('0-1-1');
    expect(tileset.tiles.map(tile => tile.id)).not.toContain('1-0-1');
    expect(tileset.stats.get('Tiles In Cache').count).toBe(2);
    expect(tileset.stats.get('Unloaded Tiles').count).toBe(1);

    tileset.detachConsumer(consumerId);
    tileset.finalize();
  });

  it('requires an adapter for a non-viewport traversal context', () => {
    const tileset = new Tileset2D({
      getTileData: () => null
    });

    expect(() =>
      tileset.getTileIndices({
        viewState: 'missing-adapter',
        zRange: null
      })
    ).toThrow('Tileset2D requires an adapter');

    tileset.finalize();
  });

  it('covers shared tile header loading, reload, and abort branches', async () => {
    const tile = new Tile2DHeader<TestTileData>({x: 0, y: 0, z: 0});
    tile.id = '0-0-0';
    tile.zoom = 0;
    tile.bbox = {left: 0, top: 1, right: 2, bottom: 3};
    tile.bbox = {west: 0, south: 0, east: 1, north: 1};
    expect(tile.boundingBox).toEqual([
      [0, 1],
      [2, 3]
    ]);

    const requestScheduler = new RequestScheduler({throttleRequests: false});
    const firstLoad = createDeferred<TestTileData | null>();
    const firstLoadPromise = tile.loadData({
      requestScheduler,
      getData: () => firstLoad.promise,
      onLoad: () => {},
      onError: () => {}
    });
    expect(tile.data).toBeInstanceOf(Promise);
    tile.setNeedsReload();
    firstLoad.resolve(null);
    await firstLoadPromise;
    expect(tile.isLoaded).toBe(false);
    expect(tile.needsReload).toBe(true);

    const tileData = createTestTileData(tile.id);
    await tile.loadData({
      requestScheduler,
      getData: () => tileData,
      onLoad: () => {},
      onError: () => {}
    });
    expect(tile.data).toBe(tileData);
    expect(tile.byteLength).toBe(16);
    expect(tile.isLoaded).toBe(true);
    tile.abort();
    expect(tile.isLoaded).toBe(true);

    const geoTile = new Tile2DHeader<TestTileData>({x: 1, y: 1, z: 1});
    geoTile.bbox = {west: -1, south: -2, east: 3, north: 4};
    expect(geoTile.boundingBox).toEqual([
      [-1, -2],
      [3, 4]
    ]);
  });

  it('does not finalize an external shared tileset when the layer finalizes', async () => {
    const sharedTileset = Tileset2D.fromTileSource<TestTileData>(createMockTileSource());
    const layer = new Tile2DLayer({
      id: 'shared-tile-external-tileset',
      data: sharedTileset
    });
    const externalView = new Tile2DView(sharedTileset);
    const viewport = new WebMercatorViewport({
      width: 256,
      height: 256,
      longitude: 0,
      latitude: 0,
      zoom: 2
    });

    externalView.update(viewport);
    await waitFor(
      () => externalView.isLoaded,
      'expected shared tileset to load before finalization'
    );

    (layer as any).state = {
      tileset: sharedTileset,
      tilesetViews: new Map(),
      ownsTileset: false,
      isLoaded: false,
      frameNumbers: new Map(),
      loadedViewIds: new Set(),
      tileLayers: new Map(),
      unsubscribeTilesetEvents: null
    };

    layer.finalizeState();

    externalView.update(viewport);
    expect(sharedTileset.tiles.length).toBeGreaterThan(0);

    externalView.finalize();
    sharedTileset.finalize();
  });

  it('requests an update when a new viewport is activated', () => {
    const layer = new Tile2DLayer({
      id: 'shared-tile-activate-viewport',
      data: createMockTileSource()
    });
    let updatesRequested = 0;
    (layer as any).setNeedsUpdate = () => {
      updatesRequested++;
    };

    const minimapViewport = new WebMercatorViewport({
      id: 'minimap',
      width: 256,
      height: 256,
      longitude: 0,
      latitude: 0,
      zoom: 2
    });

    layer.activateViewport(minimapViewport);
    expect(updatesRequested).toBe(1);

    layer.activateViewport(minimapViewport);
    expect(updatesRequested).toBe(1);
  });

  it('settles errored tile loads so the view can finish loading', async () => {
    let errors = 0;
    const tileset = new Tileset2D({
      adapter: tile2DDeckAdapter,
      getTileData: async () => {
        throw new Error('expected tile error');
      },
      onTileError: () => {
        errors++;
      }
    });
    const view = new Tile2DView(tileset);
    const viewport = new WebMercatorViewport({
      width: 256,
      height: 256,
      longitude: 0,
      latitude: 0,
      zoom: 2
    });

    view.update(viewport);
    await waitFor(() => view.isLoaded, 'expected errored tiles to settle');

    expect(errors).toBeGreaterThan(0);
    expect(
      view.selectedTiles?.every(tile => tile.contentState === 'failed' && tile.content === null)
    ).toBe(true);

    view.finalize();
    tileset.finalize();
  });

  it('honors visible zoom bounds during shared traversal', () => {
    const tileset = new Tileset2D({
      adapter: tile2DDeckAdapter,
      getTileData: () => null,
      visibleMinZoom: 2
    });
    const view = new Tile2DView(tileset);
    const viewport = new WebMercatorViewport({
      width: 256,
      height: 256,
      longitude: 0,
      latitude: 0,
      zoom: 1
    });

    view.update(viewport);
    expect(view.selectedTiles).toEqual([]);
    expect(tileset.tiles).toEqual([]);

    view.finalize();
    tileset.finalize();
  });
});
