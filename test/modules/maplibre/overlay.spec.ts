// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {FlyToInterpolator, GlobeView, GlobeViewport, MapView} from '@deck.gl/core';
import {BrushingExtension} from '@deck.gl/extensions';
import {BitmapLayer, ScatterplotLayer, SolidPolygonLayer} from '@deck.gl/layers';
import {MapLibreOverlay} from '@deck.gl/maplibre';
import {device} from '@deck.gl/test-utils';
import {addMetersToLngLat} from '@math.gl/geospatial/web-mercator';
// The MapLibre versions under test. README.md in this folder says why each is here.
import {
  Map as MapLibreV4Map,
  addProtocol as addProtocolV4,
  removeProtocol as removeProtocolV4
} from 'maplibre-gl-v4';
import {
  Map as MapLibreV5Map,
  Marker as MapLibreV5Marker,
  Popup as MapLibreV5Popup,
  addProtocol as addProtocolV5,
  removeProtocol as removeProtocolV5
} from 'maplibre-gl-v5';
import {
  Map as MapLibreV6Map,
  addProtocol as addProtocolV6,
  removeProtocol as removeProtocolV6
} from 'maplibre-gl-v6';
import {
  Map as MapLibreV622Map,
  addProtocol as addProtocolV622,
  removeProtocol as removeProtocolV622
} from 'maplibre-gl-v6-22';
import {test, expect, vi} from 'vitest';
import 'maplibre-gl-v5/dist/maplibre-gl.css';

import {getMapLibreElevation} from '../../../modules/maplibre/src/compatibility';
import {getMapLibreViewState} from '../../../modules/maplibre/src/deck-utils';

import type {GeoJSONSource, Map as MapLibreMap} from 'maplibre-gl-v6';

const webglTest = device.type === 'webgl' ? test : test.skip;

function waitForRender(condition: () => boolean, update?: () => void): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    let animationFrame = 0;
    let finished = false;
    const timeout = setTimeout(() => {
      finished = true;
      cancelAnimationFrame(animationFrame);
      reject(new Error('MapLibre render timed out'));
    }, 5000);
    const check = () => {
      if (finished) {
        return;
      }
      if (condition()) {
        finished = true;
        clearTimeout(timeout);
        resolve();
      } else {
        animationFrame = requestAnimationFrame(check);
      }
    };
    update?.();
    check();
  });
}

/** Resolves on the next MapLibre event of the type */
function waitForMapEvent(map: MapLibreMap, type: 'load' | 'idle'): Promise<void> {
  return new Promise<void>(resolve => map.once(type, () => resolve()));
}

function readCenterPixel(gl: WebGL2RenderingContext): number[] {
  const pixel = new Uint8Array(4);
  gl.readPixels(
    Math.floor(gl.drawingBufferWidth / 2),
    Math.floor(gl.drawingBufferHeight / 2),
    1,
    1,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    pixel
  );
  return Array.from(pixel);
}

/** Returns the URL of a raster-dem tile of constant height, in the Mapbox Terrain-RGB encoding */
async function createDemTileURL(elevation: number): Promise<string> {
  const value = Math.round((elevation + 10000) * 10);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.fillStyle = `rgb(${value >> 16}, ${(value >> 8) & 255}, ${value & 255})`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  return URL.createObjectURL(blob!);
}

/** Returns a square polygon around a location, with sides of `size` meters */
function getSquarePolygon(center: number[], size: number): [number, number][] {
  const half = size / 2;
  return [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
    [-half, -half]
  ].map(offset => addMetersToLngLat(center, offset) as [number, number]);
}

/**
 * Renders a MapLibre frame and returns, for the red, green and blue channel, the centroid of the
 * pixels in that color only, weighted by intensity, in CSS pixels
 */
function readColorCentroids(map: MapLibreMap): Promise<({x: number; y: number} | null)[]> {
  return new Promise(resolve => {
    // Read before the frame is presented, the drawing buffer is not preserved
    map.once('render', () => {
      const canvas = map.getCanvas();
      const gl = canvas.getContext('webgl2')!;
      const {drawingBufferWidth: width, drawingBufferHeight: height} = gl;
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      const scale = width / canvas.clientWidth;

      resolve(
        [0, 1, 2].map(channel => {
          let sumX = 0;
          let sumY = 0;
          let sumWeight = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            const value = pixels[i + channel];
            const otherChannels = pixels[i] + pixels[i + 1] + pixels[i + 2] - value;
            if (value > 16 && otherChannels < 16) {
              const pixelIndex = i / 4;
              sumX += ((pixelIndex % width) + 0.5) * value;
              sumY += (height - Math.floor(pixelIndex / width) - 0.5) * value;
              sumWeight += value;
            }
          }
          return sumWeight ? {x: sumX / sumWeight / scale, y: sumY / sumWeight / scale} : null;
        })
      );
    });
    map.triggerRepaint();
  });
}

// Aliases in modules/maplibre/package.json pin the earliest supported release of each major, and
// 6.22.0, whose globe camera targets the terrain at every zoom.
// Add an alias, import, and entry here when supporting a new major.
const MAPLIBRE_VERSIONS = [
  {
    version: '4.5.1',
    MapClass: MapLibreV4Map,
    addProtocol: addProtocolV4,
    removeProtocol: removeProtocolV4
  },
  {
    version: '5.0.0',
    MapClass: MapLibreV5Map,
    addProtocol: addProtocolV5,
    removeProtocol: removeProtocolV5
  },
  {
    version: '6.0.0',
    MapClass: MapLibreV6Map,
    addProtocol: addProtocolV6,
    removeProtocol: removeProtocolV6
  },
  {
    version: '6.22.0',
    MapClass: MapLibreV622Map,
    addProtocol: addProtocolV622,
    removeProtocol: removeProtocolV622
  }
];

test('MapLibreOverlay overlaid uses only public MapLibre APIs', () => {
  const container = document.createElement('div');
  Object.defineProperties(container, {
    clientWidth: {value: 800},
    clientHeight: {value: 600}
  });
  const mapCanvas = container.appendChild(document.createElement('canvas'));
  const map = {
    get transform(): never {
      throw new Error('MapLibre private API accessed: transform');
    },
    get painter(): never {
      throw new Error('MapLibre private API accessed: painter');
    },
    get style(): never {
      throw new Error('MapLibre private API accessed: style');
    },
    getCenter: () => ({lng: -122.45, lat: 37.78}),
    getZoom: () => 14,
    getBearing: () => 0,
    getPitch: () => 0,
    getPadding: () => ({left: 0, right: 0, top: 0, bottom: 0}),
    getRenderWorldCopies: () => true,
    getCenterElevation: () => 125,
    getProjection: () => {
      throw new Error('Style is not loaded');
    },
    getContainer: () => container,
    getCanvas: () => mapCanvas,
    on() {},
    off() {}
  } as unknown as Parameters<MapLibreOverlay['onAdd']>[0];
  const overlay = new MapLibreOverlay({device, layers: []});

  const control = overlay.onAdd(map);
  const canvasContainer = overlay._deck!.props.parent as HTMLElement;
  expect(mapCanvas.nextElementSibling).toBe(canvasContainer);
  expect(control.contains(canvasContainer)).toBe(false);
  expect(canvasContainer.style.zIndex).toBe('');
  container.appendChild(control);

  expect(overlay._deck).toBeTruthy();
  expect(overlay._deck!.props.deviceProps?.type).toBe('webgl');
  expect(overlay._deck!.props.viewState.position).toEqual([0, 0, 125]);
  expect(overlay._deck!.props.views.id).toBe('maplibre');

  overlay.onRemove(map);
  expect(overlay._deck).toBeFalsy();
  // Only the map's own canvas is left
  expect([...container.children]).toEqual([mapCanvas]);
});

/** A map with only the public methods the overlaid overlay uses, plus camera spies. */
function createCameraMap() {
  const container = document.createElement('div');
  Object.defineProperties(container, {
    clientWidth: {value: 800},
    clientHeight: {value: 600}
  });
  const mapCanvas = container.appendChild(document.createElement('canvas'));
  const camera = {jumpTo: vi.fn(), easeTo: vi.fn(), flyTo: vi.fn()};
  const map = {
    getCenter: () => ({lng: -122.45, lat: 37.78}),
    getZoom: () => 14,
    getBearing: () => 0,
    getPitch: () => 0,
    getPadding: () => ({left: 0, right: 0, top: 0, bottom: 0}),
    getRenderWorldCopies: () => true,
    getCenterElevation: () => 0,
    getProjection: () => {
      throw new Error('Style is not loaded');
    },
    getContainer: () => container,
    getCanvas: () => mapCanvas,
    on() {},
    off() {},
    ...camera
  } as unknown as Parameters<MapLibreOverlay['onAdd']>[0];
  return {map, camera};
}

test('MapLibreOverlay#getViewports forwards to the overlaid Deck while the overlay is on a map', async () => {
  const {map} = createCameraMap();
  const overlay = new MapLibreOverlay({device, layers: []});
  expect(overlay.getViewports(), 'before onAdd').toEqual([]);

  overlay.onAdd(map);
  const deck = overlay._deck!;
  await expect.poll(() => deck.isInitialized).toBe(true);
  expect(overlay.getViewports(), "the Deck's viewports").toEqual(deck.getViewports());

  overlay.onRemove(map);
  expect(overlay.getViewports(), 'after onRemove').toEqual([]);
});

test('MapLibreOverlay moves the map when deck.gl changes the map view state', () => {
  const {map, camera} = createCameraMap();
  const onViewStateChange = vi.fn(() => undefined);
  const overlay = new MapLibreOverlay({device, layers: [], onViewStateChange});
  overlay.onAdd(map);
  const changeViewState = (viewId: string, viewState: Record<string, unknown>) =>
    overlay._deck!.props.onViewStateChange({viewId, viewState, interactionState: {}} as any);
  const viewState = {longitude: -122, latitude: 37, zoom: 15, bearing: 10, pitch: 20};
  const target = {center: [-122, 37], zoom: 15, bearing: 10, pitch: 20};

  // A view state without a transition, such as one from ResetViewWidget without a duration
  changeViewState('maplibre', viewState);
  expect(onViewStateChange).toHaveBeenCalledTimes(1);
  expect(camera.jumpTo).toHaveBeenCalledWith(target);

  // ZoomWidget and ResetViewWidget transition with a FlyToInterpolator
  changeViewState('maplibre', {
    ...viewState,
    transitionDuration: 200,
    transitionInterpolator: new FlyToInterpolator()
  });
  expect(camera.flyTo).toHaveBeenCalledWith({...target, duration: 200});

  changeViewState('maplibre', {...viewState, transitionDuration: 300});
  expect(camera.easeTo).toHaveBeenCalledWith({...target, duration: 300});

  // Views beside the map's own view don't move the map
  changeViewState('minimap', viewState);
  expect(camera.jumpTo).toHaveBeenCalledTimes(1);

  overlay.onRemove(map);
});

test('MapLibreOverlay moves the map to the view state the app returns', () => {
  const {map, camera} = createCameraMap();
  const overlay = new MapLibreOverlay({device, layers: []});
  overlay.onAdd(map);
  // A new callback from setProps replaces the old one, and its return value wins
  overlay.setProps({
    onViewStateChange: ({viewState}) => ({...viewState, zoom: 3}) as any
  });
  overlay._deck!.props.onViewStateChange({
    viewId: 'maplibre',
    viewState: {longitude: 0, latitude: 0, zoom: 9},
    interactionState: {}
  } as any);
  expect(camera.jumpTo).toHaveBeenCalledWith({center: [0, 0], zoom: 3});
  overlay.onRemove(map);
});

test('MapLibreOverlay targets the terrain elevation like the MapLibre camera', () => {
  const TEST_CASES = [
    {projection: 'mercator', zoom: 10, position: [0, 0, 125]},
    // The mock map has no version, so it follows MapLibre before 6.22: the globe camera targets
    // sea level and transitions to Web Mercator from zoom 11 to 12
    {projection: 'globe', zoom: 10, position: [0, 0, 0]},
    {projection: 'globe', zoom: 11.5, position: [0, 0, 62.5]},
    {projection: 'globe', zoom: 12, position: [0, 0, 125]},
    {projection: 'globe', zoom: 13, position: [0, 0, 125]}
  ];

  for (const {projection, zoom, position} of TEST_CASES) {
    const map = {
      getCenter: () => ({lng: 13.47, lat: 48.57}),
      getZoom: () => zoom,
      getBearing: () => 0,
      getPitch: () => 60,
      getPadding: () => ({left: 0, right: 0, top: 0, bottom: 0}),
      getRenderWorldCopies: () => true,
      getCenterElevation: () => 125,
      getProjection: () => ({type: projection})
    } as unknown as Parameters<typeof getMapLibreViewState>[0];

    expect(getMapLibreViewState(map).position, `${projection} at zoom ${zoom}`).toEqual(position);
  }
});

for (const {version, MapClass} of MAPLIBRE_VERSIONS) {
  webglTest(`MapLibreOverlay renders with MapLibre ${version}`, async () => {
    const container = document.createElement('div');
    Object.assign(container.style, {width: '400px', height: '300px'});
    document.body.append(container);

    const map = new MapClass({
      container,
      style: {
        version: 8,
        sources: {},
        layers: [{id: 'labels', type: 'background'}]
      },
      center: [-122.45, 37.78],
      zoom: 14,
      attributionControl: false
    }) as unknown as MapLibreMap;
    try {
      await new Promise<void>(resolve => map.once('load', () => resolve()));

      for (const interleaved of [false, true]) {
        map.jumpTo({center: [-122.45, 37.78], zoom: 14});
        let centerPixel: number[] = [];
        const image = new ImageData(new Uint8ClampedArray([255, 0, 0, 255]), 1, 1);
        const bounds: [number, number, number, number] = [-122.46, 37.77, -122.44, 37.79];
        const overlay = new MapLibreOverlay({
          interleaved,
          device: interleaved ? undefined : device,
          onAfterRender: ({device: renderDevice}) => {
            const gl = renderDevice?.handle as WebGL2RenderingContext | undefined;
            if (!gl || interleaved) {
              return;
            }
            const renderedPixel = readCenterPixel(gl);
            if (renderedPixel[0] === 255) {
              centerPixel = renderedPixel;
            }
          },
          layers: [
            new BitmapLayer({id: 'under-labels', image, bounds, beforeId: 'labels'}),
            new BitmapLayer({id: 'above-labels', image, bounds})
          ]
        });

        map.addControl(overlay);
        map.triggerRepaint();
        await waitForRender(() => {
          if (interleaved) {
            const renderedPixel = readCenterPixel(map.getCanvas().getContext('webgl2')!);
            if (renderedPixel[0] === 255) {
              centerPixel = renderedPixel;
            }
          }
          return Boolean(overlay._deck?.isInitialized && centerPixel[0] === 255);
        });

        expect(overlay._deck).toBeTruthy();
        expect(overlay.getCanvas() === map.getCanvas()).toBe(interleaved);
        if (interleaved) {
          expect(map.getLayersOrder()).toEqual([
            'deck-maplibre-layer-group-before:labels',
            'labels',
            'deck-maplibre-layer-group-last'
          ]);
        }

        expect(centerPixel).toEqual([255, 0, 0, 255]);

        map.jumpTo({center: [-122.4, 37.8], zoom: 12});
        map.triggerRepaint();
        await waitForRender(() => overlay._deck!.props.viewState.zoom === map.getZoom());

        const viewState = overlay._deck!.props.viewState;
        expect(viewState.longitude).toBeCloseTo(map.getCenter().lng);
        expect(viewState.latitude).toBeCloseTo(map.getCenter().lat);
        expect(viewState.zoom).toBe(map.getZoom());

        map.removeControl(overlay);
        expect(overlay._deck).toBeFalsy();
        if (!interleaved) {
          // MapLibre leaves removing the control element to the control
          expect(container.querySelector('.maplibregl-ctrl-top-left')?.childElementCount).toBe(0);
        }
      }
    } finally {
      map.remove();
      container.remove();
    }
  });
}

const TERRAIN_CASES = MAPLIBRE_VERSIONS.flatMap(({version, MapClass}) =>
  ['interleaved', 'overlaid'].map(mode => ({version, MapClass, mode}))
);

for (const {version, MapClass, mode} of TERRAIN_CASES) {
  webglTest(`MapLibreOverlay picks over terrain with MapLibre ${version} (${mode})`, async () => {
    const container = document.createElement('div');
    Object.assign(container.style, {width: '400px', height: '300px'});
    document.body.append(container);
    const demTileURL = await createDemTileURL(1000);

    const summit: [number, number, number] = [8.5, 47.3, 1000];
    const map = new MapClass({
      container,
      style: {
        version: 8,
        sources: {dem: {type: 'raster-dem', tiles: [demTileURL], tileSize: 256, maxzoom: 12}},
        layers: []
      },
      center: [summit[0], summit[1]],
      zoom: 13,
      pitch: 60,
      attributionControl: false
    }) as unknown as MapLibreMap;

    try {
      await new Promise<void>(resolve => map.once('load', () => resolve()));

      const interleaved = mode === 'interleaved';
      const overlay = new MapLibreOverlay({
        interleaved,
        device: interleaved ? undefined : device,
        layers: [
          new ScatterplotLayer<[number, number, number]>({
            id: 'summit',
            data: [summit],
            getPosition: d => d,
            getRadius: 8,
            radiusUnits: 'pixels',
            pickable: true
          })
        ]
      });
      map.addControl(overlay);
      await waitForRender(() => Boolean(overlay._deck?.isInitialized));

      // MapLibre raises the center elevation as the terrain loads, without a move event
      map.setTerrain({source: 'dem'});
      await new Promise<void>(resolve => map.once('idle', () => resolve()));

      const elevation = getMapLibreElevation(map);
      expect(elevation).toBeCloseTo(1000);
      expect(overlay._deck!.props.viewState.position).toEqual([0, 0, elevation]);
      // In overlaid mode the shared test device's canvas is not sized by the map container
      const [x, y] = interleaved ? [200, 150] : overlay._deck!.getViewports()[0].project(summit);
      expect(overlay.pickObject({x, y})?.layer?.id).toBe('summit');
    } finally {
      map.remove();
      container.remove();
      URL.revokeObjectURL(demTileURL);
    }
  });
}

for (const {version, MapClass, addProtocol, removeProtocol} of MAPLIBRE_VERSIONS) {
  webglTest(
    `MapLibreOverlay inserts interleaved layer groups once MapLibre ${version} sources load`,
    async () => {
      const container = document.createElement('div');
      Object.assign(container.style, {width: '400px', height: '300px'});
      document.body.append(container);

      // Hold GeoJSON data requests open, so the style is parsed but
      // `map.isStyleLoaded()` stays false until the test releases them.
      let releaseData: () => void = () => {};
      let dataReleased = Promise.resolve();
      const holdData = () => {
        dataReleased = new Promise<void>(resolve => {
          releaseData = resolve;
        });
      };
      addProtocol('delayed', async () => {
        await dataReleased;
        return {data: {type: 'FeatureCollection', features: []}};
      });

      holdData();
      const map = new MapClass({
        container,
        style: {
          version: 8,
          sources: {points: {type: 'geojson', data: 'delayed://points'}},
          layers: [
            {id: 'points', type: 'circle', source: 'points'},
            {id: 'labels', type: 'background'}
          ]
        },
        center: [-122.45, 37.78],
        zoom: 14,
        attributionControl: false
      }) as unknown as MapLibreMap;

      const image = new ImageData(new Uint8ClampedArray([255, 0, 0, 255]), 1, 1);
      const bounds: [number, number, number, number] = [-122.46, 37.77, -122.44, 37.79];
      const overlay = new MapLibreOverlay({
        interleaved: true,
        layers: [new BitmapLayer({id: 'under-labels', image, bounds, beforeId: 'labels'})]
      });
      const waitForIdle = () => new Promise<void>(resolve => map.once('idle', () => resolve()));

      try {
        map.addControl(overlay);
        await new Promise<void>(resolve => map.once('styledata', () => resolve()));
        expect(map.isStyleLoaded()).toBe(false);

        let idle = waitForIdle();
        releaseData();
        await idle;

        expect(map.getLayersOrder()).toEqual([
          'points',
          'deck-maplibre-layer-group-before:labels',
          'labels'
        ]);

        // Layer changes made while a source reloads are applied once it finishes.
        const getLayersOrder = vi.spyOn(map, 'getLayersOrder');
        holdData();
        void map.getSource<GeoJSONSource>('points')!.setData('delayed://points-2');
        expect(map.isStyleLoaded()).toBe(false);
        overlay.setProps({
          layers: [new BitmapLayer({id: 'under-points', image, bounds, beforeId: 'points'})]
        });
        expect(getLayersOrder).not.toHaveBeenCalled();

        idle = waitForIdle();
        releaseData();
        await idle;

        expect(map.getLayersOrder()).toEqual([
          'deck-maplibre-layer-group-before:points',
          'points',
          'labels'
        ]);

        // Once resolved, later source updates do not reconcile layer groups again.
        getLayersOrder.mockClear();
        idle = waitForIdle();
        void map
          .getSource<GeoJSONSource>('points')!
          .setData({type: 'FeatureCollection', features: []});
        await idle;
        expect(getLayersOrder).not.toHaveBeenCalled();
      } finally {
        map.removeControl(overlay);
        map.remove();
        container.remove();
        removeProtocol('delayed');
      }
    }
  );
}

webglTest('MapLibreOverlay#getViewports returns the map view of the interleaved Deck', async () => {
  const {MapClass} = MAPLIBRE_VERSIONS[MAPLIBRE_VERSIONS.length - 1];
  const container = document.createElement('div');
  Object.assign(container.style, {width: '200px', height: '150px'});
  document.body.append(container);
  const map = new MapClass({
    container,
    style: {version: 8, sources: {}, layers: []},
    center: [-122.45, 37.78],
    zoom: 14,
    attributionControl: false
  }) as unknown as MapLibreMap;
  const overlay = new MapLibreOverlay({interleaved: true, layers: []});

  try {
    await new Promise<void>(resolve => map.once('load', () => resolve()));
    expect(overlay.getViewports(), 'before addControl').toEqual([]);

    map.addControl(overlay);
    await waitForRender(() => Boolean(overlay._deck?.isInitialized));
    expect(overlay.getViewports()[0].id).toBe('maplibre');

    map.removeControl(overlay);
    expect(overlay.getViewports(), 'after removeControl').toEqual([]);
  } finally {
    map.remove();
    container.remove();
  }
});

webglTest('MapLibreOverlay subdivides layers on the MapLibre globe', async () => {
  const {MapClass} = MAPLIBRE_VERSIONS[MAPLIBRE_VERSIONS.length - 1];
  const container = document.createElement('div');
  Object.assign(container.style, {width: '200px', height: '150px'});
  document.body.append(container);
  const map = new MapClass({
    container,
    style: {version: 8, projection: {type: 'globe'}, sources: {}, layers: []},
    center: [-122.45, 37.78],
    zoom: 3,
    attributionControl: false
  }) as unknown as MapLibreMap;
  // Interleaved: an overlaid Deck keeps its own WebGL context after removal
  const overlay = new MapLibreOverlay({interleaved: true, layers: []});

  try {
    await waitForMapEvent(map, 'load');
    map.addControl(overlay);
    await waitForRender(() => Boolean(overlay._deck?.isInitialized));
    const [viewport] = overlay.getViewports();
    expect(viewport.id).toBe('maplibre');
    // Without subdivision, paths and polygons cut straight chords under MapLibre's globe surface
    expect(viewport.resolution, 'subdivides every 10 degrees').toBe(36);

    /** Distinguishes the app's viewport from the standard GlobeViewport. */
    class CustomGlobeViewport extends GlobeViewport {}
    /** Uses a different viewport even when the overlay supplies the view's resolution. */
    class CustomGlobeView extends GlobeView {
      override getViewportType() {
        return CustomGlobeViewport;
      }
    }
    const customView = new CustomGlobeView({id: 'maplibre', nearZMultiplier: 0.35});
    let drewGlobe = false;
    overlay.setProps({
      views: customView,
      layers: [new ScatterplotLayer({id: 'point', data: [{position: [-122.45, 37.78]}]})],
      layerFilter: ({viewport}) => {
        drewGlobe = viewport instanceof CustomGlobeViewport;
        return true;
      }
    });
    await waitForRender(
      () => drewGlobe,
      () => map.triggerRepaint()
    );
    const liveView = overlay._deck!.getView('maplibre') as GlobeView;
    map.fire('styledata', {dataType: 'style'});
    expect(overlay._deck!.getView('maplibre'), 'keeps the view after a draw').toBe(liveView);
    expect(liveView.props.nearZMultiplier, 'drawing keeps the supplied near plane').toBe(0.35);
    expect(overlay.getViewports()[0]).toBeInstanceOf(CustomGlobeViewport);
    expect(overlay.getViewports()[0].resolution).toBe(36);
    expect(customView.props.resolution, 'leaves the app view untouched').toBeUndefined();

    overlay.setProps({views: customView.clone({resolution: 0})});
    expect(overlay.getViewports()[0].resolution, 'honors explicit opt-out').toBe(0);
    map.removeControl(overlay);
  } finally {
    map.remove();
    container.remove();
  }
});

webglTest('MapLibreOverlay custom maplibre view follows the MapLibre projection', async () => {
  const {MapClass} = MAPLIBRE_VERSIONS[MAPLIBRE_VERSIONS.length - 1];
  const container = document.createElement('div');
  Object.assign(container.style, {width: '200px', height: '150px'});
  document.body.append(container);
  const map = new MapClass({
    container,
    style: {version: 8, projection: {type: 'globe'}, sources: {}, layers: []},
    center: [-122.45, 37.78],
    zoom: 3,
    attributionControl: false
  }) as unknown as MapLibreMap;
  const mapView = new MapView({id: 'maplibre', clear: true});
  // Interleaved: an overlaid Deck keeps its own WebGL context after removal
  const overlay = new MapLibreOverlay({interleaved: true, views: [mapView], layers: []});
  const getMapView = () => overlay._deck!.getView('maplibre') as GlobeView | MapView;

  try {
    await waitForMapEvent(map, 'load');
    map.addControl(overlay);
    await waitForRender(() => Boolean(overlay._deck?.isInitialized));
    expect(getMapView() instanceof GlobeView, 'globe').toBe(true);
    expect(getMapView().props.clear, 'keeps its props').toBe(true);
    expect(overlay.getViewports()[0].resolution, 'subdivides like the default view').toBe(36);

    await waitForRender(
      () => getMapView() instanceof MapView,
      () => map.setProjection({type: 'mercator'})
    );
    expect(getMapView(), "Mercator uses the app's view").toBe(mapView);

    const globeView = new GlobeView({
      id: 'maplibre',
      resolution: 72,
      parameters: {depthWriteEnabled: false}
    });
    overlay.setProps({views: [globeView]});
    expect(getMapView()).toBeInstanceOf(MapView);
    expect(getMapView().props.resolution).toBe(72);
    expect(getMapView().props.parameters, 'drops only globe culling').toEqual({
      depthWriteEnabled: false
    });

    await waitForRender(
      () => getMapView() instanceof GlobeView,
      () => map.setProjection({type: 'globe'})
    );
    expect(getMapView(), "globe uses the app's view").toBe(globeView);
    map.removeControl(overlay);
  } finally {
    map.remove();
    container.remove();
  }
});

// MapLibre has a globe from 5.0. Its globe blends into Web Mercator from zoom 11 to 12, where
// map.project() does not follow the rendered camera, so this compares below and above the blend
for (const {version, MapClass} of MAPLIBRE_VERSIONS.slice(1)) {
  webglTest(`MapLibreOverlay matches the globe with terrain of MapLibre ${version}`, async () => {
    const container = document.createElement('div');
    Object.assign(container.style, {width: '400px', height: '300px'});
    document.body.append(container);
    const demTileURL = await createDemTileURL(1000);

    const center: [number, number] = [8.5, 47.3];
    const map = new MapClass({
      container,
      style: {
        version: 8,
        projection: {type: 'globe'},
        sources: {dem: {type: 'raster-dem', tiles: [demTileURL], tileSize: 256, maxzoom: 12}},
        layers: []
      },
      center,
      zoom: 10,
      pitch: 60,
      attributionControl: false
    }) as unknown as MapLibreMap;

    try {
      await waitForMapEvent(map, 'load');

      // Interleaved: an overlaid Deck keeps its own WebGL context after removal, and the tests share a
      // page with a limit on live contexts
      const overlay = new MapLibreOverlay({interleaved: true, layers: []});
      map.addControl(overlay);
      await waitForRender(() => Boolean(overlay._deck?.isInitialized));
      map.setTerrain({source: 'dem'});
      await waitForMapEvent(map, 'idle');

      for (const zoom of [10, 11, 12]) {
        map.jumpTo({zoom});
        // map.project() follows the new zoom only after MapLibre has rendered it
        await waitForMapEvent(map, 'idle');
        const viewport = overlay._deck!.getViewports()[0];
        for (const [dx, dy] of [
          [0, 0],
          [0.01, 0.005],
          [-0.01, -0.005]
        ]) {
          const lngLat: [number, number] = [center[0] + dx, center[1] + dy];
          const expected = map.project(lngLat);
          const [x, y] = viewport.project([lngLat[0], lngLat[1], 1000]);
          expect(
            Math.hypot(x - expected.x, y - expected.y),
            `[${lngLat}] at zoom ${zoom}`
          ).toBeLessThan(1);
        }
      }
    } finally {
      map.remove();
      container.remove();
      URL.revokeObjectURL(demTileURL);
    }
  });
}

// Maximum distance in pixels between the squares drawn by MapLibre and by deck.gl. In SwiftShader
// and on a GPU, they are within 0.6 px
const BLEND_ALIGNMENT_TOLERANCE = 1;

// Within the blend, this compares rendered pixels: squares that MapLibre drapes over the terrain and
// that deck.gl draws at the terrain's height, located by the centroids of their colors. SwiftShader,
// which runs these tests, computes sin and cos accurately only for small angles and moves globe
// shader output by several pixels elsewhere, so the squares are near longitude and latitude 0, off
// the tile corner there
for (const {version, MapClass} of MAPLIBRE_VERSIONS.slice(1)) {
  webglTest(
    `MapLibreOverlay draws on the globe with terrain of MapLibre ${version} in the blend`,
    async () => {
      const container = document.createElement('div');
      Object.assign(container.style, {width: '400px', height: '300px'});
      document.body.append(container);
      const demTileURL = await createDemTileURL(1000);

      const center: [number, number] = [0.02, 0.01];
      const markers = [
        {offset: [0, 0], color: [255, 0, 0]},
        {offset: [0.01, 0.005], color: [0, 255, 0]},
        {offset: [-0.01, -0.005], color: [0, 0, 255]}
      ].map(({offset, color}) => ({
        polygon: getSquarePolygon([center[0] + offset[0], center[1] + offset[1]], 400),
        color
      }));
      const map = new MapClass({
        container,
        style: {
          version: 8,
          projection: {type: 'globe'},
          sources: {
            dem: {type: 'raster-dem', tiles: [demTileURL], tileSize: 256, maxzoom: 12},
            markers: {
              type: 'geojson',
              data: {
                type: 'FeatureCollection',
                features: markers.map(({polygon, color}) => ({
                  type: 'Feature',
                  properties: {color: `rgb(${color})`},
                  geometry: {type: 'Polygon', coordinates: [polygon]}
                }))
              }
            }
          },
          layers: [
            {
              id: 'markers',
              type: 'fill',
              source: 'markers',
              paint: {'fill-color': ['get', 'color'], 'fill-antialias': false}
            }
          ]
        },
        center,
        zoom: 11,
        pitch: 60,
        attributionControl: false
      }) as unknown as MapLibreMap;

      const getMarkerLayer = (visible: boolean) =>
        new SolidPolygonLayer<(typeof markers)[number]>({
          id: 'markers',
          data: markers,
          getPolygon: d =>
            d.polygon.map(([longitude, latitude]): [number, number, number] => [
              longitude,
              latitude,
              1000
            ]),
          getFillColor: d => d.color as [number, number, number],
          // Drawn over the terrain at the same height
          parameters: {depthCompare: 'always', depthWriteEnabled: false},
          visible
        });

      try {
        await waitForMapEvent(map, 'load');
        const overlay = new MapLibreOverlay({interleaved: true, layers: [getMarkerLayer(false)]});
        map.addControl(overlay);
        await waitForRender(() => Boolean(overlay._deck?.isInitialized));
        map.setTerrain({source: 'dem'});
        await waitForMapEvent(map, 'idle');

        for (const zoom of [11.25, 11.5, 11.75]) {
          map.setLayoutProperty('markers', 'visibility', 'visible');
          overlay.setProps({layers: [getMarkerLayer(false)]});
          map.jumpTo({zoom});
          await waitForMapEvent(map, 'idle');
          const expected = await readColorCentroids(map);

          map.setLayoutProperty('markers', 'visibility', 'none');
          overlay.setProps({layers: [getMarkerLayer(true)]});
          await waitForMapEvent(map, 'idle');
          const actual = await readColorCentroids(map);

          for (let i = 0; i < markers.length; i++) {
            const a = actual[i];
            const b = expected[i];
            const alignmentError = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : NaN;
            expect(alignmentError, `marker ${i} at zoom ${zoom}`).toBeLessThan(
              BLEND_ALIGNMENT_TOLERANCE
            );
          }
        }
      } finally {
        map.remove();
        container.remove();
        URL.revokeObjectURL(demTileURL);
      }
    }
  );
}

for (const interleaved of [false, true]) {
  webglTest(
    `MapLibreOverlay redraws brushing layers when the map pointer moves, interleaved: ${interleaved}`,
    async () => {
      const container = document.createElement('div');
      Object.assign(container.style, {width: '400px', height: '300px'});
      document.body.append(container);
      const map = new MapLibreV6Map({
        container,
        style: {version: 8, sources: {}, layers: []},
        center: [-122.45, 37.78],
        zoom: 14,
        attributionControl: false
      });
      try {
        await new Promise<void>(resolve => map.once('load', () => resolve()));
        const overlay = new MapLibreOverlay({
          interleaved,
          layers: [
            new ScatterplotLayer({
              id: 'brushing',
              data: [{position: [-122.45, 37.78]}],
              extensions: [new BrushingExtension()]
            })
          ]
        });
        map.addControl(overlay);
        map.triggerRepaint();
        const deck = overlay._deck!;
        // @ts-expect-error layerManager is protected
        await waitForRender(() => deck.isInitialized && deck.layerManager.getLayers().length === 1);

        // Overlaid: the map has the pointer and the overlay forwards its events.
        // Interleaved: deck.gl listens on the map's canvas.
        const movePointer = (type: 'move' | 'leave') => {
          if (interleaved) {
            const {left, top} = map.getCanvas().getBoundingClientRect();
            map.getCanvas().dispatchEvent(
              new MouseEvent(`mouse${type}`, {
                clientX: left + 200,
                clientY: top + 150,
                bubbles: true
              })
            );
          } else {
            const mapEventType = type === 'move' ? 'mousemove' : 'mouseout';
            map.fire(mapEventType, {
              point: {x: 200, y: 150},
              originalEvent: new MouseEvent(mapEventType)
            });
          }
        };

        for (const type of ['move', 'leave'] as const) {
          deck.needsRedraw({clearRedrawFlags: true});
          movePointer(type);
          expect(deck.needsRedraw(), type).toBeTruthy();
        }

        if (interleaved) {
          // The interleaved Deck draws in the map's frame, so the redraw has to reach the map
          const triggerRepaint = vi.spyOn(map, 'triggerRepaint');
          movePointer('move');
          await expect.poll(() => triggerRepaint.mock.calls.length).toBeGreaterThan(0);
        }

        map.removeControl(overlay);
      } finally {
        map.remove();
        container.remove();
      }
    }
  );
}

test('MapLibreOverlay keeps markers and popups above overlaid rendering', async () => {
  const container = document.createElement('div');
  Object.assign(container.style, {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '400px',
    height: '300px'
  });
  document.body.append(container);
  const map = new MapLibreV5Map({container, style: {version: 8, sources: {}, layers: []}});
  try {
    await new Promise<void>(resolve => map.once('load', () => resolve()));
    // One marker before the overlay and one after: the order they are added in must not matter
    const markerBefore = new MapLibreV5Marker().setLngLat([0, 0]).addTo(map);
    // No shared `device`, so each overlay creates its own canvas inside its container
    const overlay = new MapLibreOverlay({interleaved: false, layers: []});
    map.addControl(overlay);
    await waitForRender(() => Boolean(overlay._deck?.isInitialized));
    const markerAfter = new MapLibreV5Marker().setLngLat([1, 1]).addTo(map);
    const popup = new MapLibreV5Popup().setLngLat([0, 0]).setText('Popup').addTo(map);

    const canvasContainer = overlay._deck!.props.parent as HTMLElement;
    expect(canvasContainer.contains(overlay.getCanvas())).toBe(true);
    // With no z-index on either, the element later in the document paints on top
    expect(getComputedStyle(canvasContainer).zIndex).toBe('auto');
    for (const element of [
      markerBefore.getElement(),
      markerAfter.getElement(),
      popup.getElement()
    ]) {
      expect(getComputedStyle(element).zIndex).toBe('auto');
      expect(
        canvasContainer.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }
    expect(
      map.getCanvas().compareDocumentPosition(canvasContainer) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    // A second overlay draws above the first, and still below the markers
    const second = new MapLibreOverlay({interleaved: false, layers: []});
    map.addControl(second);
    await waitForRender(() => Boolean(second._deck?.isInitialized));
    const secondContainer = second._deck!.props.parent as HTMLElement;
    expect(secondContainer.contains(second.getCanvas())).toBe(true);
    expect(canvasContainer.nextElementSibling).toBe(secondContainer);
    expect(
      secondContainer.compareDocumentPosition(markerBefore.getElement()) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    map.removeControl(second);
    map.removeControl(overlay);
  } finally {
    map.remove();
    container.remove();
  }
});

test('MapLibreOverlay keeps controls above overlaid rendering in every control slot', async () => {
  const container = document.createElement('div');
  Object.assign(container.style, {
    position: 'fixed',
    top: 0,
    left: 0,
    zIndex: 1000,
    width: '400px',
    height: '300px'
  });
  document.body.append(container);
  const map = new MapLibreV5Map({
    container,
    style: {version: 8, sources: {}, layers: []},
    attributionControl: {compact: false, customAttribution: 'Overlay attribution test'}
  });
  try {
    await new Promise<void>(resolve => map.once('load', () => resolve()));
    for (const position of ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const) {
      const overlay = new MapLibreOverlay({device, interleaved: false, layers: []});
      map.addControl(overlay, position);
      await waitForRender(() => Boolean(overlay._deck?.isInitialized));
      const canvasContainer = overlay._deck!.props.parent as HTMLElement;
      expect(map.getCanvas().nextElementSibling).toBe(canvasContainer);
      expect(getComputedStyle(canvasContainer).zIndex).toBe('auto');
      const attribution = container.querySelector('.maplibregl-ctrl-attrib')!;
      const rect = attribution.getBoundingClientRect();
      expect(attribution.contains(document.elementFromPoint(rect.x + 5, rect.y + 5))).toBe(true);
      map.removeControl(overlay);
      expect(canvasContainer.isConnected).toBe(false);
      expect(
        container.querySelector(`.maplibregl-ctrl-${position}`)?.contains(canvasContainer)
      ).toBe(false);
    }
  } finally {
    map.remove();
    container.remove();
  }
});
