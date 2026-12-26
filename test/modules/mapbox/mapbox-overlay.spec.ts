// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterAll, test, expect, vi} from 'vitest';

import {Deck} from '@deck.gl/core';
import {BrushingExtension} from '@deck.gl/extensions';
import {ScatterplotLayer} from '@deck.gl/layers';
import {MapboxOverlay} from '@deck.gl/mapbox';
import mapboxgl from 'mapbox-gl';
import maplibregl from 'maplibre-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  getDeckInstance,
  getProjection,
  getViewState,
  moveMapToViewState
} from '@deck.gl/mapbox/deck-utils';
import MapboxLayerGroup from '@deck.gl/mapbox/mapbox-layer-group';
import {FlyToInterpolator, GlobeView, MapView, Widget} from '@deck.gl/core';
import type {WidgetPlacement} from '@deck.gl/core';
import {device} from '@deck.gl/test-utils/vitest';
import {nullAdapter} from '@luma.gl/core/test-utils';
import {WebGLDevice} from '@luma.gl/core/webgl';

import widgetStyles from '../../../modules/widgets/src/stylesheet.css?inline';

import MockMapboxMap from './mapbox-gl-mock/map';
import {DEFAULT_PARAMETERS, approxDeepEqual} from './fixtures';

// Create an isolated device for overlaid mode tests to prevent GL context corruption
const overlaidTestDevice = new WebGLDevice({createCanvasContext: {width: 1, height: 1}});

const webglTest = device.type === 'webgl' ? test : test.skip;

// Decks created on the shared test device without a size style its canvas to fill the page. Restore
// it, so files that run later in the same page start from the size it had.
const sharedCanvas = device.getDefaultCanvasContext().canvas as HTMLCanvasElement;
const sharedCanvasStyle = sharedCanvas.style.cssText;
afterAll(() => {
  sharedCanvas.style.cssText = sharedCanvasStyle;
});

// Simple test widget for testing MapboxOverlay widget support
class TestWidget extends Widget<{placement?: WidgetPlacement; viewId?: string | null}> {
  static defaultProps = {
    ...Widget.defaultProps,
    id: 'test-widget',
    placement: 'top-left' as WidgetPlacement
  };

  placement: WidgetPlacement = 'top-left';
  className = 'deck-test-widget';

  constructor(props: {id?: string; placement?: WidgetPlacement; viewId?: string | null} = {}) {
    super(props);
    this.viewId = props.viewId ?? null;
    this.placement = props.placement ?? 'top-left';
  }

  onRenderHTML(rootElement: HTMLElement): void {
    rootElement.textContent = this.id;
  }
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, milliseconds);
  });
}

function waitForRender(map: MockMapboxMap, callback: () => void | Promise<void>): Promise<void> {
  return new Promise((resolve, reject) => {
    map.once('render', () => {
      Promise.resolve().then(callback).then(resolve, reject);
    });
  });
}

class TestScatterplotLayer extends ScatterplotLayer {
  draw(params) {
    super.draw(params);
    this.props.onAfterRedraw({
      viewport: this.context.viewport,
      layer: this
    });
  }
}
TestScatterplotLayer.layerName = 'TestScatterplotLayer';

test('MapboxOverlay#overlaid passes pixelSizeSource css-dpr', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({
    device,
    layers: [new ScatterplotLayer()]
  });

  map.addControl(overlay);

  const deck = overlay._deck;
  expect(deck, 'Deck instance is created').toBeTruthy();
  expect(deck.props.deviceProps?.type).toBe('webgl');
  expect(
    deck.props.deviceProps?.createCanvasContext?.pixelSizeSource,
    'pixelSizeSource is css-dpr in overlaid mode'
  ).toBe('css-dpr');

  map.removeControl(overlay);
});

test('MapboxOverlay#overlaid first frame is drawn at the map size', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const mapContainer = map.getContainer();
  Object.assign(mapContainer.style, {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '400px',
    height: '300px'
  });
  // Mapbox GL JS sizes its canvas in CSS pixels.
  Object.assign(map.getCanvas().style, {width: '400px', height: '300px'});
  document.body.appendChild(mapContainer);

  const frameSizes: [number, number][] = [];
  const overlay = new MapboxOverlay({
    // Does not need a GL context
    deviceProps: {type: 'null', adapters: [nullAdapter]},
    useDevicePixels: false,
    layers: [],
    // The map redraws the overlay from its own render event, as soon as Deck is ready
    onLoad: () => map.fire({type: 'render'}),
    onAfterRender: () => {
      const canvasContext = overlay._deck.device.getDefaultCanvasContext();
      frameSizes.push(canvasContext.getDrawingBufferSize());
    }
  });

  map.addControl(overlay);

  try {
    await vi.waitFor(() => expect(frameSizes.length).toBeGreaterThan(0));

    expect(frameSizes[0], 'Not drawn at the default 300x150 canvas size').toEqual([400, 300]);
  } finally {
    overlay.onRemove();
    mapContainer.remove();
  }
});

test('MapboxOverlay#overlaid follows a map container shown after it was added', async () => {
  // Mapbox GL JS takes a hidden container to be 400x300, so a map shown at that size fires no
  // `resize` event. The overlay must follow the container itself.
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const mapContainer = map.getContainer();
  Object.assign(mapContainer.style, {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '400px',
    height: '300px',
    display: 'none'
  });
  // Mapbox GL JS sizes its canvas in CSS pixels.
  Object.assign(map.getCanvas().style, {width: '400px', height: '300px'});
  document.body.appendChild(mapContainer);

  const frameSizes: [number, number][] = [];
  const overlay = new MapboxOverlay({
    deviceProps: {type: 'null', adapters: [nullAdapter]},
    useDevicePixels: false,
    layers: [],
    onLoad: () => map.fire({type: 'render'}),
    onAfterRender: () => {
      const canvasContext = overlay._deck.device.getDefaultCanvasContext();
      frameSizes.push(canvasContext.getDrawingBufferSize());
    }
  });

  map.addControl(overlay);

  try {
    mapContainer.style.display = 'block';
    await vi.waitFor(() => {
      map.fire({type: 'render'});
      expect(frameSizes[frameSizes.length - 1]).toEqual([400, 300]);
    });
  } finally {
    overlay.onRemove();
    mapContainer.remove();
  }
});

test('MapboxOverlay#overlaid keeps the map size until the map resizes', async () => {
  // An app that resizes the map container calls `map.resize()` itself. Until then the map still
  // draws at its old size, and Deck must too.
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const mapContainer = map.getContainer();
  Object.assign(mapContainer.style, {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '400px',
    height: '300px'
  });
  // Mapbox GL JS sizes its canvas in CSS pixels.
  Object.assign(map.getCanvas().style, {width: '400px', height: '300px'});
  document.body.appendChild(mapContainer);

  const frameSizes: [number, number][] = [];
  const overlay = new MapboxOverlay({
    deviceProps: {type: 'null', adapters: [nullAdapter]},
    useDevicePixels: false,
    layers: [],
    onLoad: () => map.fire({type: 'render'}),
    onAfterRender: () => {
      const canvasContext = overlay._deck.device.getDefaultCanvasContext();
      frameSizes.push(canvasContext.getDrawingBufferSize());
    }
  });

  map.addControl(overlay);

  try {
    await vi.waitFor(() => {
      map.fire({type: 'render'});
      expect(frameSizes[frameSizes.length - 1]).toEqual([400, 300]);
    });

    mapContainer.style.width = '600px';
    for (let i = 0; i < 5; i++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      map.fire({type: 'render'});
    }
    expect(frameSizes[frameSizes.length - 1], 'Deck kept the map size').toEqual([400, 300]);

    // What `map.resize()` does: size the canvas, then fire `resize`.
    map.getCanvas().style.width = '600px';
    map.fire({type: 'resize'});
    await vi.waitFor(() => {
      map.fire({type: 'render'});
      expect(frameSizes[frameSizes.length - 1]).toEqual([600, 300]);
    });
  } finally {
    overlay.onRemove();
    mapContainer.remove();
  }
});

test('MapboxOverlay#overlaid first frame after a late insert is drawn at the map size', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const mapContainer = map.getContainer();
  Object.assign(mapContainer.style, {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '400px',
    height: '300px'
  });
  // Mapbox GL JS sizes its canvas in CSS pixels.
  Object.assign(map.getCanvas().style, {width: '400px', height: '300px'});

  const frameSizes: [number, number][] = [];
  const overlay = new MapboxOverlay({
    // Does not need a GL context
    deviceProps: {type: 'null', adapters: [nullAdapter]},
    useDevicePixels: false,
    layers: [],
    onAfterRender: () => {
      const canvasContext = overlay._deck.device.getDefaultCanvasContext();
      frameSizes.push(canvasContext.getDrawingBufferSize());
    }
  });

  map.addControl(overlay);
  try {
    // The overlay is mounted to the map, but the map itself has no layout yet.
    await vi.waitFor(() => expect(overlay._deck?.isInitialized).toBe(true));
    map.fire({type: 'render'});
    expect(frameSizes).toEqual([]);

    document.body.appendChild(mapContainer);
    map.fire({type: 'resize'});
    map.fire({type: 'render'});
    await vi.waitFor(() => expect(frameSizes.length).toBeGreaterThan(0));

    expect(frameSizes[0], 'Not drawn at the default 300x150 canvas size').toEqual([400, 300]);
  } finally {
    overlay.onRemove();
    mapContainer.remove();
  }
});

test('MapboxOverlay#overlaid removes its container', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({device});

  map.addControl(overlay);
  const canvasContainer = overlay._deck!.props.parent as HTMLElement;
  expect(map.getCanvas().nextElementSibling, 'canvas is added after the map canvas').toBe(
    canvasContainer
  );

  map.removeControl(overlay);
  expect([...map.getContainer().children], 'only the map canvas is left').toEqual([
    map.getCanvas()
  ]);
});

test('MapboxOverlay keeps markers and popups above overlaid rendering', async () => {
  const container = document.createElement('div');
  Object.assign(container.style, {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '400px',
    height: '300px'
  });
  document.body.append(container);
  // An inline style with no Mapbox-hosted sources, so the map loads without an access token
  const map = new mapboxgl.Map({
    attributionControl: false,
    container,
    style: {version: 8, sources: {}, layers: [{id: 'land', type: 'background'}]},
    testMode: true
  });
  try {
    await new Promise<void>(resolve => map.once('load', () => resolve()));
    // One marker before the overlay and one after: the order they are added in must not matter
    const markerBefore = new mapboxgl.Marker().setLngLat([0, 0]).addTo(map);
    // No shared `device`, so each overlay creates its own canvas inside its container
    const overlay = new MapboxOverlay({interleaved: false, layers: []});
    map.addControl(overlay);
    await vi.waitFor(() => expect(overlay._deck!.isInitialized).toBe(true));
    const markerAfter = new mapboxgl.Marker().setLngLat([1, 1]).addTo(map);
    const popup = new mapboxgl.Popup().setLngLat([0, 0]).setText('Popup').addTo(map);

    const canvasContainer = overlay._deck!.props.parent as HTMLElement;
    expect(map.getCanvas().nextElementSibling).toBe(canvasContainer);
    expect(canvasContainer.contains(overlay.getCanvas())).toBe(true);
    // With no z-index on either, the element later in the document paints on top
    expect(getComputedStyle(canvasContainer).zIndex).toBe('auto');
    for (const element of [
      markerBefore.getElement(),
      markerAfter.getElement(),
      popup.getElement()!
    ]) {
      expect(getComputedStyle(element).zIndex).toBe('auto');
      expect(
        canvasContainer.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }

    // A second overlay draws above the first, and still below the markers
    const second = new MapboxOverlay({interleaved: false, layers: []});
    map.addControl(second);
    await vi.waitFor(() => expect(second._deck!.isInitialized).toBe(true));
    const secondContainer = second._deck!.props.parent as HTMLElement;
    expect(secondContainer.contains(second.getCanvas())).toBe(true);
    expect(canvasContainer.nextElementSibling).toBe(secondContainer);
    expect(
      secondContainer.compareDocumentPosition(markerBefore.getElement()) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    map.removeControl(second);
    map.removeControl(overlay);
    expect(canvasContainer.isConnected).toBe(false);
  } finally {
    map.remove();
    container.remove();
  }
});

test('MapboxOverlay#getViewports forwards to the overlaid Deck while the overlay is on a map', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({device, layers: []});
  expect(overlay.getViewports(), 'before addControl').toEqual([]);

  map.addControl(overlay);
  const deck = overlay._deck!;
  await expect.poll(() => deck.isInitialized).toBe(true);
  expect(overlay.getViewports(), "the Deck's viewports").toEqual(deck.getViewports());

  map.removeControl(overlay);
  expect(overlay.getViewports(), 'after removeControl').toEqual([]);
  overlay.finalize();
});

test('MapboxOverlay moves the map when deck.gl changes the map view state', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const camera = {jumpTo: vi.fn(), easeTo: vi.fn(), flyTo: vi.fn()};
  Object.assign(map, camera);
  const onViewStateChange = vi.fn(() => undefined);
  const overlay = new MapboxOverlay({device, onViewStateChange});
  map.addControl(overlay);
  const changeViewState = (viewId: string, viewState: Record<string, unknown>) =>
    overlay._deck!.props.onViewStateChange({viewId, viewState, interactionState: {}} as any);
  const viewState = {longitude: -122, latitude: 37, zoom: 15, bearing: 10, pitch: 20};
  const target = {center: [-122, 37], zoom: 15, bearing: 10, pitch: 20};

  changeViewState('mapbox', viewState);
  expect(onViewStateChange).toHaveBeenCalledTimes(1);
  expect(camera.jumpTo).toHaveBeenCalledWith(target);

  changeViewState('mapbox', {
    ...viewState,
    transitionDuration: 200,
    transitionInterpolator: new FlyToInterpolator()
  });
  expect(camera.flyTo).toHaveBeenCalledWith({...target, duration: 200});

  changeViewState('mapbox', {...viewState, transitionDuration: 300});
  expect(camera.easeTo).toHaveBeenCalledWith({...target, duration: 300});

  // Views beside the map's own view don't move the map
  changeViewState('minimap', viewState);
  expect(camera.jumpTo).toHaveBeenCalledTimes(1);

  map.removeControl(overlay);
});

test('MapboxOverlay#overlaid', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({
    device,
    layers: [new ScatterplotLayer()]
  });

  map.addControl(overlay);

  const deck = overlay._deck;
  expect(deck, 'Deck instance is created').toBeTruthy();

  expect(
    approxDeepEqual(deck.props.viewState, {
      longitude: -122.45,
      latitude: 37.78,
      zoom: 14,
      bearing: 0,
      pitch: 0,
      padding: {left: 0, right: 0, top: 0, bottom: 0},
      repeat: true
    }),
    'View state is set correctly'
  ).toBeTruthy();
  expect('viewState' in overlay._props, 'Overlay viewState is not set').toBeFalsy();

  expect(deck.props.useDevicePixels === true, 'useDevicePixels is set correctly').toBeTruthy();
  expect('useDevicePixels' in overlay._props, 'Overlay useDevicePixels is not set').toBeFalsy();

  expect(approxDeepEqual(deck.props.parameters, {}), 'Parameters are empty').toBeTruthy();
  expect('parameters' in overlay._props, 'Overlay parameters arent set').toBeFalsy();

  overlay.setProps({
    layers: [new ScatterplotLayer()]
  });

  const renderPromise = waitForRender(map, () => {
    expect(
      approxDeepEqual(deck.props.viewState, {
        longitude: 0.45,
        latitude: 51.47,
        zoom: 4,
        bearing: 0,
        pitch: 0,
        padding: {left: 0, right: 0, top: 0, bottom: 0},
        repeat: true
      }),
      'View state is updated'
    ).toBeTruthy();

    map.removeControl(overlay);

    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.setCenter({lng: 0.45, lat: 51.47});
  map.setZoom(4);
  map.triggerRepaint();
  await renderPromise;
});

test('MapboxOverlay#overlaid redraws brushing layers when the map pointer moves', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [
      new ScatterplotLayer({
        id: 'brushing',
        data: [{position: [-122.45, 37.78]}],
        extensions: [new BrushingExtension()]
      })
    ]
  });
  map.addControl(overlay);
  const deck = overlay._deck;
  // @ts-expect-error layerManager is protected
  await expect.poll(() => deck.isInitialized && deck.layerManager.getLayers().length).toBe(1);

  for (const type of ['mousemove', 'mouseout']) {
    deck.needsRedraw({clearRedrawFlags: true});
    map.fire({type, point: {x: 1, y: 1}, originalEvent: {clientX: 1, clientY: 1}});
    expect(deck.needsRedraw(), type).toBeTruthy();
  }

  map.removeControl(overlay);
});

test('MapboxOverlay#overlaidNoIntitalLayers', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice
  });

  map.addControl(overlay);

  const deck = overlay._deck;
  expect(deck, 'Deck instance is created').toBeTruthy();

  expect(
    approxDeepEqual(deck.props.viewState, {
      longitude: -122.45,
      latitude: 37.78,
      zoom: 14,
      bearing: 0,
      pitch: 0,
      padding: {left: 0, right: 0, top: 0, bottom: 0},
      repeat: true
    }),
    'View state is set correctly'
  ).toBeTruthy();

  expect(deck.props.useDevicePixels === true, 'useDevicePixels is set correctly').toBeTruthy();
  expect('useDevicePixels' in overlay._props, 'Overlay useDevicePixels is not set').toBeFalsy();

  expect(deck.props.layers.length, 'Layers are empty').toBe(0);
  expect('layers' in overlay._props, 'Overlay layers arent set').toBeFalsy();

  expect(approxDeepEqual(deck.props.parameters, {}), 'Parameters are empty').toBeTruthy();
  expect('parameters' in overlay._props, 'Overlay parameters arent set').toBeFalsy();

  overlay.setProps({
    layers: [new ScatterplotLayer()]
  });

  const renderPromise = waitForRender(map, () => {
    expect(
      approxDeepEqual(deck.props.viewState, {
        longitude: 0.45,
        latitude: 51.47,
        zoom: 4,
        bearing: 0,
        pitch: 0,
        padding: {left: 0, right: 0, top: 0, bottom: 0},
        repeat: true
      }),
      'View state is updated'
    ).toBeTruthy();

    expect(approxDeepEqual(deck.props.parameters, {}), 'Parameters are empty').toBeTruthy();
    expect('parameters' in overlay._props, 'Overlay parameters arent set').toBeFalsy();

    map.removeControl(overlay);

    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.setCenter({lng: 0.45, lat: 51.47});
  map.setZoom(4);
  map.triggerRepaint();
  await renderPromise;
});

test('MapboxOverlay#overlaidAutoInjectMapboxView', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const overlay = new MapboxOverlay({
    layers: [new ScatterplotLayer({id: 'test'})]
  });

  map.addControl(overlay);

  const deck = overlay._deck;
  expect(deck, 'Deck instance is created').toBeTruthy();

  const views = Array.isArray(deck.props.views) ? deck.props.views : [deck.props.views];
  expect(views.length, 'Single view is present').toBe(1);
  expect(views[0].id, 'Default mapbox view is auto-injected').toBe('mapbox');
  expect(views[0] instanceof MapView, 'View is a MapView').toBeTruthy();

  map.removeControl(overlay);
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

test('MapboxOverlay#overlaidAutoInjectMapboxViewSetProps', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const overlay = new MapboxOverlay({
    layers: [new ScatterplotLayer({id: 'test'})]
  });

  map.addControl(overlay);

  const deck = overlay._deck;
  expect(deck, 'Deck instance is created').toBeTruthy();

  // setProps with custom views should still auto-inject mapbox view
  const customView = new MapView({
    id: 'minimap',
    x: '75%',
    y: '75%',
    width: '25%',
    height: '25%'
  });
  overlay.setProps({views: [customView]});

  const views = Array.isArray(deck.props.views) ? deck.props.views : [deck.props.views];
  expect(views.length, 'After setProps has two views').toBe(2);
  expect(views[0].id, 'Mapbox view is still auto-injected after setProps').toBe('mapbox');
  expect(views[1].id, 'Custom view is added').toBe('minimap');

  map.removeControl(overlay);
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

test('MapboxOverlay#overlaidAutoInjectMapboxViewWithCustomViews', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const customView = new MapView({id: 'minimap', x: '75%', y: '75%', width: '25%', height: '25%'});

  const overlay = new MapboxOverlay({
    views: [customView],
    layers: [new ScatterplotLayer({id: 'test'})]
  });

  map.addControl(overlay);

  const deck = overlay._deck;
  expect(deck, 'Deck instance is created').toBeTruthy();

  const views = Array.isArray(deck.props.views) ? deck.props.views : [deck.props.views];
  expect(views.length, 'Two views are present').toBe(2);
  expect(views[0].id, 'Mapbox view is auto-injected at the start').toBe('mapbox');
  expect(views[0] instanceof MapView, 'First view is MapView').toBeTruthy();
  expect(views[1].id, 'Custom view is preserved').toBe('minimap');
  expect(views[1], 'Custom view is the same instance').toBe(customView);

  map.removeControl(overlay);
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

test('MapboxOverlay#overlaidNoDuplicateWhenMapboxViewProvided', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const explicitMapboxView = new MapView({id: 'mapbox'});
  const customView = new MapView({id: 'minimap', x: '75%', y: '75%', width: '25%', height: '25%'});

  const overlay = new MapboxOverlay({
    views: [explicitMapboxView, customView],
    layers: [new ScatterplotLayer({id: 'test'})]
  });

  map.addControl(overlay);

  const deck = overlay._deck;
  expect(deck, 'Deck instance is created').toBeTruthy();

  const views = Array.isArray(deck.props.views) ? deck.props.views : [deck.props.views];
  expect(views.length, 'Two views only (no duplicate)').toBe(2);
  expect(views[0], 'First view is the explicitly provided mapbox view').toBe(explicitMapboxView);
  expect(views[1], 'Second view is the custom view').toBe(customView);

  map.removeControl(overlay);
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

webglTest('MapboxOverlay#interleaved', async () => {
  let drawLog = [];
  const onRedrawLayer = ({viewport, layer}) => {
    drawLog.push(layer.id);
  };

  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [
      new TestScatterplotLayer({id: 'poi', onAfterRedraw: onRedrawLayer}),
      new TestScatterplotLayer({id: 'poi2', onAfterRedraw: onRedrawLayer})
    ],
    layerFilter: ({layer}) => layer.id === 'poi',
    parameters: {
      depthWriteEnabled: false,
      cullMode: 'back'
    },
    useDevicePixels: 1
  });

  const renderPromise = waitForRender(map, async () => {
    const VIEW_STATE = {
      longitude: -122.45,
      latitude: 37.78,
      zoom: 14,
      bearing: 0,
      pitch: 0,
      padding: {left: 0, right: 0, top: 0, bottom: 0},
      repeat: true
    };
    expect(
      approxDeepEqual(overlay._deck.props.viewState, VIEW_STATE),
      'View state is set correcly'
    ).toBeTruthy();
    expect('viewState' in overlay._props, 'Overlay viewState arent set').toBeFalsy();

    expect(
      approxDeepEqual(overlay._deck.props.parameters, {
        ...DEFAULT_PARAMETERS,
        depthWriteEnabled: false,
        cullMode: 'back'
      }),
      'Parameters are set correctly'
    ).toBeTruthy();
    expect(
      approxDeepEqual(overlay._props.parameters, {
        depthWriteEnabled: false,
        cullMode: 'back'
      }),
      'Overlay parameters are intact'
    ).toBeTruthy();

    expect(overlay._props.useDevicePixels, 'useDevicePixels is not forwarded').toBe(undefined);

    // Assert the first completed draw before a later animation frame can redraw the same layer.
    await vi.waitUntil(() => drawLog.length > 0);
    expect(map.getLayer('deck-layer-group-last'), 'Layer group is added').toBeTruthy();
    expect(drawLog, 'layers correctly filtered').toEqual(['poi']);
    drawLog = [];

    overlay.setProps({
      layers: [new TestScatterplotLayer({id: 'cities', onAfterRedraw: onRedrawLayer})],
      layerFilter: undefined
    });

    await vi.waitUntil(() => drawLog.length > 0);
    expect(map.getLayer('deck-layer-group-last'), 'Layer group exists').toBeTruthy();
    expect(drawLog, 'layers correctly filtered').toEqual(['cities']);

    map.removeControl(overlay);
    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  await renderPromise;
});

/** Records the viewports and rendered layers of each widget redraw */
class RedrawLogWidget extends Widget {
  className = 'deck-redraw-log-widget';
  placement = 'top-left' as const;
  redraws: {viewportIds: string[]; layerIds: string[]}[] = [];

  onRenderHTML(): void {}

  onRedraw({viewports, renderedLayers}: Parameters<Widget['onRedraw']>[0]): void {
    this.redraws.push({
      viewportIds: viewports.map(viewport => viewport.id),
      layerIds: viewports
        .flatMap(viewport => [...(renderedLayers?.get(viewport) ?? [])].map(layer => layer.id))
        .sort()
    });
  }
}

webglTest('MapboxOverlay#interleaved redraws widgets once per frame', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14,
    style: {layers: [{id: 'water'}]}
  });
  const widget = new RedrawLogWidget({id: 'redraw-log'});
  const data = [[-122.45, 37.78]];
  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [
      new ScatterplotLayer({id: 'below-water', beforeId: 'water', data, getPosition: d => d}),
      new ScatterplotLayer({id: 'top', data, getPosition: d => d})
    ],
    widgets: [widget]
  });

  const renderPromise = waitForRender(map, async () => {
    await vi.waitUntil(() => widget.redraws.length > 0);
    widget.redraws.length = 0;

    // One map frame draws each layer group in its own screen pass
    map._render();
    expect(widget.redraws, 'one widget redraw with both layer groups').toEqual([
      {viewportIds: ['mapbox'], layerIds: ['below-water', 'top']}
    ]);

    // Removing the last layer leaves no pass to draw, but widgets still get the empty frame
    overlay.setProps({layers: []});
    widget.redraws.length = 0;
    map._render();
    expect(widget.redraws, 'one widget redraw without layers').toEqual([
      {viewportIds: ['mapbox'], layerIds: []}
    ]);

    map.removeControl(overlay);
  });
  map.addControl(overlay);
  await renderPromise;
});

webglTest('MapboxOverlay#interleaved merges a second view into the widget redraw', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const widget = new RedrawLogWidget({id: 'redraw-log'});
  const data = [[-122.45, 37.78]];
  const overlay = new MapboxOverlay({
    interleaved: true,
    views: [new MapView({id: 'minimap', x: '75%', y: '75%', width: '25%', height: '25%'})],
    layers: [
      new ScatterplotLayer({id: 'a', data, getPosition: d => d}),
      new ScatterplotLayer({id: 'b', data, getPosition: d => d})
    ],
    // `a` is drawn by its layer group pass, `b` by the extra pass for the minimap
    layerFilter: ({layer, viewport}) => (viewport.id === 'minimap') === (layer.id === 'b'),
    widgets: [widget]
  });

  const renderPromise = waitForRender(map, async () => {
    await vi.waitUntil(() => widget.redraws.length > 0);
    widget.redraws.length = 0;

    map._render();
    expect(widget.redraws, 'one widget redraw with both views').toEqual([
      {viewportIds: ['mapbox', 'minimap'], layerIds: ['a', 'b']}
    ]);

    map.removeControl(overlay);
  });
  map.addControl(overlay);
  await renderPromise;
});

webglTest('MapboxOverlay#interleaved drops widget passes of an aborted frame', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14,
    style: {layers: [{id: 'water'}]}
  });
  const widget = new RedrawLogWidget({id: 'redraw-log'});
  const data = [[-122.45, 37.78]];
  const belowWater = new ScatterplotLayer({
    id: 'below-water',
    beforeId: 'water',
    data,
    getPosition: d => d
  });
  const top = new ScatterplotLayer({id: 'top', data, getPosition: d => d});
  let abortAtTop = false;
  let topFilterCalls = 0;
  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [belowWater, top],
    // Each group pass filters every layer, so the second call for `top` is in the `top` group
    layerFilter: ({layer}) => {
      if (abortAtTop && layer.id === 'top' && ++topFilterCalls === 2) {
        throw new Error('abort frame');
      }
      return true;
    },
    widgets: [widget]
  });

  /** Draws `below-water`, then throws in the `top` group so the map never fires `render` */
  const renderAbortedFrame = () => {
    abortAtTop = true;
    topFilterCalls = 0;
    expect(() => map.style.render()).toThrow('abort frame');
    abortAtTop = false;
  };

  const renderPromise = waitForRender(map, async () => {
    await vi.waitUntil(() => widget.redraws.length > 0);

    renderAbortedFrame();
    overlay.setProps({layers: [top]});
    widget.redraws.length = 0;
    map._render();
    expect(widget.redraws, 'next frame without the aborted pass').toEqual([
      {viewportIds: ['mapbox'], layerIds: ['top']}
    ]);

    overlay.setProps({layers: [belowWater, top]});
    map._render();
    renderAbortedFrame();
    overlay.setProps({layers: []});
    widget.redraws.length = 0;
    map._render();
    expect(widget.redraws, 'empty frame without the aborted pass').toEqual([
      {viewportIds: ['mapbox'], layerIds: []}
    ]);

    map.removeControl(overlay);
  });
  map.addControl(overlay);
  await renderPromise;
});

webglTest('MapboxOverlay#interleaved drops an aborted frame with a second view', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14,
    style: {layers: [{id: 'water'}]}
  });
  const widget = new RedrawLogWidget({id: 'redraw-log'});
  const data = [[-122.45, 37.78]];
  let abortAtTop = false;
  let topFilterCalls = 0;
  const overlay = new MapboxOverlay({
    interleaved: true,
    // Fixed size: the mock map's Deck can be 1 x 1, where a relative minimap is empty
    views: [new MapView({id: 'minimap', width: 1, height: 1})],
    layers: [
      new ScatterplotLayer({id: 'below-water', beforeId: 'water', data, getPosition: d => d}),
      new ScatterplotLayer({id: 'top', data, getPosition: d => d})
    ],
    // Each group pass filters every layer, so the second call for `top` is in the `top` group
    layerFilter: ({layer, viewport}) => {
      if (abortAtTop && layer.id === 'top' && ++topFilterCalls === 2) {
        throw new Error('abort frame');
      }
      return viewport.id !== 'minimap';
    },
    widgets: [widget]
  });

  const renderPromise = waitForRender(map, async () => {
    await vi.waitUntil(() => widget.redraws.length > 0);

    // `below-water` draws, then the `top` group throws so the map never fires `render`
    abortAtTop = true;
    expect(() => map.style.render()).toThrow('abort frame');
    abortAtTop = false;

    // Without layer groups, the next frame draws only the pass for both views
    overlay.setProps({layers: []});
    // Apply the layers now; waiting for Deck's frame would let the map render in between
    map.__deck.layerManager.updateLayers();
    widget.redraws.length = 0;
    map._render();
    expect(widget.redraws, 'second view pass without the aborted pass').toEqual([
      {viewportIds: ['mapbox', 'minimap'], layerIds: []}
    ]);

    map.removeControl(overlay);
  });
  map.addControl(overlay);
  await renderPromise;
});

webglTest('MapboxOverlay#interleaved drops a frame whose second view pass throws', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14,
    style: {layers: [{id: 'water'}]}
  });
  const widget = new RedrawLogWidget({id: 'redraw-log'});
  const data = [[-122.45, 37.78]];
  const belowWater = new ScatterplotLayer({
    id: 'below-water',
    beforeId: 'water',
    data,
    getPosition: d => d
  });
  const top = new ScatterplotLayer({id: 'top', data, getPosition: d => d});
  let abortAtMinimap = false;
  const overlay = new MapboxOverlay({
    interleaved: true,
    // Fixed size: the mock map's Deck can be 1 x 1, where a relative minimap is empty
    views: [new MapView({id: 'minimap', width: 1, height: 1})],
    layers: [belowWater, top],
    layerFilter: ({viewport}) => {
      if (abortAtMinimap && viewport.id === 'minimap') {
        throw new Error('abort frame');
      }
      return viewport.id !== 'minimap';
    },
    widgets: [widget]
  });

  const renderPromise = waitForRender(map, async () => {
    await vi.waitUntil(() => widget.redraws.length > 0);

    // Both layer groups draw, then the pass for the minimap throws at the end of the frame
    abortAtMinimap = true;
    expect(() => map._render()).toThrow('abort frame');
    abortAtMinimap = false;

    overlay.setProps({layers: [top]});
    // Apply the layers now; waiting for Deck's frame would let the map render in between
    map.__deck.layerManager.updateLayers();
    widget.redraws.length = 0;
    map._render();
    expect(widget.redraws, 'next frame without the removed layer').toEqual([
      {viewportIds: ['mapbox', 'minimap'], layerIds: ['top']}
    ]);

    map.removeControl(overlay);
  });
  map.addControl(overlay);
  await renderPromise;
});

test('MapboxOverlay#interleaved drops useDevicePixels', () => {
  // The base map owns the drawing buffer size in interleaved mode, so useDevicePixels cannot apply
  const interleaved = new MapboxOverlay({interleaved: true, useDevicePixels: 1.5});
  expect(
    'useDevicePixels' in interleaved._props,
    'useDevicePixels is dropped in interleaved mode'
  ).toBeFalsy();

  // setProps must drop it too, even though `interleaved` is not in the partial props
  interleaved.setProps({useDevicePixels: 1.5});
  expect(
    'useDevicePixels' in interleaved._props,
    'useDevicePixels is dropped by setProps in interleaved mode'
  ).toBeFalsy();

  const overlaid = new MapboxOverlay({useDevicePixels: 1.5});
  expect(overlaid._props.useDevicePixels, 'useDevicePixels is kept in overlaid mode').toBe(1.5);
});

webglTest('MapboxOverlay#interleaved#remove and add', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [new ScatterplotLayer({id: 'poi'})],
    parameters: {
      depthWriteEnabled: false,
      cullMode: 'back'
    },
    useDevicePixels: 1
  });

  map.addControl(overlay);
  let deck = overlay._deck;
  expect(deck && deck.animationLoop, 'Deck instance is created').toBeTruthy();
  map.removeControl(overlay);
  expect(deck.animationLoop, 'Deck instance is finalized').toBeFalsy();

  map.addControl(overlay);
  deck = overlay._deck;
  expect(deck && deck.animationLoop, 'Deck instance is created').toBeTruthy();
  map.removeControl(overlay);
  expect(deck.animationLoop, 'Deck instance is finalized').toBeFalsy();
});

webglTest('MapboxOverlay#getViewports forwards to the interleaved Deck', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({interleaved: true, layers: []});
  expect(overlay.getViewports(), 'before addControl').toEqual([]);

  map.addControl(overlay);
  const deck = overlay._deck!;
  await expect.poll(() => deck.isInitialized).toBe(true);
  expect(overlay.getViewports(), "the Deck's viewports").toEqual(deck.getViewports());

  map.removeControl(overlay);
  expect(overlay.getViewports(), 'after removeControl').toEqual([]);
});

webglTest('MapboxOverlay#interleavedNoInitialLayers', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({
    interleaved: true,
    useDevicePixels: false
  });

  const renderPromise = waitForRender(map, async () => {
    expect(overlay._deck.props.layers.length, 'Layers are empty').toBe(0);
    expect('layers' in overlay._props, 'Overlay layers arent set').toBeFalsy();

    expect(
      approxDeepEqual(overlay._deck.props.parameters, DEFAULT_PARAMETERS),
      'Parameters are set correctly'
    ).toBeTruthy();
    expect('parameters' in overlay._props, 'Overlay parameters arent set').toBeFalsy();

    expect(overlay._props.useDevicePixels, 'useDevicePixels is not forwarded').toBe(undefined);

    overlay.setProps({
      layers: [new ScatterplotLayer({id: 'cities'})],
      parameters: {
        depthWriteEnabled: false
      }
    });
    await sleep(100);
    expect(map.getLayer('deck-layer-group-last'), 'Layer group is added').toBeTruthy();

    expect(
      approxDeepEqual(overlay._deck.props.parameters, {
        ...DEFAULT_PARAMETERS,
        depthWriteEnabled: false
      }),
      'Parameters are updated correctly'
    ).toBeTruthy();
    expect(
      approxDeepEqual(overlay._props.parameters, {
        depthWriteEnabled: false
      }),
      'Overlay parameters are updated correctly'
    ).toBeTruthy();

    map.removeControl(overlay);
    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  await renderPromise;
});

webglTest('MapboxOverlay#interleavedFinalizeRemovesMoveHandler', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [new ScatterplotLayer({id: 'poi'})]
  });

  const renderPromise = waitForRender(map, () => {
    expect(
      map._listeners['move'].length === 1,
      'One move listener attached by overlay'
    ).toBeTruthy();

    overlay.finalize();
    expect(
      map._listeners['move'].length === 1,
      'Listener attached after finalized until it fires'
    ).toBeTruthy();

    map.setCenter({lng: 0, lat: 1});
    expect(map._listeners['move'].length === 0, 'Listener detached after it fired').toBeTruthy();

    map.removeControl(overlay);
    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  expect('move' in map._listeners, 'No move listeners initially').toBeFalsy();
  await renderPromise;
});

webglTest('MapboxOverlay#interleavedAutoInjectMapboxView', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [new ScatterplotLayer({id: 'test'})]
  });

  const renderPromise = waitForRender(map, () => {
    let views = Array.isArray(overlay._deck.props.views)
      ? overlay._deck.props.views
      : [overlay._deck.props.views];
    expect(views.length, 'Single view is present').toBe(1);
    expect(views[0].id, 'Default mapbox view is auto-injected').toBe('mapbox');
    expect(views[0] instanceof MapView, 'View is a MapView').toBeTruthy();

    // Test that setProps with custom views still auto-injects mapbox view
    const customView = new MapView({
      id: 'minimap',
      x: '75%',
      y: '75%',
      width: '25%',
      height: '25%'
    });
    overlay.setProps({views: [customView]});

    views = Array.isArray(overlay._deck.props.views)
      ? overlay._deck.props.views
      : [overlay._deck.props.views];
    expect(views.length, 'After setProps has two views').toBe(2);
    expect(views[0].id, 'Mapbox view is still auto-injected after setProps').toBe('mapbox');
    expect(views[1].id, 'Custom view is added').toBe('minimap');

    map.removeControl(overlay);
    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  await renderPromise;
});

webglTest('MapboxOverlay#interleavedAutoInjectMapboxViewWithCustomViews', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const customView = new MapView({id: 'minimap', x: '75%', y: '75%', width: '25%', height: '25%'});

  const overlay = new MapboxOverlay({
    interleaved: true,
    views: [customView],
    layers: [new ScatterplotLayer({id: 'test'})]
  });

  const renderPromise = waitForRender(map, () => {
    const views = Array.isArray(overlay._deck.props.views)
      ? overlay._deck.props.views
      : [overlay._deck.props.views];

    expect(views.length, 'Two views are present').toBe(2);
    expect(views[0].id, 'Mapbox view is auto-injected at the start').toBe('mapbox');
    expect(views[0] instanceof MapView, 'First view is MapView').toBeTruthy();
    expect(views[1].id, 'Custom view is preserved').toBe('minimap');
    expect(views[1], 'Custom view is the same instance').toBe(customView);

    map.removeControl(overlay);
    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  await renderPromise;
});

webglTest('MapboxOverlay#interleavedNoDuplicateWhenMapboxViewProvided', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const explicitMapboxView = new MapView({id: 'mapbox'});
  const customView = new MapView({id: 'minimap', x: '75%', y: '75%', width: '25%', height: '25%'});

  const overlay = new MapboxOverlay({
    interleaved: true,
    views: [explicitMapboxView, customView],
    layers: [new ScatterplotLayer({id: 'test'})]
  });

  const renderPromise = waitForRender(map, () => {
    const views = Array.isArray(overlay._deck.props.views)
      ? overlay._deck.props.views
      : [overlay._deck.props.views];

    expect(views.length, 'Two views only (no duplicate)').toBe(2);
    expect(views[0], 'First view is the explicitly provided mapbox view').toBe(explicitMapboxView);
    expect(views[1], 'Second view is the custom view').toBe(customView);

    map.removeControl(overlay);
    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  await renderPromise;
});

const PROJECTION_TEST_CASES = [
  {projection: 'globe', ExpectedView: GlobeView},
  {projection: 'mercator', ExpectedView: MapView},
  {ExpectedView: MapView}
];

for (const {projection, ExpectedView} of PROJECTION_TEST_CASES) {
  webglTest(`MapboxOverlay#${projection} projection view selection`, async () => {
    const map = new MockMapboxMap({
      center: {lng: -122.45, lat: 37.78},
      zoom: 14,
      projection
    });

    const overlay = new MapboxOverlay({
      interleaved: true,
      layers: [new ScatterplotLayer({id: 'test-layer'})]
    });

    const renderPromise = waitForRender(map, () => {
      const mapboxView = overlay._deck.props.views;
      expect(
        mapboxView instanceof ExpectedView,
        `should use correct view when map has ${projection} projection`
      ).toBeTruthy();

      map.removeControl(overlay);
      expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
    });
    map.addControl(overlay);

    expect(overlay._deck, 'Deck instance is created').toBeTruthy();
    await renderPromise;
  });
}

test('moveMapToViewState converts a zoom from deck.gl back to the mapbox-gl terrain zoom', () => {
  // mapbox-gl v2 with terrain: the camera is above a raised surface, so deck.gl's zoom differs
  const map = {
    transform: {height: 600},
    getCenter: () => ({lng: 0, lat: 0}),
    getZoom: () => 10,
    getBearing: () => 0,
    getPitch: () => 45,
    getPadding: () => ({left: 0, right: 0, top: 0, bottom: 0}),
    getRenderWorldCopies: () => true,
    getTerrain: () => ({source: 'terrain'}),
    getFreeCameraOptions: () => ({position: {x: 0.5, y: 0.5005, z: 0.0008}}),
    jumpTo: vi.fn()
  } as unknown as Parameters<typeof moveMapToViewState>[0] & {jumpTo: ReturnType<typeof vi.fn>};

  const deckZoom = getViewState(map).zoom;
  expect(deckZoom, 'deck.gl zoom differs from the map zoom').not.toBeCloseTo(10, 2);

  // A zoom-in widget adds 1 to deck.gl's zoom; the map should end one level in
  moveMapToViewState(map, {zoom: deckZoom + 1});
  expect(map.jumpTo.mock.calls[0][0].zoom).toBeCloseTo(11, 6);

  // Without terrain, the zoom passes through
  const flatMap = {...map, getTerrain: () => null, jumpTo: vi.fn()};
  moveMapToViewState(flatMap, {zoom: 12});
  expect(flatMap.jumpTo).toHaveBeenCalledWith({zoom: 12});
});

webglTest('MapboxOverlay#renderLayersInGroups - constructor', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14,
    style: {
      layers: [{id: 'water'}, {id: 'park'}, {id: 'building'}]
    }
  });

  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [
      new ScatterplotLayer({id: 'poi1', beforeId: 'park'}),
      new ScatterplotLayer({id: 'poi2', beforeId: 'park'})
    ]
  });

  const renderPromise = waitForRender(map, async () => {
    await sleep(100);

    const groupId = 'deck-layer-group-before:park';
    expect(map.getLayer(groupId), 'Group layer exists').toBeTruthy();
    expect(map.getLayer('poi1'), 'Individual layer poi1 not added to map').toBeFalsy();
    expect(map.getLayer('poi2'), 'Individual layer poi2 not added to map').toBeFalsy();

    map.removeControl(overlay);
    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  await renderPromise;
});

webglTest('MapboxOverlay#renderLayersInGroups - setProps', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14,
    style: {
      layers: [{id: 'water'}, {id: 'park'}, {id: 'building'}]
    }
  });

  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [new ScatterplotLayer({id: 'poi', beforeId: 'park'})]
  });

  const renderPromise = waitForRender(map, async () => {
    await sleep(100);

    const parkGroup = 'deck-layer-group-before:park';
    expect(map.getLayer(parkGroup), 'Park group exists initially').toBeTruthy();

    // Update to different beforeId
    overlay.setProps({
      layers: [new ScatterplotLayer({id: 'poi', beforeId: 'building'})]
    });

    await sleep(100);

    const buildingGroup = 'deck-layer-group-before:building';
    expect(map.getLayer(buildingGroup), 'Building group exists after setProps').toBeTruthy();
    expect(map.getLayer(parkGroup), 'Park group removed after setProps').toBeFalsy();

    // Remove all layers
    overlay.setProps({
      layers: []
    });

    await sleep(100);

    expect(map.getLayer(buildingGroup), 'Building group removed when layers cleared').toBeFalsy();

    map.removeControl(overlay);
    expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
  });
  map.addControl(overlay);
  await renderPromise;
});

// Widget support tests

/** The controls that hold the overlay's widgets with viewId 'mapbox', one per placement. */
function getWidgetControls(overlay: MapboxOverlay): any[] {
  return Object.values((overlay as any)._widgetControls);
}

/** Creates a mock Mapbox map. */
function createMap(): MockMapboxMap {
  return new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
}

/** A test widget that counts its onAdd and onRemove calls. */
class LifecycleTestWidget extends Widget<{placement?: WidgetPlacement; viewId?: string | null}> {
  static defaultProps = {
    ...Widget.defaultProps,
    id: 'lifecycle-widget',
    placement: 'top-left' as WidgetPlacement
  };

  placement: WidgetPlacement = 'top-left';
  className = 'deck-lifecycle-widget';
  /** The number of onAdd calls. */
  onAddCalls = 0;
  /** The number of onRemove calls. */
  onRemoveCalls = 0;

  constructor(props: {id?: string; placement?: WidgetPlacement; viewId?: string | null} = {}) {
    super(props);
    this.viewId = props.viewId ?? null;
    this.placement = props.placement ?? 'top-left';
  }

  onAdd(): void {
    this.onAddCalls++;
  }

  onRemove(): void {
    this.onRemoveCalls++;
  }

  onRenderHTML(rootElement: HTMLElement): void {
    rootElement.textContent = this.id;
  }
}

test('MapboxOverlay#widgets - viewId:mapbox widgets go in a map control', async () => {
  const map = createMap();
  const widget = new LifecycleTestWidget({
    id: 'mapbox-widget',
    viewId: 'mapbox',
    placement: 'top-right'
  });
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  await sleep(0);

  const [control] = getWidgetControls(overlay);
  expect(getWidgetControls(overlay).length, 'One widget control is created').toBe(1);
  expect(map.hasControl(control), 'Widget control is added to map').toBeTruthy();
  expect(map._controls.find(c => c.control === control).position, 'Control position').toBe(
    'top-right'
  );
  expect(widget.props._container, 'Widget _container is the control element').toBe(
    control.widgetContainer
  );
  expect(widget.props._container, 'Container is an HTMLDivElement').toBeInstanceOf(HTMLDivElement);
  expect(widget.props._container.className, 'Control element classes').toBe(
    'deck-widget-ctrl deck-widget-ctrl-top-right'
  );
  expect(widget.rootElement?.parentElement, 'Widget is mounted in the control').toBe(
    widget.props._container
  );
  expect(overlay._deck.props.widgets.includes(widget), 'Widget is passed to Deck').toBeTruthy();
  expect(widget.onAddCalls, 'Widget onAdd is called once').toBe(1);
  expect(widget.onRemoveCalls, 'Widget onRemove is not called yet').toBe(0);

  map.removeControl(overlay);
  expect(getWidgetControls(overlay).length, 'Widget controls are cleaned up').toBe(0);
  expect(map.hasControl(control), 'Widget control is removed from map').toBeFalsy();
  expect(control.widgetContainer, 'Control element is released').toBeNull();
  expect(widget.props._container, 'Widget _container is cleared').toBeFalsy();
  expect(widget.onAddCalls, 'Widget onAdd still called once').toBe(1);
  expect(widget.onRemoveCalls, 'Widget onRemove is called once on removal').toBe(1);
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

test('MapboxOverlay#widgets - one control per placement, in its map corner', async () => {
  const map = createMap();
  const regular = new TestWidget({id: 'regular', placement: 'top-right'});
  const first = new TestWidget({id: 'first', viewId: 'mapbox', placement: 'top-right'});
  const second = new TestWidget({id: 'second', viewId: 'mapbox', placement: 'top-right'});
  const other = new TestWidget({id: 'other', viewId: 'mapbox', placement: 'bottom-left'});
  const fill = new TestWidget({id: 'fill', viewId: 'mapbox', placement: 'fill'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    // Null entries are allowed, as WidgetManager filters them
    widgets: [null as any, regular, first, second, undefined as any, other, fill]
  });

  map.addControl(overlay);
  await sleep(0);

  expect(getWidgetControls(overlay).length, 'One control per placement').toBe(3);
  const positions = map._controls.filter(c => c.control !== overlay).map(c => c.position);
  expect(positions, 'Positions match widget placements').toEqual([
    'top-right',
    'bottom-left',
    // 'fill' is not a corner; its control element stays hidden
    'top-left'
  ]);
  expect(regular.props._container, 'Regular widget _container is not set').toBeFalsy();
  expect(
    regular.rootElement?.closest('.deck-widget-ctrl'),
    'Regular widget is over the canvas'
  ).toBeFalsy();
  expect(second.props._container, 'Same placement, same control').toBe(first.props._container);
  expect(other.props._container, 'Other placement, other control').not.toBe(first.props._container);
  const container = first.props._container as HTMLDivElement;
  expect([...container.children], 'Widgets in array order').toEqual([
    first.rootElement,
    second.rootElement
  ]);
  expect(overlay._deck.props.widgets.length, 'All widgets passed to Deck').toBe(7);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - setProps keeps controls and their slots', async () => {
  const map = createMap();
  const widget1 = new LifecycleTestWidget({
    id: 'widget1',
    viewId: 'mapbox',
    placement: 'top-right'
  });
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1]
  });

  map.addControl(overlay);
  await sleep(0);
  const [topRight] = getWidgetControls(overlay);
  const container = widget1.props._container as HTMLDivElement;

  // The same widget instance again
  overlay.setProps({widgets: [widget1]});
  overlay.setProps({widgets: [widget1]});
  expect(getWidgetControls(overlay), 'Same control').toEqual([topRight]);
  expect(widget1.props._container, 'Container preserved').toBe(container);

  const widget2 = new TestWidget({id: 'widget2', viewId: 'mapbox', placement: 'bottom-left'});
  overlay.setProps({widgets: [widget2]});
  await sleep(0);

  expect(getWidgetControls(overlay).length, 'A control is added for the new placement').toBe(2);
  expect(map.hasControl(topRight), 'The emptied control stays on the map').toBeTruthy();
  expect(container.children.length, 'The emptied control holds no widget').toBe(0);
  expect(widget1.onRemoveCalls, 'Removed widget onRemove is called').toBe(1);
  expect(widget1.rootElement, 'Removed widget is unmounted').toBeFalsy();
  expect(widget1.props._container, 'Removed widget _container is cleared').toBeNull();
  expect(widget2.props._container, 'New widget _container is set').toBeTruthy();

  // A widget added later goes back to the control's slot
  const widget3 = new TestWidget({id: 'widget3', viewId: 'mapbox', placement: 'top-right'});
  overlay.setProps({widgets: [widget3]});
  await sleep(0);
  expect(widget3.props._container, 'Same control element').toBe(container);
  expect(widget3.rootElement?.parentElement, 'Mounted in the same control').toBe(container);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - setProps preserves containers for new instances with the same id', async () => {
  const map = createMap();
  const corner1 = new TestWidget({id: 'corner', viewId: 'mapbox', placement: 'top-right'});
  const fill1 = new TestWidget({id: 'fill', viewId: 'mapbox', placement: 'fill'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [corner1, fill1]
  });

  map.addControl(overlay);
  await sleep(0);
  const cornerContainer = corner1.props._container;
  const fillContainer = fill1.props._container;
  const rootElement = corner1.rootElement;

  // New instances with the same ids and placements, as React apps pass on each render
  const corner2 = new TestWidget({id: 'corner', viewId: 'mapbox', placement: 'top-right'});
  const fill2 = new TestWidget({id: 'fill', viewId: 'mapbox', placement: 'fill'});
  overlay.setProps({widgets: [corner2, fill2]});
  await sleep(0);

  expect(getWidgetControls(overlay).length, 'Still two widget controls').toBe(2);
  expect(corner2.props._container, 'New corner widget gets the same container').toBe(
    cornerContainer
  );
  expect(fill2.props._container, 'New fill widget gets the same container').toBe(fillContainer);
  expect(rootElement?.parentElement, 'The mounted widget stays in its control').toBe(
    cornerContainer
  );

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - placement change moves the widget to another control', async () => {
  const map = createMap();
  const fill = new TestWidget({id: 'my-widget', viewId: 'mapbox', placement: 'fill'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [fill]
  });

  map.addControl(overlay);
  await sleep(0);

  const topRight = new TestWidget({id: 'my-widget', viewId: 'mapbox', placement: 'top-right'});
  overlay.setProps({widgets: [topRight]});
  await sleep(0);
  const topRightContainer = topRight.props._container as HTMLDivElement;
  expect(topRightContainer.className, 'Fill to corner: corner control').toBe(
    'deck-widget-ctrl deck-widget-ctrl-top-right'
  );
  expect(topRight.rootElement?.parentElement, 'Mounted in the corner control').toBe(
    topRightContainer
  );

  const bottomLeft = new TestWidget({id: 'my-widget', viewId: 'mapbox', placement: 'bottom-left'});
  overlay.setProps({widgets: [bottomLeft]});
  await sleep(0);
  const container = bottomLeft.props._container as HTMLDivElement;
  expect(container.className, 'Bottom-left control').toContain('deck-widget-ctrl-bottom-left');
  expect(bottomLeft.rootElement?.parentElement, 'Mounted in the new control').toBe(container);
  expect(topRightContainer.children.length, 'Old control is empty').toBe(0);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - viewId changes move the widget in and out of the corners', async () => {
  const map = createMap();
  const canvasWidget = new TestWidget({id: 'change-view', viewId: null, placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [canvasWidget]
  });

  map.addControl(overlay);
  await sleep(0);
  expect(getWidgetControls(overlay).length, 'No control for non-mapbox widget').toBe(0);

  // New instances with the same id
  const mapWidget = new TestWidget({id: 'change-view', viewId: 'mapbox', placement: 'top-right'});
  overlay.setProps({widgets: [mapWidget]});
  await sleep(0);
  const [control] = getWidgetControls(overlay);
  expect(map.hasControl(control), 'Control added to map').toBeTruthy();
  expect(mapWidget.props._container, 'Widget _container is set').toBe(control.widgetContainer);
  const container = control.widgetContainer as HTMLDivElement;

  const backToCanvas = new TestWidget({id: 'change-view', viewId: null, placement: 'top-right'});
  overlay.setProps({widgets: [backToCanvas]});
  await sleep(0);
  expect(backToCanvas.props._container, 'Widget _container is not set').toBeFalsy();
  expect(mapWidget.props._container, 'Old widget _container is cleared').toBeNull();
  expect(container.children.length, 'The control holds no widget').toBe(0);
  expect(
    backToCanvas.rootElement?.closest('.deck-widget-ctrl'),
    'Widget is in deck.gl widget container'
  ).toBeFalsy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - widgets sharing an id leave no widget behind', async () => {
  const map = createMap();
  // Two widgets with the same id - a user error that should not leave anything behind
  const widget1 = new TestWidget({id: 'dup-id', viewId: 'mapbox', placement: 'top-right'});
  const widget2 = new TestWidget({id: 'dup-id', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1, widget2]
  });

  map.addControl(overlay);
  await sleep(0);
  const container = widget1.props._container as HTMLDivElement;
  expect(getWidgetControls(overlay).length, 'One control').toBe(1);
  expect(container.children.length, 'Only the first widget with the id is mounted').toBe(1);

  overlay.setProps({widgets: []});
  await sleep(0);
  expect(container.children.length, 'Nothing is left in the control').toBe(0);

  map.removeControl(overlay);
  expect(getWidgetControls(overlay).length, 'All controls cleaned up').toBe(0);
});

test('MapboxOverlay#widgets - a widget that leaves the overlay can mount in another Deck', async () => {
  const map = createMap();
  const widget = new TestWidget({id: 'moved-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  await sleep(0);
  const container = widget.props._container as HTMLDivElement;
  overlay.setProps({widgets: []});
  expect(widget.props._container, 'Widget _container is cleared').toBeNull();

  const parent = document.createElement('div');
  const deck = new Deck({
    deviceProps: {type: 'null', adapters: [nullAdapter]},
    parent,
    widgets: [widget]
  });
  await sleep(50);
  expect(parent.contains(widget.rootElement ?? null), 'Widget mounts in the other Deck').toBe(true);
  expect(container.children.length, 'The map control stays empty').toBe(0);

  deck.finalize();
  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - the map container is the theme root while an overlay is added', () => {
  const map = createMap();
  const first = new MapboxOverlay({device: overlaidTestDevice, layers: []});
  const second = new MapboxOverlay({device: overlaidTestDevice, layers: []});
  const isThemeRoot = () => map.getContainer().classList.contains('deck-widget-theme-root');

  map.addControl(first);
  expect(isThemeRoot(), 'ThemeWidget themes the map container').toBeTruthy();
  map.addControl(second);
  map.removeControl(first);
  expect(isThemeRoot(), 'Kept for the second overlay').toBeTruthy();

  map.removeControl(second);
  expect(isThemeRoot(), 'Removed with the last overlay').toBeFalsy();
});

test('MapboxOverlay#widgets - setProps before addControl defers widget processing', () => {
  const map = createMap();
  const widget = new TestWidget({id: 'deferred-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()]
  });

  // Call setProps before addControl - should not process widgets (no map yet)
  overlay.setProps({widgets: [widget]});
  expect(getWidgetControls(overlay).length, 'No controls before addControl').toBe(0);

  map.addControl(overlay);
  expect(getWidgetControls(overlay).length, 'Controls created on addControl').toBe(1);
  expect(widget.props._container, 'Widget _container is set on addControl').toBeTruthy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - re-adding recreates controls, and finalize removes them', async () => {
  const map = createMap();
  const widget = new TestWidget({id: 'readd-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  const [firstControl] = getWidgetControls(overlay);

  map.removeControl(overlay);
  expect(getWidgetControls(overlay).length, 'Controls cleared on remove').toBe(0);

  // Add the same overlay again
  map.addControl(overlay);
  await sleep(0);
  const [control] = getWidgetControls(overlay);
  expect(control, 'New control instance').not.toBe(firstControl);
  expect(widget.props._container, 'Widget _container is set on re-add').toBe(
    control.widgetContainer
  );
  expect(widget.rootElement?.parentElement, 'Widget is mounted again').toBe(
    control.widgetContainer
  );

  overlay.finalize();
  expect(overlay._deck, 'Deck is finalized').toBeFalsy();
  expect(getWidgetControls(overlay).length, 'Widget controls cleared').toBe(0);
  expect(map.hasControl(control), 'Control removed from map').toBeFalsy();
});

test('MapboxOverlay#widgets - a failed onAdd removes the widget controls', () => {
  const map = createMap();
  const widget = new TestWidget({id: 'failed-add', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });
  // Fails after the widget controls and Deck are created
  const on = map.on.bind(map);
  vi.spyOn(map, 'on').mockImplementation((type: string, ...args: any[]) => {
    if (type === 'resize') {
      throw new Error('onAdd failed');
    }
    return on(type, ...args);
  });

  expect(() => map.addControl(overlay)).toThrow('onAdd failed');
  expect(map._controls.length, 'No controls are left on the map').toBe(0);
  expect(widget.props._container, 'Widget _container is cleared').toBeNull();
  expect(
    map.getContainer().classList.contains('deck-widget-theme-root'),
    'Theme root is released'
  ).toBe(false);
  expect(overlay._deck, 'Deck is finalized').toBeFalsy();
});

test('MapboxOverlay#widgets - map.remove() removes widget controls and later controls once', async () => {
  const map = createMap();
  const widget = new LifecycleTestWidget({
    id: 'map-remove-widget',
    viewId: 'mapbox',
    placement: 'top-right'
  });
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });
  let laterControlRemoveCount = 0;
  const laterControl = {
    onAdd: () => document.createElement('div'),
    onRemove: () => {
      laterControlRemoveCount++;
    }
  };

  map.addControl(overlay);
  map.addControl(laterControl);
  await sleep(0);
  const [control] = getWidgetControls(overlay);
  expect(widget.onAddCalls, 'Widget onAdd called').toBe(1);

  map.remove();
  expect(laterControlRemoveCount, 'Later control is removed exactly once').toBe(1);
  expect(widget.onAddCalls, 'Widget onAdd still once').toBe(1);
  expect(widget.onRemoveCalls, 'Widget onRemove called on map.remove()').toBe(1);
  expect(control.widgetContainer, 'Widget control element is removed').toBeNull();
  expect(widget.props._container, 'Widget _container is cleared').toBeFalsy();
  expect(getWidgetControls(overlay).length, 'Widget controls are cleaned up').toBe(0);
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

test('MapboxOverlay#widgets - interleaved widget lifecycle', async () => {
  const map = createMap();
  const widget = new LifecycleTestWidget({
    id: 'interleaved-lifecycle',
    viewId: 'mapbox',
    placement: 'top-right'
  });
  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  await sleep(0);
  expect(getWidgetControls(overlay).length, 'Widget control is created').toBe(1);
  expect(widget.rootElement?.parentElement, 'Widget is mounted in its control').toBe(
    widget.props._container
  );
  expect(widget.onAddCalls, 'Widget onAdd called in interleaved mode').toBe(1);

  map.removeControl(overlay);
  expect(widget.onRemoveCalls, 'Widget onRemove called in interleaved mode').toBe(1);
  expect(getWidgetControls(overlay).length, 'Controls cleaned up').toBe(0);
});

test('MapboxOverlay#widgets - fill widgets span the map under the map controls', async () => {
  const map = createMap();
  // Like Mapbox, hold the control corners (z-index 2) in a control container
  const controlContainer = document.createElement('div');
  controlContainer.className = 'mapboxgl-control-container';
  map.getContainer().append(controlContainer);

  const widget = new TestWidget({id: 'fill-widget', viewId: 'mapbox', placement: 'fill'});
  const cornerWidget = new TestWidget({id: 'corner', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget, cornerWidget]
  });

  map.addControl(overlay);
  await sleep(0);

  expect(getWidgetControls(overlay).length, 'Fill and corner controls').toBe(2);
  const fillControl = getWidgetControls(overlay).find(control => control.placement === 'fill');
  const controlElement = fillControl._container as HTMLDivElement;
  expect(controlElement.className, 'Control element class').toBe(
    'deck-widget-ctrl deck-widget-ctrl-fill'
  );
  expect(controlElement.children.length, 'Control element stays empty').toBe(0);

  const fillContainer = widget.props._container as HTMLDivElement;
  expect(fillContainer, 'Widget _container is not the control element').not.toBe(controlElement);
  expect(fillContainer.parentElement, 'Fill container is in the map container').toBe(
    map.getContainer()
  );
  expect(fillContainer.nextElementSibling, 'Fill container comes before the controls').toBe(
    controlContainer
  );
  expect(fillContainer.style.pointerEvents, 'Fill container lets the map get input').toBe('none');
  expect(fillContainer.style.zIndex, 'Fill container is under the map corners').toBe('1');
  expect(widget.rootElement?.parentElement, 'Widget is mounted in the fill container').toBe(
    fillContainer
  );
  expect(
    (cornerWidget.props._container as HTMLDivElement).className,
    'Corner widget uses its control element'
  ).toBe('deck-widget-ctrl deck-widget-ctrl-top-right');

  map.removeControl(overlay);
  expect(fillContainer.isConnected, 'Fill container removed').toBeFalsy();
  expect(widget.props._container, 'Widget _container cleared on remove').toBeFalsy();
});

test('MapboxOverlay#widgets - empty widgets and controls take no space', async () => {
  const style = document.createElement('style');
  style.textContent = widgetStyles;
  document.head.append(style);
  const map = createMap();
  // Computed styles need the map in the document
  document.body.append(map.getContainer());
  const shown = new TestWidget({id: 'shown', viewId: 'mapbox', placement: 'top-right'});
  const empty = new TestWidget({id: 'empty', viewId: 'mapbox', placement: 'bottom-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [shown, empty]
  });

  try {
    map.addControl(overlay);
    await sleep(0);
    // A widget that draws nothing, such as an idle LoadingWidget
    empty.rootElement!.textContent = '';
    const display = (element: Element) => getComputedStyle(element).display;
    const shownControl = shown.props._container as HTMLDivElement;

    expect(display(shownControl), 'Control with a widget').toBe('flex');
    expect(display(empty.rootElement!), 'Empty widget is hidden').toBe('none');
    expect(
      display(empty.props._container as HTMLDivElement),
      'Control with only empty widgets is hidden'
    ).toBe('none');

    overlay.setProps({widgets: []});
    await sleep(0);
    expect(display(shownControl), 'Emptied control is hidden').toBe('none');
  } finally {
    map.removeControl(overlay);
    map.getContainer().remove();
    style.remove();
  }
});

test('MapboxLayerGroup#external Deck lifecycle', async () => {
  const deck = new Deck({
    device,
    viewState: {longitude: 0, latitude: 0, zoom: 1},
    layers: [
      new ScatterplotLayer({
        id: 'scatterplot-layer-0',
        data: [],
        getPosition: d => d.position,
        getRadius: 10,
        getFillColor: [255, 0, 0]
      })
    ],
    parameters: {...DEFAULT_PARAMETERS, depthTest: false}
  });

  const group = new MapboxLayerGroup({id: 'deck-layer-group-last'});

  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 12
  });

  await map.once('load');

  getDeckInstance({map, deck});

  map.addLayer(group);
  expect(deck.props.views.id === 'mapbox', 'mapbox view exists').toBeTruthy();

  expect(() => (map as any)._render(), 'Map render does not throw').not.toThrow();

  map.fire('remove');
  expect(deck.layerManager, 'External Deck should not be finalized with map').toBeTruthy();

  deck.finalize();

  expect(() => (map as any)._render(), 'Map render does not throw after finalize').not.toThrow();
  expect(
    () => group.render(null, null),
    'Group render does not throw after finalize'
  ).not.toThrow();
});

test('MapboxLayerGroup#external Deck multiple views', async () => {
  const drawLog: [string, string][] = [];
  const onRedrawLayer = ({viewport, layer}) => {
    drawLog.push([viewport.id, layer.id]);
  };

  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 12
  });

  await map.once('load');

  const deck = new Deck({
    device,
    views: [new MapView({id: 'view-two'}), new MapView({id: 'mapbox'})],
    viewState: {longitude: 0, latitude: 0, zoom: 1},
    layers: [
      new TestScatterplotLayer({
        id: 'scatterplot-map',
        data: [],
        getPosition: d => d.position,
        getRadius: 10,
        getFillColor: [255, 0, 0],
        onAfterRedraw: onRedrawLayer
      }),
      new TestScatterplotLayer({
        id: 'scatterplot-second-view',
        data: [],
        getPosition: d => d.position,
        getRadius: 10,
        getFillColor: [255, 0, 0],
        onAfterRedraw: onRedrawLayer
      })
    ],
    parameters: DEFAULT_PARAMETERS,
    layerFilter: ({viewport, layer}) => {
      if (viewport.id === 'mapbox') return layer.id === 'scatterplot-map';
      return layer.id === 'scatterplot-second-view';
    }
  });

  getDeckInstance({map, deck});

  const group = new MapboxLayerGroup({id: 'deck-layer-group-last'});
  const renderPromise = map.once('render');
  map.addLayer(group);
  await renderPromise;

  expect((map as any)._renderError, 'render should not throw').toBeFalsy();
  expect(drawLog, 'layers drawn into the correct views').toEqual([
    ['mapbox', 'scatterplot-map'],
    ['view-two', 'scatterplot-second-view']
  ]);

  deck.finalize();
});

test('MapboxLayerGroup#external Deck custom views', async () => {
  const drawLog: [string, string][] = [];
  const onRedrawLayer = ({viewport, layer}) => {
    drawLog.push([viewport.id, layer.id]);
  };

  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 12
  });

  await map.once('load');

  const deck = new Deck({
    device,
    views: [new MapView({id: 'view-two'})],
    viewState: {longitude: 0, latitude: 0, zoom: 1},
    layers: [
      new TestScatterplotLayer({
        id: 'scatterplot',
        data: [],
        getPosition: d => d.position,
        getRadius: 10,
        getFillColor: [255, 0, 0],
        onAfterRedraw: onRedrawLayer
      })
    ]
  });

  getDeckInstance({map, deck});

  const renderPromise = map.once('render');
  map.addLayer(new MapboxLayerGroup({id: 'deck-layer-group-last'}));
  await renderPromise;

  expect((map as any)._renderError, 'render should not throw').toBeFalsy();
  expect(drawLog, 'layer is drawn to both views').toEqual([
    ['mapbox', 'scatterplot'],
    ['view-two', 'scatterplot']
  ]);

  deck.finalize();
});

test('MapboxLayerGroup#drawLayerGroup with zero-size canvas', async () => {
  await new Promise<void>((resolve, reject) => {
    const map = new MockMapboxMap({
      center: {lng: -122.45, lat: 37.78},
      zoom: 12
    });

    map.on('load', () => {
      const deck = new Deck({
        device,
        viewState: {longitude: 0, latitude: 0, zoom: 1},
        layers: [
          new ScatterplotLayer({
            id: 'scatterplot',
            data: [],
            getPosition: d => d.position,
            getRadius: 10,
            getFillColor: [255, 0, 0]
          })
        ],
        onLoad: () => {
          try {
            (deck as any).width = 0;
            (deck as any).height = 0;
            (map as any)._render();

            expect(
              (map as any)._renderError,
              'render should not throw when canvas has zero dimensions'
            ).toBeFalsy();

            deck.finalize();
            resolve();
          } catch (error) {
            reject(error);
          }
        }
      });

      getDeckInstance({map, deck});
      map.addLayer(new MapboxLayerGroup({id: 'deck-layer-group-last'}));
    });
  });
});

test('MapboxLayerGroup#afterRender with zero-size canvas', async () => {
  await new Promise<void>((resolve, reject) => {
    const map = new MockMapboxMap({
      center: {lng: -122.45, lat: 37.78},
      zoom: 12
    });

    map.on('load', () => {
      const deck = new Deck({
        device,
        views: [new MapView({id: 'mapbox'}), new MapView({id: 'overview'})],
        viewState: {longitude: 0, latitude: 0, zoom: 1},
        layers: [
          new ScatterplotLayer({
            id: 'scatterplot',
            data: [],
            getPosition: d => d.position,
            getRadius: 10,
            getFillColor: [255, 0, 0]
          })
        ],
        onLoad: () => {
          try {
            (deck as any).width = 0;
            (deck as any).height = 0;
            (map as any)._render();

            expect(
              (map as any)._renderError,
              'afterRender should not throw when canvas has zero dimensions'
            ).toBeFalsy();

            deck.finalize();
            resolve();
          } catch (error) {
            reject(error);
          }
        }
      });

      getDeckInstance({map, deck});
      map.addLayer(new MapboxLayerGroup({id: 'deck-layer-group-last'}));
    });
  });
});

test('MapboxLayerGroup#afterRender fires onBeforeRender/onAfterRender without non-Mapbox layers', async () => {
  // When there are no deck layers (and thus no non-Mapbox layers to draw),
  // afterRender should still fire onBeforeRender and onAfterRender callbacks
  // so consumers can track view state changes.
  await new Promise<void>((resolve, reject) => {
    const callLog: string[] = [];

    const map = new MockMapboxMap({
      center: {lng: -122.45, lat: 37.78},
      zoom: 12
    });

    map.on('load', () => {
      const deck = new Deck({
        device,
        viewState: {longitude: 0, latitude: 0, zoom: 1},
        layers: [],
        parameters: DEFAULT_PARAMETERS,
        onBeforeRender: () => callLog.push('onBeforeRender'),
        onAfterRender: () => callLog.push('onAfterRender'),
        onLoad: () => {
          try {
            // Clear any callbacks from initialization
            callLog.length = 0;
            // Render after deck is initialized - no layers on the map,
            // so afterRender's else branch should fire callbacks
            (map as any)._render();

            expect(callLog, 'onBeforeRender and onAfterRender should be called').toEqual([
              'onBeforeRender',
              'onAfterRender'
            ]);

            deck.finalize();
            resolve();
          } catch (error) {
            reject(error);
          }
        }
      });

      getDeckInstance({map, deck});
    });
  });
});

test('MapboxOverlay#getProjection reads the Mapbox projection name', () => {
  const map = new MockMapboxMap({center: {lng: 0, lat: 0}, zoom: 1});
  expect(getProjection(map as any)).toBe('mercator');

  map.getProjection = () => ({name: 'globe'});
  expect(getProjection(map as any)).toBe('globe');
});

test('MapboxOverlay throws for a MapLibre map and names @deck.gl/maplibre', () => {
  const container = document.createElement('div');
  Object.assign(container.style, {width: '400px', height: '300px'});
  document.body.append(container);
  const map = new maplibregl.Map({
    attributionControl: false,
    container,
    style: {version: 8, sources: {}, layers: []}
  });
  try {
    for (const interleaved of [false, true]) {
      const overlay = new MapboxOverlay({interleaved, layers: []});
      expect(
        () => map.addControl(overlay as unknown as maplibregl.IControl),
        `interleaved: ${interleaved}`
      ).toThrow(/MapLibreOverlay from '@deck\.gl\/maplibre'/);
    }
  } finally {
    map.remove();
    container.remove();
  }
});
