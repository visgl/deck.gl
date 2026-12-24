// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {beforeAll, expect, test, vi} from 'vitest';
import {
  _CustomProjectionView as CustomProjectionView,
  GlobeView,
  LayerManager,
  MapView,
  type Viewport
} from '@deck.gl/core';
import {TerrainLayer, _Tile2DHeader as Tile2DHeader, TileLayer} from '@deck.gl/geo-layers';
import type {SimpleMeshLayer} from '@deck.gl/mesh-layers';
import type {MeshAttributes} from '@loaders.gl/core/schema';
import {NullDevice} from '@luma.gl/core/test-utils';
import {tileToBoundingBox} from '../../../modules/geo-layers/src/tileset-2d';

/** Source tile zoom shared by the fixtures. */
const TILE_ZOOM = 3;
/** Texture coordinates of the four terrain corners. */
const TEXCOORD_0 = {size: 2, value: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1])};

let viewport: Viewport;
beforeAll(async () => {
  const view = new CustomProjectionView({crs: '+proj=eqearth +datum=WGS84 +units=m'});
  await view.initialize();
  viewport = view.makeViewport({
    width: 400,
    height: 300,
    viewState: {center: [0, 0, 0], zoom: TILE_ZOOM}
  })!;
});

/** Load a mesh whose corners use the overlapped bounds sent to the terrain loader. */
async function loadTerrainTile(x: number, extraAttributes: MeshAttributes = {}) {
  const y = 2 ** (TILE_ZOOM - 1);
  const tile = new Tile2DHeader({x, y, z: TILE_ZOOM});
  tile.id = `${TILE_ZOOM}/${x}/${y}`;
  tile.bbox = tileToBoundingBox(viewport, x, y, TILE_ZOOM);
  const layer = new TerrainLayer({
    elevationData: 'terrain/{z}/{x}/{y}.png',
    fetch: async (_url, {loadOptions}) => {
      const [minX, minY, maxX, maxY] = loadOptions.terrain.bounds;
      return {
        attributes: {
          POSITION: {
            size: 3,
            value: new Float32Array([
              minX,
              minY,
              0,
              maxX,
              minY,
              0,
              maxX,
              maxY,
              100,
              minX,
              maxY,
              100
            ])
          },
          TEXCOORD_0,
          ...extraAttributes
        }
      };
    }
  });
  layer.context = {viewport} as typeof layer.context;
  layer.state = {isTiled: true};
  tile.content = await layer.getTiledTerrainData(tile);
  const meshLayer = layer.renderSubLayers({...layer.props, id: tile.id, data: tile.content, tile})!;
  const {attributes} = meshLayer.props.mesh as {attributes: MeshAttributes};
  return {attributes, origin: meshLayer.props.coordinateOrigin};
}

test('TerrainLayer keeps a shared Web Mercator tile distinct on the globe and map', async () => {
  const viewOptions = {
    width: 400,
    height: 300,
    viewState: {longitude: 45, latitude: 40, zoom: 2}
  };
  // Tile 2/2/1 spans [0, 90] degrees east and [0, 66.51] degrees north. Its middle
  // row is at 40.98 degrees, far from the midpoint of its latitude bounds.
  const tile = new Tile2DHeader({x: 2, y: 1, z: 2});
  tile.id = '2/2/1';
  tile.bbox = tileToBoundingBox(new MapView().makeViewport(viewOptions)!, 2, 1, 2);
  const positions = new Float32Array([255.75, 384.25, 0, 320, 320, 20, 384.25, 255.75, -10]);
  const textureCoordinates = {size: 2, value: new Float32Array([0, 0, 0.5, 0.5, 1, 1])};
  const sourceMesh = {
    attributes: {POSITION: {size: 3, value: positions}, TEXCOORD_0: textureCoordinates}
  };
  const loadTile = async (view: GlobeView | MapView) => {
    const layer = new TerrainLayer({
      elevationData: 'terrain/{z}/{x}/{y}.png',
      tileSize: 512,
      fetch: async (_url, {loadOptions}) => {
        // The loader builds the same grid, including one pixel of overlap, for both views.
        expect(loadOptions.terrain.bounds).toEqual([255.75, 255.75, 384.25, 384.25]);
        return sourceMesh;
      }
    });
    layer.context = {viewport: view.makeViewport(viewOptions)!} as typeof layer.context;
    layer.state = {isTiled: true};
    const [mesh] = await layer.getTiledTerrainData(tile);
    return mesh!;
  };
  const [globeMesh, mapMesh] = await Promise.all([
    loadTile(new GlobeView()),
    loadTile(new MapView())
  ]);
  expect(mapMesh).toBe(sourceMesh);
  expect(mapMesh.attributes.POSITION.value).toEqual(
    new Float32Array([255.75, 384.25, 0, 320, 320, 20, 384.25, 255.75, -10])
  );
  expect(globeMesh.attributes.POSITION.value).not.toBe(positions);
  expect(globeMesh.attributes.TEXCOORD_0).toBe(textureCoordinates);
  const projected = globeMesh.attributes.POSITION.value;
  expect(projected[3]).toBe(45);
  expect(projected[4]).toBeCloseTo(40.979898, 5);
  expect(projected[5]).toBe(20);
  expect(globeMesh.header?.boundingBox?.map(bound => bound.map(Math.fround))).toEqual([
    [projected[0], projected[7], -10],
    [projected[6], projected[1], 20]
  ]);
});

test.each([
  {side: 'west', x: 0, sign: -1},
  {side: 'east', x: 2 ** TILE_ZOOM - 1, sign: 1}
])(
  'TerrainLayer#CustomProjectionView keeps the $side tile on its side of the antimeridian',
  async ({x, sign}) => {
    const {attributes, origin} = await loadTerrainTile(x);
    const positions = attributes.POSITION.value;
    for (let i = 0; i < positions.length; i += 3) {
      expect((positions[i] + origin[0]) * sign, `vertex ${i / 3}`).toBeGreaterThan(0);
    }
  }
);

test.each(['NORMAL', 'normals'])(
  'TerrainLayer#CustomProjectionView drops %s but keeps texture coordinates',
  async normalName => {
    const {attributes} = await loadTerrainTile(3, {
      [normalName]: {size: 3, value: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])}
    });
    expect(attributes).not.toHaveProperty(normalName);
    expect(attributes.TEXCOORD_0).toBe(TEXCOORD_0);
  }
);

test('TerrainLayer#CustomProjectionView draws the mesh of each CRS in its own sublayer', () => {
  // While the mesh of a new CRS loads, the old sublayer must not draw its mesh at the new origin.
  const layer = new TerrainLayer({elevationData: 'terrain.png', bounds: [-10, -10, 10, 10]});
  layer.context = {viewport} as typeof layer.context;
  const getMeshLayerId = (crs: string | null) => {
    layer.state = {isTiled: false, terrain: new Promise(() => {}), crs} as typeof layer.state;
    return (layer.renderLayers() as {id: string}).id;
  };
  expect(getMeshLayerId('crs-a')).not.toBe(getMeshLayerId('crs-b'));
  expect(getMeshLayerId(null)).toBe(getMeshLayerId(null));
});

test('TerrainLayer#CustomProjectionView keeps _subLayerProps.mesh overrides for each CRS', () => {
  const layer = new TerrainLayer({
    elevationData: 'terrain.png',
    bounds: [-10, -10, 10, 10],
    _subLayerProps: {mesh: {pickable: false, visible: false}}
  });
  layer.context = {viewport} as typeof layer.context;
  layer.state = {
    isTiled: false,
    terrain: new Promise(() => {}),
    crs: 'crs-a'
  } as typeof layer.state;
  const meshLayer = layer.renderLayers() as {
    id: string;
    props: {pickable: boolean; visible: boolean};
  };
  expect(meshLayer.id).toContain('crs-a');
  expect(meshLayer.props.visible).toBe(false);
  expect(meshLayer.props.pickable).toBe(false);
});

test('TerrainLayer#CustomProjectionView keeps the mesh when only the view resolution changes', async () => {
  // The resolution does not change the converted mesh or its origin.
  const view = new CustomProjectionView({
    crs: '+proj=eqearth +datum=WGS84 +units=m',
    resolution: 64
  });
  await view.initialize();
  const fineViewport = view.makeViewport({
    width: 400,
    height: 300,
    viewState: {center: [0, 0, 0], zoom: TILE_ZOOM}
  })!;
  expect(fineViewport.projectionSignature).not.toBe(viewport.projectionSignature);

  const layer = new TerrainLayer({
    elevationData: 'terrain.png',
    bounds: [-10, -10, 10, 10],
    fetch: () => new Promise(() => {})
  });
  const update = (context: Viewport) => {
    layer.context = {viewport: context} as typeof layer.context;
    layer.updateState({props: layer.props, oldProps: layer.props} as Parameters<
      typeof layer.updateState
    >[0]);
    return {
      request: layer.state.projectedTerrainRequest,
      id: (layer.renderLayers() as {id: string}).id
    };
  };
  layer.state = {isTiled: false};
  const before = update(viewport);
  const after = update(fineViewport);
  expect(before.request).toBeInstanceOf(Promise);
  expect(after.request).toBe(before.request);
  expect(after.id).toBe(before.id);
});

test.each(['resolves', 'rejects'])(
  'TerrainLayer#CustomProjectionView keeps the original mesh origin until a bounds reload %s',
  async outcome => {
    /** Creates a mesh from three corners of the requested bounds. */
    const makeMesh = ([west, south, east, north]: [number, number, number, number]) => ({
      attributes: {
        POSITION: {
          size: 3,
          value: new Float32Array([west, south, 0, east, south, 0, east, north, 0])
        },
        TEXCOORD_0: {size: 2, value: new Float32Array([0, 0, 1, 0, 1, 1])}
      },
      indices: {size: 1, value: new Uint32Array([0, 1, 2])}
    });
    const bounds: [number, number, number, number] = [-10, -10, 10, 10];
    const nextBounds: typeof bounds = [20, -10, 40, 10];
    const fetch = vi.fn(async () => makeMesh(bounds));
    const onError = vi.fn();
    const layer = new TerrainLayer({elevationData: 'terrain.png', bounds, fetch});
    const device = new NullDevice({});
    const manager = new LayerManager(device, {viewport});
    manager.setProps({onError});
    try {
      manager.setLayers([layer]);
      await expect
        .poll(() => {
          manager.updateLayers();
          return layer.isLoaded;
        })
        .toBe(true);
      const [original] = layer.getSubLayers() as SimpleMeshLayer[];
      const {mesh, coordinateOrigin} = original.props;
      expect(mesh).toBeTruthy();

      let finishReload!: () => void;
      const loadError = new Error('replacement terrain failed');
      fetch.mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            finishReload = () => {
              if (outcome === 'resolves') {
                resolve(makeMesh(nextBounds));
              } else {
                reject(loadError);
              }
            };
          })
      );
      const nextLayer: TerrainLayer = layer.clone({bounds: nextBounds});
      manager.setLayers([nextLayer]);
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(nextLayer.isLoaded).toBe(false);
      const [pending] = nextLayer.getSubLayers() as SimpleMeshLayer[];
      expect(pending.props.mesh).toBe(mesh);
      expect(pending.props.coordinateOrigin).toEqual(coordinateOrigin);

      finishReload();
      if (outcome === 'rejects') {
        await expect.poll(() => onError.mock.calls.length).toBe(1);
        expect(onError).toHaveBeenCalledWith(expect.objectContaining({cause: loadError}), pending);
        manager.updateLayers();
        const [failed] = nextLayer.getSubLayers() as SimpleMeshLayer[];
        expect(failed.props.mesh).toBe(mesh);
        expect(failed.props.coordinateOrigin).toEqual(coordinateOrigin);
        expect(nextLayer.isLoaded).toBe(true);
      } else {
        await expect
          .poll(() => {
            manager.updateLayers();
            return nextLayer.isLoaded;
          })
          .toBe(true);
        const [loaded] = nextLayer.getSubLayers() as SimpleMeshLayer[];
        expect(loaded.props.mesh).not.toBe(mesh);
        const converter = viewport.crs!.converter.WGS84;
        const [x, y] = converter.from(converter.normalize([30, 0, 0]));
        expect(loaded.props.coordinateOrigin).toEqual([Math.round(x), Math.round(y), 0]);
        expect(onError).not.toHaveBeenCalled();
      }
    } finally {
      manager.finalize();
      device.destroy();
    }
  }
);

test('TerrainLayer#CustomProjectionView settles when the first mesh load fails', async () => {
  let rejectLoad!: (error: Error) => void;
  const loadError = new Error('initial terrain failed');
  const layer = new TerrainLayer({
    elevationData: 'terrain.png',
    bounds: [-10, -10, 10, 10],
    fetch: () =>
      new Promise((_resolve, reject) => {
        rejectLoad = reject;
      })
  });
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport});
  const onError = vi.fn();
  manager.setProps({onError});
  try {
    manager.setLayers([layer]);
    expect(layer.isLoaded).toBe(false);
    const [pending] = layer.getSubLayers();

    rejectLoad(loadError);
    await expect.poll(() => onError.mock.calls.length).toBe(1);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({cause: loadError}), pending);
    manager.updateLayers();
    expect(layer.isLoaded).toBe(true);
  } finally {
    manager.finalize();
    device.destroy();
  }
});

/** Starts loading a single terrain tile through the layer manager. */
function startTiledTerrain(viewport: Viewport) {
  const fetch = vi.fn(async () => ({
    header: {
      boundingBox: [
        [256, 256, 0],
        [260, 260, 0]
      ]
    },
    attributes: {
      POSITION: {
        size: 3,
        value: new Float32Array([256, 256, 0, 260, 256, 0, 260, 260, 0, 256, 260, 0])
      },
      TEXCOORD_0
    },
    indices: {size: 1, value: new Uint32Array([0, 1, 2, 0, 2, 3])}
  }));
  const layer = new TerrainLayer({elevationData: 'terrain/{z}/{x}/{y}.png', maxZoom: 0, fetch});
  const device = new NullDevice({});
  const manager = new LayerManager(device, {viewport});
  manager.setProps({
    onError: (error: Error) => {
      throw error;
    }
  });
  manager.setLayers([layer]);
  return {device, fetch, layer, manager};
}

/** Updates layers until the selected terrain tile has a mesh sublayer. */
async function waitForTerrainTile(manager: LayerManager, layer: TerrainLayer): Promise<TileLayer> {
  await expect
    .poll(() => {
      manager.updateLayers();
      const tileLayer = layer.getSubLayers()[0];
      return layer.isLoaded && tileLayer instanceof TileLayer && tileLayer.getSubLayers().length;
    })
    .toBe(1);
  return layer.getSubLayers()[0] as TileLayer;
}

test.each([
  {name: 'MapView', ViewClass: MapView},
  {name: 'GlobeView', ViewClass: GlobeView},
  {name: 'CustomProjectionView', ViewClass: CustomProjectionView}
])('TerrainLayer keeps loaded tiles when only $name resolution changes', async ({ViewClass}) => {
  const viewProps = {id: 'terrain-view', crs: '+proj=eqearth +datum=WGS84 +units=m'};
  const view = new ViewClass(viewProps);
  await view.initialize();
  const fineView = new ViewClass({...viewProps, resolution: 64});
  await fineView.initialize();
  const viewportOptions = {
    width: 400,
    height: 300,
    viewState: {
      center: [0, 0, 0] as [number, number, number],
      longitude: 0,
      latitude: 0,
      zoom: TILE_ZOOM
    }
  };
  const coarseViewport = view.makeViewport(viewportOptions)!;
  const fineViewport = fineView.makeViewport(viewportOptions)!;
  expect(fineViewport.projectionSignature).not.toBe(coarseViewport.projectionSignature);

  const {device, fetch, layer, manager} = startTiledTerrain(coarseViewport);
  try {
    const tileset = (await waitForTerrainTile(manager, layer)).state.tileset!;
    const content = tileset.selectedTiles![0].content;
    expect(fetch).toHaveBeenCalledTimes(1);

    manager.setViewports([fineViewport], [fineView]);
    manager.updateLayers();

    const fineTileset = (await waitForTerrainTile(manager, layer)).state.tileset;
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fineTileset).toBe(tileset);
    expect(tileset.selectedTiles![0].content).toBe(content);
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('TerrainLayer drops old tiled meshes while tiles for a new CRS load', async () => {
  const view = new CustomProjectionView({crs: '+proj=eqearth +lon_0=10 +datum=WGS84 +units=m'});
  await view.initialize();
  const nextViewport = view.makeViewport({
    width: 400,
    height: 300,
    viewState: {center: [0, 0, 0], zoom: TILE_ZOOM}
  })!;
  expect(nextViewport.crs.signature).not.toBe(viewport.crs?.signature);

  const {device, fetch, layer, manager} = startTiledTerrain(viewport);
  try {
    const originalTileLayer = await waitForTerrainTile(manager, layer);
    const originalTileset = originalTileLayer.state.tileset!;
    fetch.mockImplementationOnce(() => new Promise(() => {}));

    manager.setViewports([nextViewport], [view]);
    manager.updateLayers();

    expect(manager.getLayers().filter(sublayer => !sublayer.isComposite)).toHaveLength(0);
    const nextTileLayer = layer.getSubLayers()[0] as TileLayer;
    expect(nextTileLayer.id).not.toBe(originalTileLayer.id);
    expect(originalTileset.tiles).toHaveLength(0);
    await expect.poll(() => fetch.mock.calls.length).toBe(2);
    expect(layer.isLoaded).toBe(false);
  } finally {
    manager.finalize();
    device.destroy();
  }
});

test('TerrainLayer drops globe tiles while the flat mesh loads above zoom 12', async () => {
  const view = new GlobeView();
  const getViewport = (zoom: number) =>
    view.makeViewport({
      width: 400,
      height: 300,
      viewState: {longitude: 0, latitude: 0, zoom}
    })!;
  const {device, fetch, layer, manager} = startTiledTerrain(getViewport(12));
  try {
    const globeTiles = await waitForTerrainTile(manager, layer);
    const globeMesh = globeTiles.getSubLayers()[0] as SimpleMeshLayer;
    expect(globeMesh.props.coordinateSystem).toBe('lnglat');
    fetch.mockImplementationOnce(() => new Promise(() => {}));

    manager.setViewports([getViewport(13)], [view]);
    manager.updateLayers();

    const flatTiles = layer.getSubLayers()[0] as TileLayer;
    expect(flatTiles.id).not.toBe(globeTiles.id);
    expect(flatTiles.getSubLayers()).toHaveLength(0);
    await expect.poll(() => fetch.mock.calls.length).toBe(2);
  } finally {
    manager.finalize();
    device.destroy();
  }
});
