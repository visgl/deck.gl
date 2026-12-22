// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {createDataSourceSync} from '@loaders.gl/core';
import {PMTilesLoader, PMTilesWriter} from '@loaders.gl/tiles/pmtiles/bundled';
import {Tileset2D} from '@loaders.gl/tiles/tileset-2d';
import {describe, expect, it, vi} from 'vitest';
import {WebMercatorViewport, OrthographicViewport, GlobeViewport, log} from '@deck.gl/core';
import {
  tile2DDeckAdapter,
  _MVT2DLayer as MVT2DLayer,
  _Tile2DLayer as Tile2DLayer
} from '@deck.gl/geo-layers';
import {ClipExtension} from '@deck.gl/extensions';
import type {GeoJsonLayer} from '@deck.gl/layers';
import {Tile2DView} from '../../../modules/geo-layers/src/tileset-2d/tile-2d-view';
import {getMVTDataInWGS84} from '../../../modules/geo-layers/src/mvt-2d-layer/mvt-2d-layer';

const MVT_POINT = 'Ghl4AQoFcGxhY2UogCASCxIAGAEiBQmAEIAg';

/** Encodes a single root tile with one vector layer for PMTiles source tests. */
async function makeArchive(tileType: 'mvt' | 'mlt', bytes: string) {
  const data = Uint8Array.from(atob(bytes), ch => ch.charCodeAt(0));
  return PMTilesWriter.encode([{x: 0, y: 0, z: 0, data}], {
    pmtiles: {tileType, metadata: {vector_layers: [{id: 'place', fields: {}}]}}
  });
}

const DATA = [
  {
    type: 'Feature',
    id: 7,
    properties: {layerName: 'place'},
    geometry: {type: 'Point', coordinates: [0.5, 0.5]}
  }
];
const viewport = new WebMercatorViewport({
  width: 128,
  height: 128,
  longitude: 0,
  latitude: 0,
  zoom: 0
});
async function waitLoaded(view: Tile2DView) {
  await vi.waitFor(() => expect(view.isLoaded).toBe(true));
}

describe('MVT2DLayer', () => {
  it('normalizes a custom tile loader table for URL templates', async () => {
    const layer = new MVT2DLayer({
      data: 'tiles/{z}/{x}/{y}',
      getTileData: async () => ({shape: 'geojson-table', type: 'FeatureCollection', features: []})
    });
    expect(await layer.getTileData({index: {x: 0, y: 0, z: 0}, id: 'root'} as any)).toEqual([]);
  });

  it.each([undefined, 'wgs84', 'local'] as const)(
    'checks PMTiles coordinates %s when the source changes',
    async coordinates => {
      const archive = await makeArchive('mvt', MVT_POINT);
      const source = createDataSourceSync(new Blob([archive]), [PMTilesLoader], {
        pmtiles: {shape: 'geojson-table', coordinates}
      });
      const tileset = Tileset2D.fromTileSource(source);
      const layer = new MVT2DLayer({data: tileset});
      layer.context = {viewport} as any;
      layer.initializeState();
      layer.state.tileset = tileset;
      const baseUpdate = vi
        .spyOn(Tile2DLayer.prototype, 'updateState')
        .mockImplementation(() => {});
      const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
      try {
        layer.updateState({changeFlags: {dataChanged: 'initial'}} as any);
        layer.updateState({changeFlags: {viewportChanged: true}} as any);
        expect(warn).toHaveBeenCalledTimes(coordinates === 'local' ? 0 : 1);
        if (coordinates !== 'local') {
          expect(warn).toHaveBeenCalledWith(expect.stringContaining('pmtiles.coordinates'));
        }
      } finally {
        warn.mockRestore();
        baseUpdate.mockRestore();
        tileset.finalize();
      }
    }
  );

  it('reports unsupported source shapes before rendering', () => {
    const layer = new MVT2DLayer({data: null});
    expect(() => layer.renderSubLayers({data: {shape: 'arrow'}} as any)).toThrow(
      'MVT2DLayer requires tile-local GeoJSON'
    );
  });

  // Both fixtures encode one point at (0.25, 0.5) in the root tile.
  it.each([
    ['mvt', MVT_POINT],
    ['mlt', 'GQEFcGxhY2WAIAEEAhACAQEAE0ICBIAQgCA=']
  ] as const)(
    'renders a tile-local PMTiles %s source in map and globe views',
    async (tileType, bytes) => {
      const archive = await makeArchive(tileType, bytes);
      const source = createDataSourceSync(new Blob([archive]), [PMTilesLoader], {
        core: {worker: false},
        pmtiles: {shape: 'geojson-table', coordinates: 'local'}
      });
      const layer = new MVT2DLayer({data: source, highlightedFeatureId: 42});
      layer.context = {viewport} as any;
      layer.initializeState();
      const tileset = new Tileset2D(layer._getTilesetOptions());
      const view = new Tile2DView(tileset);
      try {
        view.update(viewport);
        await waitLoaded(view);
        const tile = view.selectedTiles![0];
        expect(tile.content).toMatchObject({shape: 'geojson-table'});
        const props = {data: tile.content, tile} as any;
        const mapLayer = layer.renderSubLayers(props) as GeoJsonLayer;
        expect(mapLayer.props.data).toMatchObject([{geometry: {coordinates: [0.25, 0.5]}}]);
        expect(layer.getSubLayerPropsByTile(tile).highlightedObjectIndex).toBe(-1);
        layer.context.viewport = new GlobeViewport({width: 128, height: 128, zoom: 0});
        const globeLayer = layer.renderSubLayers(props) as GeoJsonLayer;
        expect(globeLayer.props.data).toMatchObject([{geometry: {coordinates: [-90, 0]}}]);
        expect(tile.content).toMatchObject({features: mapLayer.props.data});
      } finally {
        view.finalize();
        tileset.finalize();
      }
    }
  );

  it.each(['map-globe', 'globe-map', 'low-high', 'high-low'])(
    'uses geographic sublayers independent of viewport order: %s',
    order => {
      const map = new WebMercatorViewport({id: 'map', width: 128, height: 128, zoom: 13});
      const globe = new GlobeViewport({id: 'globe', width: 128, height: 128, zoom: 0});
      const low = new WebMercatorViewport({id: 'low', width: 128, height: 128, zoom: 8});
      const views = order.includes('globe') ? [map, globe] : [low, map];
      if (order === 'globe-map' || order === 'high-low') views.reverse();
      const layer = new MVT2DLayer({data: null, extruded: true});
      layer.context = {viewport: views[0], layerManager: {getViewports: () => views}} as any;
      layer.initializeState();
      const tile = {index: {x: 0, y: 0, z: 0}};
      for (const active of views) {
        layer.context.viewport = active;
        const sublayer = layer.renderSubLayers({data: DATA, tile} as any) as GeoJsonLayer;
        expect(sublayer.props.coordinateSystem).toBe('lnglat');
        expect(sublayer.props.extensions || []).toHaveLength(order.includes('globe') ? 0 : 1);
      }
      const scoped = new MVT2DLayer({data: null, extruded: true, viewIds: ['map']});
      scoped.context = layer.context;
      scoped.initializeState();
      const sublayer = scoped.renderSubLayers({data: DATA, tile} as any) as GeoJsonLayer;
      expect(sublayer.props.coordinateSystem).toBe('OSMTile512');
    }
  );

  it('retains decoded tiles for a staggered consumer and detaches independently', async () => {
    const fetch = vi.fn<MVT2DLayer['props']['fetch']>(async () => DATA);
    const loader = new MVT2DLayer({data: 'https://example.com/{z}/{x}/{y}.mvt', fetch});
    expect(loader._getTilesetOptions().adapter).toBe(tile2DDeckAdapter);
    const tileset = new Tileset2D({...loader._getTilesetOptions(), maxZoom: 0});
    const first = new Tile2DView(tileset);
    const second = new Tile2DView(tileset);
    try {
      first.update(viewport);
      await waitLoaded(first);
      second.update(viewport);
      await waitLoaded(second);
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(first.selectedTiles![0].content).toBe(second.selectedTiles![0].content);
      expect(fetch.mock.calls[0][1].loadOptions).toMatchObject({
        core: {mimeType: 'application/x-protobuf'},
        mvt: {
          coordinates: 'local',
          shape: 'geojson-table',
          tileIndex: {x: 0, y: 0, z: 0}
        }
      });
      first.finalize();
      second.update(viewport);
      expect(second.selectedTiles![0].content).toBe(DATA);
    } finally {
      first.finalize();
      second.finalize();
      tileset.finalize();
    }
  });

  it('uses the same cache when switching map to globe and back', async () => {
    const fetch = vi.fn(async () => DATA);
    const loader = new MVT2DLayer({data: 'https://example.com/{z}/{x}/{y}.mvt', fetch});
    const tileset = new Tileset2D({...loader._getTilesetOptions(), maxZoom: 0});
    const view = new Tile2DView(tileset);
    const consumer = new MVT2DLayer({
      data: tileset,
      renderSubLayers: props => {
        captured = props;
        return null;
      }
    });
    let captured: any;
    try {
      view.update(viewport);
      await waitLoaded(view);
      const tile = view.selectedTiles![0];
      const globe = new GlobeViewport({
        width: 128,
        height: 128,
        longitude: 0,
        latitude: 0,
        zoom: 0
      });
      for (const active of [viewport, globe, viewport]) {
        view.update(active);
        await waitLoaded(view);
        consumer.context = {viewport: active} as any;
        consumer.renderSubLayers({
          ...consumer.props,
          id: 'tile',
          data: tile.content,
          tile,
          _offset: 0
        } as any);
        if (active === globe) {
          expect(captured.coordinateSystem).toBe('lnglat');
          expect(captured.data[0].geometry.coordinates).toEqual([0, 0]);
        } else {
          expect(captured.coordinateSystem).toBe('OSMTile512');
          expect(captured.data).toBe(DATA);
          expect(captured.modelMatrix.transformAsPoint([0.5, 0.5, 0])).toEqual([256, 256, 0]);
        }
      }
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(DATA[0].geometry.coordinates).toEqual([0.5, 0.5]);
      expect(getMVTDataInWGS84(DATA, tile.index)).toBe(getMVTDataInWGS84(DATA, tile.index));
    } finally {
      view.finalize();
      tileset.finalize();
    }
  });
});

it('keeps an in-flight load alive when one consumer detaches', async () => {
  let finish: (data: any) => void = () => {};
  let signal: AbortSignal | undefined;
  const fetch = vi.fn((_url: string, options: any) => {
    signal = options.signal;
    return new Promise<any>(resolve => {
      finish = resolve;
    });
  });
  const loader = new MVT2DLayer({data: 'https://example.com/{z}/{x}/{y}.mvt', fetch});
  const tileset = new Tileset2D({...loader._getTilesetOptions(), maxZoom: 0});
  const a = new Tile2DView(tileset);
  const b = new Tile2DView(tileset);
  try {
    a.update(viewport);
    b.update(viewport);
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    a.finalize();
    expect(signal?.aborted).toBe(false);
    finish(DATA);
    await waitLoaded(b);
    expect(b.selectedTiles![0].content).toBe(DATA);
  } finally {
    a.finalize();
    b.finalize();
    tileset.finalize();
  }
});

it('converts picked geometry and highlights IDs without modifying shared data', () => {
  const layer = new MVT2DLayer({data: null, uniqueIdProperty: 'key', highlightedFeatureId: 9});
  const feature = {...DATA[0], properties: {...DATA[0].properties, key: 9}};
  const tile: any = {index: {x: 0, y: 0, z: 0}, content: [feature]};
  layer.context = {viewport} as any;
  layer.initializeState();
  const props = layer.getSubLayerPropsByTile(tile);
  expect(props.highlightedObjectIndex).toBe(0);
  expect(props.clipBounds).toEqual([0, 0, 1, 1]);
  const picked = layer.getPickingInfo({
    info: {picked: true, object: feature, index: 0},
    sourceLayer: {props: {tile, coordinateSystem: 'OSMTile512'}}
  } as any);
  expect(picked.object.geometry.coordinates).toEqual([0, 0]);
  expect(feature.geometry.coordinates).toEqual([0.5, 0.5]);
});

it('decodes an MLT into tile-local features before the cache owner has a context', async () => {
  const {MLTLoader} = await import('@loaders.gl/tiles/mlt');
  // MLTWriter point in "place". Only the layer-supplied MIME type identifies the format.
  const layer = new MVT2DLayer({
    data: 'data:application/octet-stream;base64,GQEFcGxhY2WAIAEEAhACAQEAE0ICBIAQgCA=',
    loaders: [MLTLoader],
    loadOptions: {mlt: {layerProperty: 'source', coordinates: 'wgs84', shape: 'arrow'}}
  });
  const data = await layer.getTileData({
    id: '0-0-0',
    index: {x: 0, y: 0, z: 0},
    bbox: {west: -180, east: 180, north: 85, south: -85}
  });
  expect(data).toEqual([
    {
      type: 'Feature',
      geometry: {type: 'Point', coordinates: [0.25, 0.5]},
      properties: {source: 'place'}
    }
  ]);
});

it('decodes an MVT before the cache owner has a deck.gl context', async () => {
  const {MVTLoader} = await import('@loaders.gl/tiles/mvt');
  // A valid protobuf tile containing an empty layer named "test", version 2.
  const bytes = Uint8Array.from([0x1a, 8, 0x0a, 4, 116, 101, 115, 116, 0x78, 2]);
  const url = `data:application/x-protobuf;base64,${Buffer.from(bytes).toString('base64')}`;
  const layer = new MVT2DLayer({data: url, loaders: [MVTLoader], loadOptions: {worker: false}});
  const tile: any = {id: '0-0-0', index: {x: 0, y: 0, z: 0}};
  expect(await layer.getTileData(tile)).toEqual([]);
});

it('skips failed tiles on a globe and maps highlights to filtered sublayer data', async () => {
  const {GeoJsonLayer} = await import('@deck.gl/layers');
  const layer = new MVT2DLayer({data: null, highlightedFeatureId: 9});
  layer.context = {viewport: new GlobeViewport({width: 128, height: 128, zoom: 0})} as any;
  layer.initializeState();
  const feature = {...DATA[0], id: 9};
  const tile: any = {index: {x: 0, y: 0, z: 0}, content: [DATA[0], feature]};
  expect(layer.renderSubLayers({data: null, tile} as any)).toBeNull();
  const sublayer = new GeoJsonLayer({data: [feature]});
  expect(layer.getSubLayerPropsByTile(tile, sublayer).highlightedObjectIndex).toBe(0);
  expect(
    layer.getSubLayerPropsByTile(tile, new GeoJsonLayer({data: [DATA[0]]})).highlightedObjectIndex
  ).toBe(-1);
});

it('retains independent hover highlights for consumers of the same data', () => {
  const a = new MVT2DLayer({data: null, highlightColor: [255, 0, 0, 255]});
  const b = new MVT2DLayer({data: null, highlightColor: [0, 255, 0, 255]});
  for (const layer of [a, b]) {
    layer.context = {viewport} as any;
    layer.initializeState();
    layer.setState = updates => Object.assign(layer.state, updates);
  }
  const tile: any = {content: DATA};
  (a as any)._updateAutoHighlight({object: DATA[0]});
  expect(a.getSubLayerPropsByTile(tile).highlightedObjectIndex).toBe(0);
  expect(b.getSubLayerPropsByTile(tile).highlightedObjectIndex).toBe(-1);
  expect(a.getSubLayerPropsByTile(tile).highlightColor).toEqual([255, 0, 0, 255]);
  expect(DATA[0].geometry.coordinates).toEqual([0.5, 0.5]);
});

it('decodes a real MVT feature into the canonical tile-local array', async () => {
  const {encode} = await import('@loaders.gl/core');
  const {MVTLoader, MVTWriter} = await import('@loaders.gl/tiles/mvt');
  const feature = {
    type: 'Feature',
    id: 7,
    properties: {name: 'test'},
    geometry: {type: 'Point', coordinates: [0.5, 0.5]}
  };
  const bytes = await encode({type: 'FeatureCollection', features: [feature]}, MVTWriter, {
    mvt: {tileIndex: {x: 0, y: 0, z: 0}}
  });
  const url = `data:application/x-protobuf;base64,${Buffer.from(bytes).toString('base64')}`;
  const loader = new MVT2DLayer({data: url, loaders: [MVTLoader], loadOptions: {worker: false}});
  const data = await loader.getTileData({index: {x: 0, y: 0, z: 0}, id: 'tile'} as any);
  expect(Array.isArray(data)).toBe(true);
  expect(data).toHaveLength(1);
  expect(data[0].geometry.coordinates).toEqual([0.5, 0.5]);
  expect(data[0].properties.name).toBe('test');
});

it('invalidates planar clipping when a geographic extrusion switches to a globe', () => {
  const baseUpdate = vi.spyOn(Tile2DLayer.prototype, 'updateState').mockImplementation(() => {});
  const layer = new MVT2DLayer({data: null, extruded: true});
  layer.context = {viewport} as any;
  layer.initializeState();
  layer.state.geographic = true;
  layer.state.globe = false;
  try {
    layer.state.tileLayers.set('sentinel', []);
    layer.context = {viewport: new GlobeViewport({width: 128, height: 128, zoom: 0})} as any;
    layer.updateState({changeFlags: {viewportChanged: true}} as any);
    expect(layer.state.tileLayers.size).toBe(0);
    expect(layer.state.globe).toBe(true);
    layer.state.tileLayers.set('sentinel', []);
    layer.context = {viewport} as any;
    layer.updateState({changeFlags: {viewportChanged: true}} as any);
    expect(layer.state.tileLayers.size).toBe(0);
    expect(layer.state.globe).toBe(false);
  } finally {
    baseUpdate.mockRestore();
  }
});

it('keeps one ClipExtension when a caller supplies it', () => {
  const clipExtension = new ClipExtension();
  const layer = new MVT2DLayer({data: null, extensions: [clipExtension]});
  layer.context = {viewport} as any;
  const rendered = layer.renderSubLayers({
    ...layer.props,
    id: 'tile',
    data: DATA,
    _offset: 0,
    tile: {index: {x: 0, y: 0, z: 0}}
  } as any) as GeoJsonLayer;

  expect(rendered.props.extensions).toEqual([clipExtension]);
});

it('uses native bounds for projected vector tiles, including reversed rows and nested coordinates', () => {
  const layer = new MVT2DLayer({data: null, extruded: true});
  layer.context = {viewport: new OrthographicViewport({width: 100, height: 100})} as any;
  layer.initializeState();
  const tile = {index: {x: 0, y: 0, z: 0}, bbox: {left: 100, top: 80, right: 140, bottom: 60}};
  const data = [
    {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [0, 0, 4],
          [0.25, 1, 5]
        ]
      }
    }
  ];
  const sub = layer.renderSubLayers({tile, data} as any) as GeoJsonLayer;
  expect(sub.props.coordinateSystem).toBe('cartesian');
  expect(sub.props.data).toMatchObject([
    {
      geometry: {
        coordinates: [
          [100, 80, 4],
          [110, 60, 5]
        ]
      }
    }
  ]);
  const props = layer.getSubLayerPropsByTile(tile as any, sub);
  expect(props.clipBounds).toEqual([100, 60, 140, 80]);
  const rendered = sub.clone(props);
  expect(layer.getSubLayerPropsByTile(tile as any, rendered).clipBounds).toBe(props.clipBounds);
  tile.bbox.right = 160;
  expect(layer.getSubLayerPropsByTile(tile as any, rendered).clipBounds).toEqual([
    100, 60, 160, 80
  ]);
  expect(data[0].geometry.coordinates[1]).toEqual([0.25, 1, 5]);
});
