// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {webgl2Adapter} from '@luma.gl/core/webgl';
import {Deck, LayerManager, OrthographicView, OrthographicViewport} from '@deck.gl/core';
import {_Terrain2DLayer as Terrain2DLayer} from '@deck.gl/geo-layers';
import {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {device} from '@deck.gl/test-utils/vitest';
import {TerrainSource} from '@loaders.gl/tiles/terrain';
import {expect, it, vi} from 'vitest';

it('shares one decoded terrain tile and keeps the remaining consumer mounted', async () => {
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
  const {tileset} = source;
  const viewport = new OrthographicViewport({
    id: 'main',
    width: 20,
    height: 20,
    target: [40, 50],
    zoom: 0
  });
  const layerManager = new LayerManager(device, {viewport});
  const first = new Terrain2DLayer({id: 'first', data: tileset});
  const second = new Terrain2DLayer({id: 'second', data: tileset, color: [80, 120, 160]});
  try {
    layerManager.setLayers([first, second]);
    await vi.waitFor(() => {
      layerManager.updateLayers();
      expect(first.getSubLayers()).toHaveLength(1);
      expect(second.getSubLayers()).toHaveLength(1);
    });

    const firstMesh = first.getSubLayers()[0];
    const secondMesh = second.getSubLayers()[0] as SimpleMeshLayer;
    expect(firstMesh).toBeInstanceOf(SimpleMeshLayer);
    expect(secondMesh).toBeInstanceOf(SimpleMeshLayer);
    expect(secondMesh.props.mesh).not.toBe((firstMesh as SimpleMeshLayer).props.mesh);
    expect(secondMesh.props.getColor).toEqual([80, 120, 160]);
    expect((firstMesh as SimpleMeshLayer).props.getColor).toEqual([255, 255, 255, 255]);
    expect(secondMesh.props.coordinateSystem).toBe('cartesian');
    expect(secondMesh.props.data).toEqual([{position: [32, 48, 0]}]);
    expect(secondMesh.props.mesh).toHaveProperty('vertexCount', 6);

    const firstModel = (firstMesh as SimpleMeshLayer).state.model!;
    const secondModel = secondMesh.state.model!;
    const destroyFirst = vi.spyOn(firstModel, 'destroy');
    const destroySecond = vi.spyOn(secondModel, 'destroy');
    layerManager.setLayers([second]);
    layerManager.updateLayers();
    expect(second.isLoaded).toBe(true);
    expect(second.getSubLayers()).toEqual([secondMesh]);
    expect(destroyFirst).toHaveBeenCalledOnce();
    expect(destroySecond).not.toHaveBeenCalled();
    expect(secondMesh.state.model).toBe(secondModel);

    // A later view can reuse the source after every previous consumer has gone.
    layerManager.setLayers([]);
    expect(destroySecond).toHaveBeenCalledOnce();
    const nextView = new OrthographicViewport({
      id: 'next',
      width: 20,
      height: 20,
      target: [40, 50],
      zoom: 0
    });
    layerManager.setViewports([nextView], []);
    const byteColor = new Uint8Array([120, 80, 40, 255]);
    const colored = new Terrain2DLayer({id: 'color', data: tileset, color: [1, 0.5, 0, 1]});
    const bytes = new Terrain2DLayer({id: 'bytes', data: tileset, color: byteColor});
    const white = new Terrain2DLayer({id: 'white', data: tileset});
    const meshColor = (layer: Terrain2DLayer) =>
      (layer.getSubLayers()[0] as SimpleMeshLayer).props.getColor;
    layerManager.setLayers([colored, bytes, white]);
    layerManager.updateLayers();
    expect(meshColor(colored)).toEqual([1, 0.5, 0, 1]);
    layerManager.setProps({normalizedColors: true});
    layerManager.updateLayers();
    expect(meshColor(colored)).toEqual([255, 128, 0, 255]);
    expect(meshColor(bytes)).toEqual(byteColor);
    expect(meshColor(white)).toEqual([255, 255, 255, 255]);
    layerManager.setProps({normalizedColors: false});
    layerManager.updateLayers();
    expect(meshColor(colored)).toEqual([1, 0.5, 0, 1]);

    const renderSubLayers = vi.fn(() => null);
    const next = new Terrain2DLayer({
      id: 'next',
      data: tileset,
      viewIds: ['next'],
      renderSubLayers
    });
    layerManager.setLayers([next]);
    await vi.waitFor(() => {
      layerManager.updateLayers();
      expect(renderSubLayers).toHaveBeenCalledWith(
        expect.objectContaining({data: tileset.tiles[0].content})
      );
    });
    expect(loadTile).toHaveBeenCalledTimes(1);
  } finally {
    layerManager.finalize();
    source.finalize();
  }
});

it('picks a sub-unit terrain cell at a large Cartesian origin', async () => {
  const origin = 2 ** 24 + 32;
  const source = new TerrainSource({
    metadata: {minZoom: 0, maxZoom: 0},
    loadTile: async () => ({
      width: 2,
      height: 2,
      heights: new Float32Array(4),
      origin: [origin, origin] as const,
      columnStep: [0.25, 0] as const,
      rowStep: [0, 0.25] as const,
      registration: 'vertex' as const,
      heightReference: 'ellipsoid'
    })
  });
  const parent = document.createElement('div');
  document.body.append(parent);
  const layer = new Terrain2DLayer({id: 'precise', data: source.tileset, pickable: true});
  const deck = new Deck({
    parent,
    width: 128,
    height: 128,
    useDevicePixels: false,
    deviceProps: {type: 'webgl', adapters: [webgl2Adapter], _reuseDevices: false},
    views: new OrthographicView(),
    initialViewState: {target: [origin + 0.125, origin + 0.125, 0], zoom: 8},
    layers: [layer]
  });
  try {
    await vi.waitFor(() => expect(layer.getSubLayers().length).toBeGreaterThan(0), {
      timeout: 10000
    });
    expect(deck.pickObject({x: 56, y: 64})?.layer.id).toBe('precise');
    expect(deck.pickObject({x: 8, y: 64})).toBeNull();

    // A unit cell translated back from 2^24 + 0.25 must span [0.25, 1.25].
    const mesh = (layer.getSubLayers()[0] as SimpleMeshLayer).props.mesh;
    const shifted = new SimpleMeshLayer({
      id: 'shifted',
      mesh,
      data: [{position: [2 ** 24 + 0.25, 0, 0]}],
      coordinateSystem: 'cartesian',
      _instanced: false,
      getScale: [4, 4, 1],
      getTranslation: [-(2 ** 24), 0, 0],
      pickable: true
    });
    deck.setProps({layers: [shifted], viewState: {target: [0.75, 0.5, 0], zoom: 6}});
    await vi.waitFor(() => expect(shifted.isLoaded).toBe(true));
    expect(deck.pickObject({x: 88, y: 64})?.layer.id).toBe('shifted');
    expect(deck.pickObject({x: 104, y: 64})).toBeNull();
  } finally {
    const device = deck.device;
    deck.finalize();
    device?.destroy();
    (device?.handle as WebGL2RenderingContext | undefined)
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
    parent.remove();
    source.finalize();
  }
});

it('reports a failed terrain mesh once while rendering its three neighbors', async () => {
  const source = new TerrainSource({
    metadata: {minZoom: 0, maxZoom: 0},
    loadTile: async ({x, y}) => ({
      width: 2,
      height: 2,
      heights: new Float32Array(4),
      origin: [0, 0] as const,
      columnStep: [1, 0] as const,
      rowStep: [x === 0 && y === 0 ? 1e8 : 0, 1] as const,
      registration: 'vertex' as const,
      heightReference: 'ellipsoid'
    })
  });
  const onError = vi.fn((_error: Error) => true);
  const layer = new Terrain2DLayer({data: source.tileset, onError});
  const viewport = new OrthographicViewport({width: 20, height: 20, target: [1, 1], zoom: 0});
  const manager = new LayerManager(device, {viewport});
  try {
    manager.setLayers([layer]);
    await vi.waitFor(() => {
      manager.updateLayers();
      expect(layer.getSubLayers()).toHaveLength(3);
      expect(onError).toHaveBeenCalled();
    });
    expect(onError.mock.calls[0][0].message).toContain('terrain geometry');
    layer.setNeedsUpdate();
    manager.updateLayers();
    expect(onError).toHaveBeenCalledOnce();
    expect(layer.getSubLayers()).toHaveLength(3);
    expect(manager.getLayers()).toContain(layer);
  } finally {
    manager.finalize();
    source.finalize();
  }
});
