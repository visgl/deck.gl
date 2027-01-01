// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi, afterEach} from 'vitest';
import {Tile3DLayer} from '@deck.gl/geo-layers';
import {TILE_TYPE} from '@loaders.gl/tiles-3d/tileset';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Creates a selected tile with loaded content. */
function makeTile(id: string, parent: object, type: string = TILE_TYPE.SCENEGRAPH) {
  return {id, parent, type, selected: true, content: {}};
}

/** Tracks creation and reuse of sublayers without a rendering device. */
function makeLayer(props: Record<string, unknown>, tiles: object[]) {
  const layer = new Tile3DLayer(props);
  layer.state = {
    tileset3d: {tiles, selectedTiles: tiles, destroy: vi.fn(), isLoaded: () => true},
    layerMap: {}
  } as never;
  layer.internalState = {layer, subLayers: [], isAsyncPropLoading: () => false} as never;
  vi.spyOn(layer, 'setNeedsUpdate').mockImplementation(() => {});
  // @ts-expect-error private method
  const getSubLayer = vi.spyOn(layer, '_getSubLayer').mockImplementation(tile => ({id: tile.id}));
  const renderedIds = () => (layer.renderLayers() as {id: string}[]).map(sublayer => sublayer.id);
  return {layer, getSubLayer, renderedIds};
}

/** Collects frame requests, so that a test can run them */
function stubFrames() {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  return frames;
}

test('Tile3DLayer#_maxNewTilesPerFrame creates new glTF tiles over several frames', () => {
  const frames = stubFrames();
  const parentA = {id: 'a'};
  const parentB = {id: 'b'};
  const tiles = [
    makeTile('a1', parentA),
    makeTile('b1', parentB),
    makeTile('a2', parentA),
    makeTile('mesh', parentB, TILE_TYPE.MESH),
    makeTile('b2', parentB),
    makeTile('a3', parentA)
  ];
  const {layer, renderedIds} = makeLayer({_maxNewTilesPerFrame: 2}, tiles);

  expect(renderedIds(), 'prioritizes siblings and admits meshes immediately').toEqual([
    'a1',
    'a2',
    'mesh'
  ]);
  expect(layer.isLoaded, 'waits for the deferred tiles').toBe(false);
  frames.shift()!(0);
  expect(layer.setNeedsUpdate, 'updates the layer next frame').toHaveBeenCalledOnce();
  expect(renderedIds()).toEqual(['a1', 'b1', 'a2', 'mesh', 'b2']);
  frames.shift()!(0);
  expect(renderedIds(), 'creates the rest').toEqual(['a1', 'b1', 'a2', 'mesh', 'b2', 'a3']);
  expect(layer.isLoaded).toBe(true);
});

test('Tile3DLayer counts late arrivals in the same frame and admits point clouds immediately', () => {
  const frames = stubFrames();
  const parent = {id: 'parent'};
  const tiles = [makeTile('first', parent)];
  const {layer, renderedIds} = makeLayer({_maxNewTilesPerFrame: 1}, tiles);
  expect(renderedIds()).toEqual(['first']);
  tiles.push(makeTile('second', parent), makeTile('points', parent, TILE_TYPE.POINTCLOUD));
  expect(renderedIds()).toEqual(['first', 'points']);
  expect(layer.isLoaded).toBe(false);
  expect(frames).toHaveLength(1);
  frames.shift()!(0);
  expect(layer.setNeedsUpdate).toHaveBeenCalledOnce();
  expect(renderedIds()).toEqual(['first', 'second', 'points']);
  expect(layer.isLoaded).toBe(true);
});

test.each(['propsChanged', 'updateTriggersChanged', 'normalizedColors'])(
  'Tile3DLayer#_maxNewTilesPerFrame preserves pacing across %s',
  change => {
    const frames = stubFrames();
    const tiles = ['a', 'b', 'c'].map(id => makeTile(`${id}1`, {id}));
    const {layer, getSubLayer, renderedIds} = makeLayer({_maxNewTilesPerFrame: 1}, tiles);
    layer.context = {normalizedColors: false} as never;
    layer.state.normalizedColors = change === 'normalizedColors';
    expect(renderedIds()).toEqual(['a1']);

    const changeFlags = change === 'normalizedColors' ? {} : {[change]: true};
    layer.updateState({props: layer.props, oldProps: layer.props, changeFlags} as never);
    getSubLayer.mockClear();
    expect(renderedIds(), 'a prop change in the same frame creates no tile').toEqual(['a1']);
    expect(getSubLayer, 'updates a1').toHaveBeenCalledOnce();
    frames.shift()!(0);
    expect(renderedIds(), 'creates one more tile next frame').toEqual(['a1', 'b1']);
    getSubLayer.mockClear();
    frames.shift()!(0);
    expect(renderedIds()).toEqual(['a1', 'b1', 'c1']);
    expect(getSubLayer, 'does not rebuild the newly created b1').toHaveBeenCalledOnce();
    expect(getSubLayer.mock.calls[0][0]).toBe(tiles[2]);
  }
);

test('Tile3DLayer#_maxNewTilesPerFrame counts a tile selected by two views once', () => {
  stubFrames();
  const tiles = ['a', 'b'].map(id => makeTile(`${id}1`, {id}));
  const {layer, renderedIds} = makeLayer({_maxNewTilesPerFrame: 1}, tiles);
  // The tileset keeps one entry per id, even if different views select separate headers.
  layer.state.tileset3d!.selectedTiles = [{...tiles[0]}, tiles[0], tiles[1]] as never;
  expect(renderedIds()).toEqual(['a1']);
});

test('Tile3DLayer#finalizeState cancels the next batch', () => {
  stubFrames();
  const cancelAnimationFrame = vi.fn();
  vi.stubGlobal('cancelAnimationFrame', cancelAnimationFrame);
  const tiles = ['a', 'b'].map(id => makeTile(`${id}1`, {id}));
  const {layer, renderedIds} = makeLayer({_maxNewTilesPerFrame: 1}, tiles);
  renderedIds();

  layer.internalState = null;
  layer.finalizeState({} as never);
  expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
});

test('Tile3DLayer#creates every new tile without _maxNewTilesPerFrame', () => {
  const frames = stubFrames();
  const parent = {id: 'p'};
  const tiles = ['t1', 't2', 't3'].map(id => makeTile(id, parent));
  const {renderedIds} = makeLayer({}, tiles);

  expect(renderedIds()).toEqual(['t1', 't2', 't3']);
  expect(frames).toHaveLength(0);
});
