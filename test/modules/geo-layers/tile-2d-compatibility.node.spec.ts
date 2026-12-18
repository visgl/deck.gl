// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Tile2D, Tileset2D} from '@loaders.gl/tiles/tileset-2d';
import {describe, expect, it, vi} from 'vitest';
import {WebMercatorViewport} from '@deck.gl/core';
import {
  TileLayer,
  MVTLayer,
  _Tileset2D,
  tile2DDeckAdapter,
  _MVT2DLayer as MVT2DLayer,
  _Tile2DLayer as Tile2DLayer
} from '@deck.gl/geo-layers';
import {Tile2DView} from '../../../modules/geo-layers/src/tileset-2d/tile-2d-view';

const viewport = (zoom = 4, longitude = 0) =>
  new WebMercatorViewport({
    id: 'main',
    width: 256,
    height: 256,
    latitude: 0,
    longitude,
    zoom
  });

describe('Tileset2D compatibility and independent consumers', () => {
  it('keeps each layer family on its own TilesetClass', () => {
    const data = 'tiles/{z}/{x}/{y}';
    expect(new TileLayer({data}).props.TilesetClass).toBe(_Tileset2D);
    expect(new MVTLayer({data}).props.TilesetClass).toBe(_Tileset2D);
    expect(new Tile2DLayer({data}).props.TilesetClass).toBe(Tileset2D);
    expect(new MVT2DLayer({data}).props.TilesetClass).toBe(Tileset2D);
  });

  it('does not rescan stats or rebuild unions during tile and priority lookups', async () => {
    const tileset = new Tileset2D({getTileData: async () => []});
    const view = new Tile2DView(tileset);
    try {
      view.update(viewport());
      await vi.waitFor(() => expect(view.isLoaded).toBe(true));
      view.update(viewport());
      const stats = vi.spyOn(tileset as any, '_updateStats');
      const selected = vi.spyOn(tileset as any, '_getSelectedTilesUnion');
      const visible = vi.spyOn(tileset as any, '_getVisibleTilesUnion');
      for (const tile of tileset.tiles) {
        expect(tileset.getTile(tile.index)).toBe(tile);
        (tileset as any)._getNearestAncestor(tile);
        expect(tileset.getTileRequestPriority(tile)).toBe(1);
      }
      expect(stats).not.toHaveBeenCalled();
      expect(selected).not.toHaveBeenCalled();
      expect(visible).not.toHaveBeenCalled();
    } finally {
      view.finalize();
      tileset.finalize();
    }
  });

  it('publishes eviction stats once per batch and releases cached bytes', async () => {
    const tileset = new Tileset2D({maxCacheSize: 100, getTileData: async () => ({byteLength: 16})});
    const view = new Tile2DView(tileset);
    try {
      for (const longitude of [0, 60, 120]) {
        view.update(viewport(5, longitude));
        await vi.waitFor(() => expect(view.isLoaded).toBe(true));
        view.update(viewport(5, longitude));
      }
      const stats = vi.spyOn(tileset as any, '_updateStats');
      const bytes = tileset.cacheByteSize;
      tileset.setOptions({maxCacheSize: 1});
      view.update(viewport(5, 120));
      expect(stats.mock.calls.length).toBeLessThanOrEqual(2);
      expect(tileset.cacheByteSize).toBeLessThan(bytes);
      expect(tileset.stats.get('Unloaded Tiles').count).toBeGreaterThan(1);
      expect(tileset.stats.get('Tiles In Cache').count).toBe(tileset.tiles.length);
      expect(tileset.cacheByteSize).toBe(tileset.tiles.length * 16);
    } finally {
      view.finalize();
      tileset.finalize();
    }
  });

  it('notifies stationary consumers of reloads and counts replacement bytes', async () => {
    const getTileData = vi.fn(async () => ({byteLength: 16}));
    const tileset = new Tileset2D({getTileData});
    const current = viewport();
    const layer = new Tile2DLayer({data: tileset});
    layer.context = {viewport: current, layerManager: {getViewports: () => [current]}} as any;
    layer.initializeState();
    layer.setState = updates => Object.assign(layer.state, updates);
    layer.setNeedsUpdate = vi.fn();
    try {
      layer.updateState({changeFlags: {dataChanged: true}} as any);
      await vi.waitFor(() => expect(layer.isLoaded).toBe(true));
      const tileCount = getTileData.mock.calls.length;
      expect(tileset.cacheByteSize).toBe(tileCount * 16);
      getTileData.mockResolvedValue({byteLength: 32});
      vi.mocked(layer.setNeedsUpdate).mockClear();
      tileset.reloadAll();
      expect(layer.setNeedsUpdate).toHaveBeenCalledOnce();
      layer.updateState({changeFlags: {}} as any);
      await vi.waitFor(() => expect(tileset.cacheByteSize).toBe(tileCount * 32));
      expect(getTileData).toHaveBeenCalledTimes(tileCount * 2);
    } finally {
      layer.finalizeState();
      tileset.finalize();
    }
  });

  it.each([Tile2DLayer, MVT2DLayer])('creates a loaders.gl tileset for $layerName', async Layer => {
    const current = viewport();
    const layer = new Layer({data: 'tiles/{z}/{x}/{y}', getTileData: async () => []});
    layer.context = {viewport: current, layerManager: {getViewports: () => [current]}} as any;
    layer.initializeState();
    layer.setState = updates => Object.assign(layer.state, updates);
    layer.setNeedsUpdate = vi.fn();
    try {
      layer.updateState({changeFlags: {dataChanged: true}} as any);
      expect(layer.state.tileset).toBeInstanceOf(Tileset2D);
      await vi.waitFor(() => expect(layer.isLoaded).toBe(true));
      expect(layer.state.tileset!.selectedTiles[0]).toBeInstanceOf(Tile2D);
    } finally {
      layer.finalizeState();
    }
  });

  it.each(['none', 'coverage'] as const)(
    'refreshes invalidated fallback tiles with %s LOD',
    async lodStrategy => {
      const getTileData = vi.fn(async () => ({byteLength: 16}));
      const tileset = new Tileset2D({getTileData, maxRequests: 0});
      const view = new Tile2DView(tileset);
      const current = viewport();
      const options = {lodStrategy, zRange: null, modelMatrix: null};
      try {
        view.update(viewport(0));
        const root = view.selectedTiles![0];
        await root.whenReady();
        view.update(current, options);
        expect(view.isTileVisible(root)).toBe(true);
        if (lodStrategy === 'coverage') {
          await Promise.all(tileset.tiles.map(tile => tile.whenReady()));
          view.update(current, options);
          expect(view.isTileVisible(root)).toBe(false);
        }
        tileset.invalidateTile(root);
        expect(view.needsReload).toBe(true);
        const previous = root.content;
        view.update(current, options);
        await root.whenReady();
        expect(root.contentReady).toBe(true);
        expect(root.content).not.toBe(previous);
        expect(view.needsReload).toBe(false);
      } finally {
        view.finalize();
        tileset.finalize();
      }
    }
  );

  it('changes coverage on a stationary view without changing other consumers', () => {
    const tileset = new Tileset2D({getTileData: async () => []});
    const first = new Tile2DView(tileset);
    const second = new Tile2DView(tileset);
    const current = viewport();
    try {
      first.update(current);
      second.update(current);
      expect(tileset.tiles.every(tile => tile.zoom === 4)).toBe(true);
      first.update(current, {lodStrategy: 'coverage', zRange: null, modelMatrix: null});
      const root = tileset.getTile({x: 0, y: 0, z: 0});
      expect(root?.contentState).toBe('loading');
      expect(second.selectedTiles?.every(tile => tile.zoom === 4)).toBe(true);
      first.update(current);
      expect(root?.contentState).toBe('unloaded');
    } finally {
      first.finalize();
      second.finalize();
      tileset.finalize();
    }
  });

  it('shares a loaders.gl cache across new consumers while keeping the classic class separate', async () => {
    expect(Tileset2D).not.toBe(_Tileset2D);
    const getTileData = vi.fn(async () => []);
    const tileset = new Tileset2D({getTileData});
    const first = new Tile2DView(tileset);
    const second = new Tile2DView(tileset);
    try {
      first.update(viewport());
      second.update(viewport());
      await vi.waitFor(() => expect(first.isLoaded && second.isLoaded).toBe(true));
      expect(getTileData).toHaveBeenCalledTimes(tileset.selectedTiles.length);
      expect(first.selectedTiles![0]).toBe(second.selectedTiles![0]);
      expect(new Tile2DLayer({data: tileset}).props.data).toBe(tileset);
      expect(new MVT2DLayer({data: tileset}).props.data).toBe(tileset);
    } finally {
      first.finalize();
      second.finalize();
      tileset.finalize();
    }
  });

  it.each(['best-available', 'no-overlap', 'never'] as const)(
    'renders loaded selected tiles with %s refinement',
    async refinementStrategy => {
      const tileset = new Tileset2D({getTileData: async () => [], refinementStrategy});
      const view = new Tile2DView(tileset);
      try {
        view.update(viewport());
        await vi.waitFor(() => expect(view.isLoaded).toBe(true));
        view.update(viewport());
        expect(view.selectedTiles!.every(tile => view.isTileVisible(tile))).toBe(true);
      } finally {
        view.finalize();
        tileset.finalize();
      }
    }
  );

  it('reselects a stationary view after options and metadata resolve', async () => {
    let resolveMetadata!: (metadata: any) => void;
    const tileset = Tileset2D.fromTileSource({
      getMetadata: () =>
        new Promise(resolve => {
          resolveMetadata = resolve;
        }),
      getTile: async () => null,
      getTileData: async () => []
    });
    const view = new Tile2DView(tileset);
    try {
      const fixedViewport = viewport(5);
      view.update(fixedViewport);
      expect(view.selectedTiles![0].zoom).toBe(5);
      resolveMetadata({maxZoom: 2});
      await vi.waitFor(() => expect(tileset.maxZoom).toBe(2));
      view.update(fixedViewport);
      expect(view.selectedTiles!.every(tile => tile.zoom === 2)).toBe(true);
      tileset.setOptions({maxZoom: 3});
      view.update(fixedViewport);
      expect(view.selectedTiles!.every(tile => tile.zoom === 3)).toBe(true);
    } finally {
      view.finalize();
      tileset.finalize();
    }
  });

  it.each(['best-available', 'no-overlap', 'never'] as const)(
    'matches compatibility fallback selection across zoom transitions with %s',
    async refinementStrategy => {
      const pending: Array<() => void> = [];
      const allowed = new Set([4]);
      const getTileData = ({index}: any) =>
        allowed.has(index.z)
          ? Promise.resolve([])
          : new Promise<any[]>(resolve => pending.push(() => resolve([])));
      const legacy = new _Tileset2D({getTileData, refinementStrategy});
      const shared = new Tileset2D({getTileData, refinementStrategy});
      const view = new Tile2DView(shared);
      const assertParity = (nextViewport: WebMercatorViewport) => {
        legacy.update(nextViewport);
        view.update(nextViewport);
        const legacyIds = legacy.tiles
          .filter(tile => legacy.isTileVisible(tile))
          .map(tile => tile.id)
          .sort();
        const sharedIds = shared.tiles
          .filter(tile => view.isTileVisible(tile))
          .map(tile => tile.id)
          .sort();
        expect(sharedIds).toEqual(legacyIds);
      };
      try {
        assertParity(viewport(4));
        await vi.waitFor(() => expect(legacy.isLoaded && view.isLoaded).toBe(true));
        assertParity(viewport(4));
        assertParity(viewport(5));
        await vi.waitFor(() => expect(pending.length).toBeGreaterThan(0));
        allowed.add(5);
        pending.splice(0).forEach(resolve => resolve());
        await vi.waitFor(() => expect(legacy.isLoaded && view.isLoaded).toBe(true));
        assertParity(viewport(5));
        assertParity(viewport(3));
        await vi.waitFor(() => expect(pending.length).toBeGreaterThan(0));
        allowed.add(3);
        pending.splice(0).forEach(resolve => resolve());
        await vi.waitFor(() => expect(legacy.isLoaded && view.isLoaded).toBe(true));
        assertParity(viewport(3));
      } finally {
        view.finalize();
        legacy.finalize();
        shared.finalize();
      }
    }
  );

  it('tracks visibility changes within a single frozen tile list', async () => {
    let show = true;
    const tileset = new Tileset2D({
      getTileData: async () => [],
      refinementStrategy: (tiles, setVisible) => {
        for (const tile of tiles) setVisible(tile, show);
      }
    });
    const view = new Tile2DView(tileset);
    try {
      const current = viewport();
      view.update(current);
      await vi.waitFor(() => expect(view.isLoaded).toBe(true));
      const frame = view.update(current);
      const snapshot = tileset.tiles;
      expect(Object.isFrozen(snapshot)).toBe(true);
      show = false;
      expect(view.update(current)).toBe(frame + 1);
      expect(view.update(current)).toBe(frame + 1);
      expect(tileset.tiles).toBe(snapshot);
      expect(view.isTileVisible(snapshot[0])).toBe(false);
      show = true;
      expect(view.update(current)).toBe(frame + 2);
      expect(view.isTileVisible(snapshot[0])).toBe(true);
    } finally {
      view.finalize();
      tileset.finalize();
    }
  });

  it('isolates callback refinement flags between views', async () => {
    const tileset = new Tileset2D({getTileData: async () => []});
    const first = new Tile2DView(tileset);
    const second = new Tile2DView(tileset);
    try {
      first.update(viewport());
      second.update(viewport());
      await vi.waitFor(() => expect(first.isLoaded).toBe(true));
      second.update(viewport());
      const tile = second.selectedTiles![0];
      const order = tileset.tiles.map(entry => entry.id);
      tileset.setOptions({
        refinementStrategy: (tiles, setVisible) => {
          for (const t of tiles.reverse()) setVisible(t, false);
        }
      });
      first.update(viewport());
      expect(tileset.tiles.map(entry => entry.id)).toEqual(order);
      expect(first.isTileVisible(tile)).toBe(false);
      expect(second.isTileVisible(tile)).toBe(true);
      expect(tile).not.toHaveProperty('isVisible');
    } finally {
      first.finalize();
      second.finalize();
      tileset.finalize();
    }
  });

  it('releases view references to evicted tiles and reports current cache stats', async () => {
    const tileset = new Tileset2D({getTileData: async () => ({byteLength: 16}), maxCacheSize: 4});
    const view = new Tile2DView(tileset);
    try {
      for (let i = 0; i < 12; i++) {
        const nextViewport = viewport(8, i * 10);
        view.update(nextViewport);
        await vi.waitFor(() => expect(view.isLoaded).toBe(true));
        view.update(nextViewport);
      }
      expect((view as any)._state.size).toBeLessThanOrEqual(tileset.tiles.length);
      expect(tileset.stats.get('Tiles In Cache').count).toBe(tileset.tiles.length);
      expect(tileset.stats.get('Unloaded Tiles').count).toBeGreaterThan(0);
      expect(tileset.cacheByteSize).toBe(tileset.tiles.length * 16);
    } finally {
      view.finalize();
      tileset.finalize();
    }
  });

  it.each([Tile2DLayer, MVT2DLayer])('waits for visible sublayers in $layerName', async Layer => {
    const current = viewport(0);
    const onViewportLoad = vi.fn();
    const layer = new Layer({
      data: 'tiles/{z}/{x}/{y}',
      getTileData: async () => [],
      onViewportLoad,
      renderSubLayers: () => null
    });
    layer.context = {viewport: current} as any;
    layer.initializeState();
    layer.setState = updates => Object.assign(layer.state, updates);
    layer.setNeedsUpdate = vi.fn();
    try {
      expect(layer.getTileLoadingState()).toBeNull();
      layer.updateState({changeFlags: {dataChanged: true}} as any);
      await vi.waitFor(() => expect(layer.getTileLoadingState()?.pending).toBe(0));
      layer.updateState({changeFlags: {}} as any);
      expect(onViewportLoad).toHaveBeenCalledOnce();
      expect(layer.isLoaded).toBe(false);
      layer.renderLayers();
      expect(layer.isLoaded).toBe(true);
      const tile = layer.state.tileset!.selectedTiles[0];
      layer.state.tileLayers.set(tile.id, [{isLoaded: false} as any]);
      expect(layer.isLoaded).toBe(false);
      layer.state.tileLayers.set(tile.id, [{isLoaded: true} as any]);
      expect(layer.isLoaded).toBe(true);
    } finally {
      layer.finalizeState();
    }
  });

  it('counts each shared tile once across views and distinguishes empty, failed and retried loads', async () => {
    const main = viewport(0);
    const mini = new WebMercatorViewport({id: 'mini', width: 256, height: 256, zoom: 0});
    let fail = true;
    const tileset = new Tileset2D({
      maxZoom: 0,
      getTileData: async () => {
        if (fail) throw new Error('unavailable');
        return null;
      }
    });
    const layer = new Tile2DLayer({data: tileset, onTileError: () => {}});
    layer.context = {viewport: main, layerManager: {getViewports: () => [main, mini]}} as any;
    layer.initializeState();
    layer.setState = updates => Object.assign(layer.state, updates);
    layer.setNeedsUpdate = vi.fn();
    try {
      layer.updateState({changeFlags: {dataChanged: true}} as any);
      const failed = {loaded: 0, failed: 1, pending: 0};
      await vi.waitFor(() => expect(layer.getTileLoadingState()).toEqual(failed));
      expect(layer.getTileLoadingState('main')).toEqual(failed);
      expect(layer.getTileLoadingState('mini')).toEqual(failed);
      expect(layer.isLoaded).toBe(true);
      fail = false;
      tileset.reloadAll();
      expect(layer.getTileLoadingState()).toEqual({loaded: 0, failed: 0, pending: 1});
      layer.updateState({changeFlags: {}} as any);
      await vi.waitFor(() =>
        expect(layer.getTileLoadingState()).toEqual({loaded: 1, failed: 0, pending: 0})
      );
      expect(layer.isLoaded).toBe(true);
    } finally {
      layer.finalizeState();
      tileset.finalize();
    }
  });

  it('waits for a newly visible cached tile but ignores hidden tiles and other consumers', async () => {
    let visible = false;
    const tileset = new Tileset2D({
      getTileData: async () => [],
      refinementStrategy: (tiles, setVisible) => {
        for (const tile of tiles) setVisible(tile, visible && tile.zoom === 0);
      }
    });
    const other = new Tile2DView(tileset);
    const layer = new Tile2DLayer({data: tileset, renderSubLayers: () => []});
    layer.context = {viewport: viewport(0)} as any;
    layer.initializeState();
    layer.setState = updates => Object.assign(layer.state, updates);
    layer.setNeedsUpdate = vi.fn();
    try {
      other.update(viewport(4));
      layer.updateState({changeFlags: {dataChanged: true}} as any);
      await vi.waitFor(() => expect(other.isLoaded && layer.isLoaded).toBe(true));
      expect(tileset.selectedTiles.length).toBeGreaterThan(1);
      expect(layer.getTileLoadingState()).toEqual({loaded: 1, failed: 0, pending: 0});
      visible = true;
      layer.updateState({changeFlags: {}} as any);
      expect(layer.isLoaded).toBe(false);
      layer.renderLayers();
      expect(layer.isLoaded).toBe(true);
    } finally {
      layer.finalizeState();
      other.finalize();
      tileset.finalize();
    }
  });

  it('shares tile selection with the standard adapter, including fractional offsets', () => {
    const tileset = new Tileset2D({
      adapter: tile2DDeckAdapter,
      getTileData: async () => [],
      zoomOffset: -0.5
    });
    const fixedViewport = viewport(3.5);
    const context = {viewState: fixedViewport, tileSize: 512, zRange: null, zoomOffset: -0.5};
    expect(tile2DDeckAdapter.getTileIndices(context)).toEqual(
      tileset.getTileIndices({viewState: fixedViewport, zRange: null})
    );
    tileset.finalize();
  });

  it('detaches removed views and emits each viewport load once', async () => {
    const tileset = new Tileset2D({getTileData: async () => []});
    const main = viewport(4);
    const mini = new WebMercatorViewport({
      id: 'mini',
      width: 256,
      height: 256,
      latitude: 0,
      longitude: 90,
      zoom: 2
    });
    let active = [main, mini];
    const onViewportLoad = vi.fn();
    const layer = new Tile2DLayer({data: tileset, onViewportLoad});
    layer.context = {viewport: main, layerManager: {getViewports: () => active}} as any;
    layer.initializeState();
    layer.setState = (updates: any) => Object.assign(layer.state, updates);
    layer.setNeedsUpdate = vi.fn();
    try {
      layer.updateState({changeFlags: {dataChanged: true}} as any);
      await vi.waitFor(() => expect(layer.isLoaded).toBe(true));
      layer.updateState({changeFlags: {}} as any);
      expect(onViewportLoad).toHaveBeenCalledTimes(2);
      expect(tileset.stats.get('Consumers').count).toBe(2);
      active = [main];
      layer.updateState({changeFlags: {}} as any);
      expect(layer.state.tilesetViews.size).toBe(1);
      expect(tileset.stats.get('Consumers').count).toBe(1);
      expect(tileset.selectedTiles!.every(tile => tile.zoom === 4)).toBe(true);
    } finally {
      layer.finalizeState();
      tileset.finalize();
    }
  });

  it('uses geographic geometry for low-zoom extrusions and follows picked sublayer coordinates', () => {
    let captured: any;
    const layer = new MVT2DLayer({
      data: '',
      extruded: true,
      renderSubLayers: props => {
        captured = props;
        return null;
      }
    });
    layer.context = {viewport: viewport(3)} as any;
    const feature = {type: 'Feature', geometry: {type: 'Point', coordinates: [0.5, 0.5]}};
    const tile = {index: {x: 0, y: 0, z: 0}, bbox: {west: -180, south: -85, east: 180, north: 85}};
    layer.renderSubLayers({...layer.props, data: [feature], tile, id: 'tile', _offset: 0} as any);
    expect(captured.coordinateSystem).toBe('lnglat');
    expect(captured.data[0].geometry.coordinates).toEqual([0, 0]);
    const picked = layer.getPickingInfo({
      info: {object: captured.data[0]},
      sourceLayer: {props: {tile, coordinateSystem: 'lnglat'}}
    } as any);
    expect(picked.object.geometry.coordinates).toEqual([0, 0]);
    expect(feature.geometry.coordinates).toEqual([0.5, 0.5]);
  });

  it('restricts requests and rendering to viewIds and releases changed scopes', async () => {
    const getTileData = vi.fn(async () => []);
    const tileset = new Tileset2D({getTileData});
    const main = viewport(4);
    const mini = new WebMercatorViewport({id: 'mini', width: 256, height: 256, zoom: 2});
    const layer = new Tile2DLayer({data: tileset, viewIds: ['main'], renderSubLayers: () => null});
    layer.context = {viewport: main, layerManager: {getViewports: () => [main, mini]}} as any;
    layer.initializeState();
    layer.setState = updates => Object.assign(layer.state, updates);
    layer.setNeedsUpdate = vi.fn();
    let replacement: Tile2DLayer | undefined;
    try {
      layer.updateState({changeFlags: {dataChanged: true}} as any);
      await vi.waitFor(() => expect(layer.isLoaded).toBe(true));
      expect(layer.state.tilesetViews.size).toBe(1);
      expect(getTileData.mock.calls.every(([props]) => props.index.z === 4)).toBe(true);
      expect(tileset.stats.get('Consumers').count).toBe(1);
      const tile = tileset.selectedTiles![0];
      expect(layer.filterSubLayer({viewport: mini, layer: {props: {tile}}} as any)).toBe(false);
      expect(layer.state.tilesetViews.size).toBe(1);

      replacement = layer.clone({viewIds: ['mini']});
      replacement.context = layer.context;
      replacement.state = layer.state;
      replacement.setState = updates => Object.assign(replacement!.state, updates);
      replacement.setNeedsUpdate = vi.fn();
      replacement.updateState({changeFlags: {propsOrDataChanged: true}} as any);
      await vi.waitFor(() => expect(replacement!.getTileLoadingState('mini')?.pending).toBe(0));
      expect(replacement.getTileLoadingState('main')).toBeNull();
      replacement.updateState({changeFlags: {}} as any);
      expect(replacement.isLoaded).toBe(false);
      replacement.renderLayers();
      expect(replacement.isLoaded).toBe(true);
      expect([...replacement.state.tilesetViews.keys()]).toEqual(['mini']);
      expect(tileset.selectedTiles!.every(t => t.zoom === 2)).toBe(true);
      expect(tileset.stats.get('Consumers').count).toBe(1);
    } finally {
      (replacement || layer).finalizeState();
      tileset.finalize();
    }
  });

  it('notifies an independently loaded view even when another view is pending', async () => {
    const pending = new Map<string, {zoom: number; resolve: (data: null) => void}>();
    const tileset = new Tileset2D({
      refinementStrategy: 'never',
      maxRequests: 0,
      getTileData: ({id, index}) =>
        new Promise<null>(resolve => pending.set(id, {zoom: index.z, resolve}))
    });
    const main = viewport(4);
    const mini = new WebMercatorViewport({id: 'mini', width: 256, height: 256, zoom: 2});
    const onViewportLoad = vi.fn();
    const layer = new Tile2DLayer({data: tileset, onViewportLoad});
    layer.context = {viewport: main, layerManager: {getViewports: () => [main, mini]}} as any;
    layer.initializeState();
    layer.setState = updates => Object.assign(layer.state, updates);
    layer.setNeedsUpdate = vi.fn();
    try {
      layer.updateState({changeFlags: {dataChanged: true}} as any);
      await vi.waitFor(() => expect(pending.size).toBe(tileset.tiles.length));
      for (const request of pending.values()) if (request.zoom === 2) request.resolve(null);
      await vi.waitFor(() => expect(layer.state.tilesetViews.get('mini')!.isLoaded).toBe(true));
      layer.updateState({changeFlags: {}} as any);
      expect(layer.isLoaded).toBe(false);
      expect(layer.getTileLoadingState('mini')?.pending).toBe(0);
      expect(layer.getTileLoadingState('main')!.pending).toBeGreaterThan(0);
      expect(layer.getTileLoadingState()?.pending).toBe(layer.getTileLoadingState('main')?.pending);
      expect(onViewportLoad).toHaveBeenCalledTimes(1);
      expect(onViewportLoad.mock.calls[0][0].every(tile => tile.zoom === 2)).toBe(true);
      expect(onViewportLoad.mock.calls[0][1].id).toBe('mini');
      layer.updateState({changeFlags: {}} as any);
      expect(onViewportLoad).toHaveBeenCalledTimes(1);
      for (const request of pending.values()) if (request.zoom === 4) request.resolve(null);
      await vi.waitFor(() => expect(layer.isLoaded).toBe(true));
      layer.updateState({changeFlags: {}} as any);
      expect(onViewportLoad).toHaveBeenCalledTimes(2);
      expect(onViewportLoad.mock.calls[1][1].id).toBe('main');
    } finally {
      layer.finalizeState();
      tileset.finalize();
    }
  });

  it('passes the viewport as viewState to subclass traversal hooks', () => {
    const fixedViewport = viewport();
    class CustomTileset extends Tileset2D {
      getTileIndices(options: Parameters<Tileset2D['getTileIndices']>[0]) {
        expect(options.viewState).toBe(fixedViewport);
        return super.getTileIndices(options);
      }
    }
    const tileset = new CustomTileset({getTileData: async () => []});
    const view = new Tile2DView(tileset);
    try {
      view.update(fixedViewport);
      expect(view.selectedTiles!.length).toBeGreaterThan(0);
    } finally {
      view.finalize();
      tileset.finalize();
    }
  });

  it('routes asynchronous shared-cache events to the current matched layer', async () => {
    let finish!: (data: any[]) => void;
    const tileset = new Tileset2D({
      maxZoom: 0,
      getTileData: () =>
        new Promise<any[]>(resolve => {
          finish = resolve;
        })
    });
    const originalCallback = vi.fn();
    const currentCallback = vi.fn();
    const original = new Tile2DLayer({data: tileset, onTileLoad: originalCallback});
    original.context = {viewport: viewport()} as any;
    original.initializeState();
    original.setState = updates => Object.assign(original.state, updates);
    original.setNeedsUpdate = vi.fn();
    let current = original;
    original.getCurrentLayer = () => current;
    try {
      original.updateState({changeFlags: {dataChanged: true}} as any);
      await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
      current = original.clone({onTileLoad: currentCallback});
      current.context = original.context;
      current.state = original.state;
      current.setState = updates => Object.assign(current.state, updates);
      current.setNeedsUpdate = vi.fn();
      current.updateState({changeFlags: {propsOrDataChanged: true}} as any);
      finish([]);
      await vi.waitFor(() => expect(currentCallback).toHaveBeenCalledTimes(1));
      expect(originalCallback).not.toHaveBeenCalled();
      expect(current.setNeedsUpdate).toHaveBeenCalled();
    } finally {
      current.finalizeState();
      tileset.finalize();
    }
  });
  it('rebuilds cached sublayers when TileSource bounds arrive', async () => {
    const boundingBox: [[number, number], [number, number]] = [
      [-12, -12],
      [12, 12]
    ];
    let resolveMetadata: (metadata: {boundingBox: typeof boundingBox}) => void = () => {};
    const metadata = new Promise<{boundingBox: typeof boundingBox}>(resolve => {
      resolveMetadata = resolve;
    });
    const source = {getMetadata: () => metadata, getTileData: async () => []};
    const renderSubLayers = vi.fn(() => null);
    const layer = new Tile2DLayer({data: source as any, maxZoom: 0, renderSubLayers});
    layer.context = {viewport: viewport()} as any;
    layer.initializeState();
    layer.setState = updates => Object.assign(layer.state, updates);
    layer.setNeedsUpdate = vi.fn();
    try {
      layer.updateState({changeFlags: {dataChanged: true}} as any);
      await vi.waitFor(() => expect(layer.isLoaded).toBe(true));
      layer.renderLayers();
      expect(renderSubLayers).toHaveBeenLastCalledWith(
        expect.objectContaining({sourceBounds: null})
      );

      // A traversal-only option update must retain already rendered placeholders.
      renderSubLayers.mockClear();
      layer.state.tileset!.setOptions({visibleMaxZoom: 20});
      layer.renderLayers();
      expect(renderSubLayers).not.toHaveBeenCalled();

      resolveMetadata({boundingBox});
      await vi.waitFor(() =>
        expect(layer.state.tileset?.sourceMetadata?.boundingBox).toEqual(boundingBox)
      );
      layer.renderLayers();
      expect(renderSubLayers).toHaveBeenLastCalledWith(
        expect.objectContaining({sourceBounds: [-12, -12, 12, 12]})
      );
    } finally {
      layer.finalizeState();
    }
  });
});
