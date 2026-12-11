// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterAll, test, expect, vi} from 'vitest';

import {Deck} from '@deck.gl/core';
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

test('MapboxOverlay#widgets - regular widgets render in deck container', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'regular-widget', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  expect(overlay._widgetControls.length, 'No widget controls for regular widgets').toBe(0);
  expect(overlay._deck.props.widgets.includes(widget), 'Widget is passed to Deck').toBeTruthy();

  map.removeControl(overlay);
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

test('MapboxOverlay#widgets - viewId:mapbox widgets wrapped as IControl', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'mapbox-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  expect(overlay._widgetControls.length, 'Widget control is created').toBe(1);
  expect(map.hasControl(overlay._widgetControls[0]), 'Widget control is added to map').toBeTruthy();
  expect(widget.props._container, 'Widget _container is set').toBeTruthy();
  expect(
    overlay._deck.props.widgets.includes(widget),
    'Widget is still passed to Deck for events'
  ).toBeTruthy();

  map.removeControl(overlay);
  expect(overlay._widgetControls.length, 'Widget controls are cleaned up').toBe(0);
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

test('MapboxOverlay#widgets - mixed widgets', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const regularWidget = new TestWidget({id: 'regular', placement: 'top-left'});
  const mapboxWidget1 = new TestWidget({id: 'mapbox1', viewId: 'mapbox', placement: 'top-right'});
  const mapboxWidget2 = new TestWidget({
    id: 'mapbox2',
    viewId: 'mapbox',
    placement: 'bottom-right'
  });

  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [regularWidget, mapboxWidget1, mapboxWidget2]
  });

  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  expect(overlay._widgetControls.length, 'Two widget controls for mapbox widgets').toBe(2);
  expect(regularWidget.props._container, 'Regular widget _container is not set').toBeFalsy();
  expect(mapboxWidget1.props._container, 'Mapbox widget1 _container is set').toBeTruthy();
  expect(mapboxWidget2.props._container, 'Mapbox widget2 _container is set').toBeTruthy();

  // All widgets passed to Deck
  expect(overlay._deck.props.widgets.length, 'All widgets passed to Deck').toBe(3);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - setProps updates widget controls', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget1 = new TestWidget({id: 'widget1', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1]
  });

  map.addControl(overlay);
  expect(overlay._widgetControls.length, 'Initial widget control created').toBe(1);

  const widget2 = new TestWidget({id: 'widget2', viewId: 'mapbox', placement: 'bottom-left'});
  overlay.setProps({
    widgets: [widget2]
  });

  expect(overlay._widgetControls.length, 'Widget control count updated').toBe(1);
  expect(widget2.props._container, 'New widget _container is set').toBeTruthy();

  // Clear all widgets
  overlay.setProps({
    widgets: []
  });
  expect(overlay._widgetControls.length, 'Widget controls cleared').toBe(0);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - setProps preserves container for same widget instance', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'widget1', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  expect(overlay._widgetControls.length, 'Widget control created').toBe(1);
  const originalContainer = widget.props._container;
  expect(originalContainer, 'Widget _container is set').toBeTruthy();
  const originalControl = overlay._widgetControls[0];

  // Call setProps with the same widget instance
  overlay.setProps({
    widgets: [widget]
  });

  expect(overlay._widgetControls.length, 'Still one widget control').toBe(1);
  expect(overlay._widgetControls[0], 'Same control instance preserved').toBe(originalControl);
  expect(widget.props._container, 'Container preserved - not recreated').toBe(originalContainer);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - setProps preserves container for new widget instance with same id', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget1 = new TestWidget({id: 'my-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1]
  });

  map.addControl(overlay);
  expect(overlay._widgetControls.length, 'Widget control created').toBe(1);
  const originalContainer = widget1.props._container;
  expect(originalContainer, 'Widget _container is set').toBeTruthy();
  const originalControl = overlay._widgetControls[0];

  // Call setProps with a NEW widget instance but same id and placement (React pattern)
  const widget2 = new TestWidget({id: 'my-widget', viewId: 'mapbox', placement: 'top-right'});
  overlay.setProps({
    widgets: [widget2]
  });

  expect(overlay._widgetControls.length, 'Still one widget control').toBe(1);
  expect(overlay._widgetControls[0], 'Same control instance preserved').toBe(originalControl);
  expect(widget2.props._container, 'New widget gets existing container').toBe(originalContainer);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - interleaved mode', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'mapbox-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    interleaved: true,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  expect(overlay._widgetControls.length, 'Widget control is created in interleaved mode').toBe(1);
  expect(widget.props._container, 'Widget _container is set').toBeTruthy();

  map.removeControl(overlay);
  expect(overlay._widgetControls.length, 'Widget controls are cleaned up').toBe(0);
});

test('MapboxOverlay#widgets - placement change recreates control', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'my-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  expect(overlay._widgetControls.length).toBe(1);
  const originalControl = overlay._widgetControls[0];
  const originalContainer = widget.props._container;

  // Same id but different placement - should recreate the control
  const widget2 = new TestWidget({id: 'my-widget', viewId: 'mapbox', placement: 'bottom-left'});
  overlay.setProps({
    widgets: [widget2]
  });

  expect(overlay._widgetControls.length, 'Still one widget control').toBe(1);
  expect(
    overlay._widgetControls[0] !== originalControl,
    'New control instance created'
  ).toBeTruthy();
  expect(widget2.props._container, 'New widget has _container set').toBeTruthy();
  expect(
    widget2.props._container !== originalContainer,
    'New container created for new placement'
  ).toBeTruthy();
  expect(map.hasControl(originalControl), 'Old control removed from map').toBeFalsy();
  expect(map.hasControl(overlay._widgetControls[0]), 'New control added to map').toBeTruthy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - setWidget updates control widget reference', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget1 = new TestWidget({id: 'my-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1]
  });

  map.addControl(overlay);
  const control = overlay._widgetControls[0];
  expect(control.widget, 'Control initially references widget1').toBe(widget1);

  // New instance with same id and placement - control is reused
  const widget2 = new TestWidget({id: 'my-widget', viewId: 'mapbox', placement: 'top-right'});
  overlay.setProps({
    widgets: [widget2]
  });

  expect(overlay._widgetControls[0], 'Same control instance reused').toBe(control);
  expect(control.widget, 'Control widget reference updated to widget2').toBe(widget2);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - onRemove clears widget _container', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'mapbox-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  expect(widget.props._container, '_container is set after addControl').toBeTruthy();

  map.removeControl(overlay);
  expect(widget.props._container, '_container is cleared after removeControl').toBeFalsy();
});

test('MapboxOverlay#widgets - map removal cleans up later controls', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'mapbox-widget', viewId: 'mapbox', placement: 'top-right'});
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
  map.remove();

  expect(laterControlRemoveCount, 'Later control is removed exactly once').toBe(1);
  expect(widget.props._container, 'Widget _container is cleared').toBeFalsy();
  expect(overlay._widgetControls.length, 'Widget controls are cleaned up').toBe(0);
  expect(overlay._deck, 'Deck instance is finalized').toBeFalsy();
});

test('MapboxOverlay#widgets - getDefaultPosition maps placement correctly', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const topRight = new TestWidget({id: 'w1', viewId: 'mapbox', placement: 'top-right'});
  const bottomLeft = new TestWidget({id: 'w2', viewId: 'mapbox', placement: 'bottom-left'});
  const fillWidget = new TestWidget({id: 'w3', viewId: 'mapbox', placement: 'fill'});

  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [topRight, bottomLeft, fillWidget]
  });

  map.addControl(overlay);
  expect(overlay._widgetControls.length).toBe(3);

  // Check that mock map recorded the correct positions
  const controlEntries = map._controls.filter(
    c => c.control !== overlay // exclude the overlay itself
  );
  const positions = controlEntries.map(c => c.position);
  expect(positions, 'Positions match widget placements').toEqual([
    'top-right',
    'bottom-left',
    'top-left' // 'fill' falls back to 'top-left'
  ]);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - null widgets in array are filtered', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'valid-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [null as any, widget, undefined as any]
  });

  map.addControl(overlay);

  expect(overlay._deck, 'Deck instance is created').toBeTruthy();
  expect(overlay._widgetControls.length, 'Only valid mapbox widget creates a control').toBe(1);
  expect(widget.props._container, 'Valid widget _container is set').toBeTruthy();

  map.removeControl(overlay);
});

// Edge case tests for widget control lifecycle

// Test widget that tracks lifecycle calls
class LifecycleTestWidget extends Widget<{placement?: WidgetPlacement; viewId?: string | null}> {
  static defaultProps = {
    ...Widget.defaultProps,
    id: 'lifecycle-widget',
    placement: 'top-left' as WidgetPlacement
  };

  placement: WidgetPlacement = 'top-left';
  className = 'deck-lifecycle-widget';
  onAddCalls = 0;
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

test('MapboxOverlay#widgets - widget rootElement is inside control container', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'dom-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  await sleep(0);

  const control = overlay._widgetControls[0];
  const container = widget.props._container;
  expect(container, 'Container is set').toBeTruthy();
  expect(container.className, 'Container has deck-widget-ctrl class').toContain('deck-widget-ctrl');

  // The widget's rootElement should be a child of the control's container
  expect(widget.rootElement, 'Widget rootElement is created').toBeTruthy();
  expect(
    widget.rootElement!.parentElement,
    'Widget rootElement is appended to control container'
  ).toBe(container);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - widget onAdd/onRemove lifecycle called', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new LifecycleTestWidget({
    id: 'lifecycle-widget',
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
  expect(widget.onAddCalls, 'Widget onAdd is called once').toBe(1);
  expect(widget.onRemoveCalls, 'Widget onRemove is not called yet').toBe(0);

  map.removeControl(overlay);
  expect(widget.onAddCalls, 'Widget onAdd still called once').toBe(1);
  expect(widget.onRemoveCalls, 'Widget onRemove is called once on removal').toBe(1);
});

test('MapboxOverlay#widgets - onRemove called when widget removed via setProps', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new LifecycleTestWidget({
    id: 'removal-widget',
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
  expect(widget.onAddCalls, 'Widget onAdd is called').toBe(1);

  // Remove widget via setProps
  overlay.setProps({widgets: []});
  expect(overlay._widgetControls.length, 'Widget controls cleared').toBe(0);
  expect(widget.onRemoveCalls, 'Widget onRemove is called when removed via setProps').toBe(1);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - viewId change from mapbox to null removes control', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget1 = new TestWidget({id: 'change-view', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1]
  });

  map.addControl(overlay);
  expect(overlay._widgetControls.length, 'Initial control created').toBe(1);
  const originalControl = overlay._widgetControls[0];
  expect(map.hasControl(originalControl), 'Control is on map').toBeTruthy();

  // Change viewId from 'mapbox' to null (new instance, same id)
  const widget2 = new TestWidget({id: 'change-view', viewId: null, placement: 'top-right'});
  overlay.setProps({widgets: [widget2]});

  expect(overlay._widgetControls.length, 'Control removed for non-mapbox widget').toBe(0);
  expect(map.hasControl(originalControl), 'Old control removed from map').toBeFalsy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - viewId change from null to mapbox creates control', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget1 = new TestWidget({id: 'to-mapbox', viewId: null, placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1]
  });

  map.addControl(overlay);
  expect(overlay._widgetControls.length, 'No control for non-mapbox widget').toBe(0);

  // Change viewId from null to 'mapbox' (new instance, same id)
  const widget2 = new TestWidget({id: 'to-mapbox', viewId: 'mapbox', placement: 'top-right'});
  overlay.setProps({widgets: [widget2]});

  expect(overlay._widgetControls.length, 'Control created for mapbox widget').toBe(1);
  expect(widget2.props._container, 'New widget _container is set').toBeTruthy();
  expect(map.hasControl(overlay._widgetControls[0]), 'New control added to map').toBeTruthy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - setProps before addControl defers widget processing', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'deferred-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()]
  });

  // Call setProps before addControl - should not process widgets (no map yet)
  overlay.setProps({widgets: [widget]});
  expect(overlay._widgetControls.length, 'No controls before addControl').toBe(0);

  // Now addControl - should process widgets
  map.addControl(overlay);
  expect(overlay._widgetControls.length, 'Controls created on addControl').toBe(1);
  expect(widget.props._container, 'Widget _container is set on addControl').toBeTruthy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - re-add overlay after removal recreates controls', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'readd-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  // First add
  map.addControl(overlay);
  expect(overlay._widgetControls.length, 'Controls created on first add').toBe(1);
  const firstControl = overlay._widgetControls[0];

  // Remove
  map.removeControl(overlay);
  expect(overlay._widgetControls.length, 'Controls cleared on remove').toBe(0);

  // Re-add
  map.addControl(overlay);
  expect(overlay._widgetControls.length, 'Controls recreated on re-add').toBe(1);
  expect(overlay._widgetControls[0], 'New control instance').not.toBe(firstControl);
  expect(widget.props._container, 'Widget _container is set on re-add').toBeTruthy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - finalize removes controls and deck', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'finalize-widget', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  const control = overlay._widgetControls[0];
  expect(map.hasControl(control), 'Control is on map').toBeTruthy();

  overlay.finalize();
  expect(overlay._deck, 'Deck is finalized').toBeFalsy();
  expect(overlay._widgetControls.length, 'Widget controls cleared').toBe(0);
  expect(map.hasControl(control), 'Control removed from map').toBeFalsy();
});

test('MapboxOverlay#widgets - widget removed then re-added creates new control', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget1 = new TestWidget({id: 'readd-ctrl', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1]
  });

  map.addControl(overlay);
  expect(overlay._widgetControls.length, 'Initial control').toBe(1);

  // Remove widget
  overlay.setProps({widgets: []});
  expect(overlay._widgetControls.length, 'Controls cleared').toBe(0);

  // Re-add widget with same id
  const widget2 = new TestWidget({id: 'readd-ctrl', viewId: 'mapbox', placement: 'top-right'});
  overlay.setProps({widgets: [widget2]});
  expect(overlay._widgetControls.length, 'New control created').toBe(1);
  expect(widget2.props._container, 'New widget _container set').toBeTruthy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - map.remove() calls widget onRemove', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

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

  map.addControl(overlay);
  await sleep(0);
  expect(widget.onAddCalls, 'Widget onAdd called').toBe(1);

  map.remove();
  expect(widget.onAddCalls, 'Widget onAdd still once').toBe(1);
  expect(widget.onRemoveCalls, 'Widget onRemove called on map.remove()').toBe(1);
  expect(overlay._widgetControls.length, 'Widget controls cleared').toBe(0);
  expect(overlay._deck, 'Deck is finalized').toBeFalsy();
});

test('MapboxOverlay#widgets - container is an HTMLDivElement', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'container-type', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  expect(widget.props._container, 'Container is set').toBeTruthy();
  expect(widget.props._container, 'Container is an HTMLDivElement').toBeInstanceOf(HTMLDivElement);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - all widgets passed to Deck including mapbox ones', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const regular = new TestWidget({id: 'reg', placement: 'top-left'});
  const mapbox1 = new TestWidget({id: 'mb1', viewId: 'mapbox', placement: 'top-right'});
  const mapbox2 = new TestWidget({id: 'mb2', viewId: 'mapbox', placement: 'bottom-left'});

  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [regular, mapbox1, mapbox2]
  });

  map.addControl(overlay);

  // All widgets should be in deck.props.widgets so they receive events
  const deckWidgets = overlay._deck.props.widgets;
  expect(deckWidgets.length, 'All 3 widgets passed to Deck').toBe(3);
  expect(deckWidgets.includes(regular), 'Regular widget in Deck').toBeTruthy();
  expect(deckWidgets.includes(mapbox1), 'Mapbox widget1 in Deck').toBeTruthy();
  expect(deckWidgets.includes(mapbox2), 'Mapbox widget2 in Deck').toBeTruthy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - duplicate widget ids create orphaned controls', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  // Two widgets with the same id - this is a user error but should not crash
  const widget1 = new TestWidget({id: 'dup-id', viewId: 'mapbox', placement: 'top-right'});
  const widget2 = new TestWidget({id: 'dup-id', viewId: 'mapbox', placement: 'top-right'});

  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1, widget2]
  });

  map.addControl(overlay);

  // Both controls are created and added to the map
  expect(overlay._widgetControls.length, 'Both controls created').toBe(2);
  expect(map.hasControl(overlay._widgetControls[0]), 'First control on map').toBeTruthy();
  expect(map.hasControl(overlay._widgetControls[1]), 'Second control on map').toBeTruthy();

  // Both widgets should have _container set
  expect(widget1.props._container, 'Widget1 _container set').toBeTruthy();
  expect(widget2.props._container, 'Widget2 _container set').toBeTruthy();
  expect(
    widget1.props._container !== widget2.props._container,
    'Different containers for duplicate ids'
  ).toBeTruthy();

  // Clean up should remove both
  map.removeControl(overlay);
  expect(overlay._widgetControls.length, 'All controls cleaned up').toBe(0);
});

test('MapboxOverlay#widgets - setProps with same widget instances is safe', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'same-instance', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  await sleep(0);
  expect(overlay._widgetControls.length, 'Initial control').toBe(1);
  const originalControl = overlay._widgetControls[0];
  const originalContainer = widget.props._container;

  // Call setProps multiple times with the same widget instance
  overlay.setProps({widgets: [widget]});
  overlay.setProps({widgets: [widget]});
  overlay.setProps({widgets: [widget]});

  expect(overlay._widgetControls.length, 'Still one control').toBe(1);
  expect(overlay._widgetControls[0], 'Same control preserved').toBe(originalControl);
  expect(widget.props._container, 'Same container preserved').toBe(originalContainer);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - interleaved widget lifecycle', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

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
  expect(widget.onAddCalls, 'Widget onAdd called in interleaved mode').toBe(1);

  map.removeControl(overlay);
  expect(widget.onRemoveCalls, 'Widget onRemove called in interleaved mode').toBe(1);
  expect(overlay._widgetControls.length, 'Controls cleaned up').toBe(0);
});

// Fill widget tests - these widgets use placement: 'fill' and need to span the full map

test('MapboxOverlay#widgets - fill widget uses map container, not control div', () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'fill-widget', viewId: 'mapbox', placement: 'fill'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);

  expect(overlay._widgetControls.length, 'Control is created').toBe(1);
  const control = overlay._widgetControls[0];

  // The control div should be hidden (has deck-widget-ctrl-fill class)
  expect(
    control['_container']?.classList.contains('deck-widget-ctrl-fill'),
    'Control div has fill class'
  ).toBeTruthy();

  // The widget's _container is a map-sized wrapper in the map container, not the control div
  const fillContainer = widget.props._container as HTMLDivElement;
  expect(fillContainer.parentElement, 'Fill container is in the map container').toBe(
    map.getContainer()
  );
  expect(fillContainer.style.pointerEvents, 'Fill container lets the map get input').toBe('none');
  expect(
    widget.props._container !== control['_container'],
    'Widget _container is not the control div'
  ).toBeTruthy();

  map.removeControl(overlay);
  expect(widget.props._container, 'Widget _container cleared on remove').toBeFalsy();
});

test('MapboxOverlay#widgets - fill widget rootElement is in map container', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget = new TestWidget({id: 'fill-dom', viewId: 'mapbox', placement: 'fill'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  await sleep(0);

  // Widget rootElement should be in the fill container, a child of the map container
  expect(widget.rootElement, 'Widget rootElement is created').toBeTruthy();
  expect(
    widget.rootElement!.parentElement!.parentElement,
    'Widget rootElement is in map container'
  ).toBe(map.getContainer());

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - fill widget stays under the map controls', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });
  // Like Mapbox, hold the control corners (z-index 2) in a control container
  const controlContainer = document.createElement('div');
  controlContainer.className = 'mapboxgl-control-container';
  map.getContainer().append(controlContainer);

  const widget = new TestWidget({id: 'fill-order', viewId: 'mapbox', placement: 'fill'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget]
  });

  map.addControl(overlay);
  await sleep(0);

  const fillContainer = widget.props._container as HTMLDivElement;
  expect(
    fillContainer.nextElementSibling,
    'Fill container comes before the controls, so they draw on top'
  ).toBe(controlContainer);

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - fill and corner widgets coexist', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const fillWidget = new TestWidget({id: 'fill', viewId: 'mapbox', placement: 'fill'});
  const cornerWidget = new TestWidget({id: 'corner', viewId: 'mapbox', placement: 'top-right'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [fillWidget, cornerWidget]
  });

  map.addControl(overlay);
  await sleep(0);

  expect(overlay._widgetControls.length, 'Two controls created').toBe(2);

  const fillControl = overlay._widgetControls[0];
  const cornerControl = overlay._widgetControls[1];

  // Fill widget uses map container
  expect(
    (fillWidget.props._container as HTMLDivElement).parentElement,
    'Fill widget uses map container'
  ).toBe(map.getContainer());
  expect(
    fillControl['_container'].classList.contains('deck-widget-ctrl-fill'),
    'Fill control div is hidden'
  ).toBeTruthy();

  // Corner widget uses its own control div (not hidden)
  expect(
    cornerControl['_container'].classList.contains('deck-widget-ctrl-fill'),
    'Corner control is not hidden'
  ).toBeFalsy();
  expect(cornerWidget.props._container, 'Corner widget uses its control div').toBe(
    cornerControl['_container']
  );

  // Both root elements exist
  expect(fillWidget.rootElement, 'Fill widget rootElement exists').toBeTruthy();
  expect(cornerWidget.rootElement, 'Corner widget rootElement exists').toBeTruthy();

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - fill widget container preserved on setProps', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget1 = new TestWidget({id: 'fill-preserve', viewId: 'mapbox', placement: 'fill'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1]
  });

  map.addControl(overlay);
  await sleep(0);
  expect(overlay._widgetControls.length, 'Initial control').toBe(1);
  const originalControl = overlay._widgetControls[0];
  const originalContainer = widget1.props._container;

  // New instance, same id and placement
  const widget2 = new TestWidget({id: 'fill-preserve', viewId: 'mapbox', placement: 'fill'});
  overlay.setProps({widgets: [widget2]});

  expect(overlay._widgetControls.length, 'Still one control').toBe(1);
  expect(overlay._widgetControls[0], 'Same control preserved').toBe(originalControl);
  expect(widget2.props._container, 'Fill container preserved').toBe(originalContainer);
  expect(
    (widget2.props._container as HTMLDivElement).parentElement,
    'Still in the map container'
  ).toBe(map.getContainer());

  map.removeControl(overlay);
});

test('MapboxOverlay#widgets - changing placement from fill to corner recreates control', async () => {
  const map = new MockMapboxMap({
    center: {lng: -122.45, lat: 37.78},
    zoom: 14
  });

  const widget1 = new TestWidget({id: 'change-fill', viewId: 'mapbox', placement: 'fill'});
  const overlay = new MapboxOverlay({
    device: overlaidTestDevice,
    layers: [new ScatterplotLayer()],
    widgets: [widget1]
  });

  map.addControl(overlay);
  await sleep(0);
  expect(
    (widget1.props._container as HTMLDivElement).parentElement,
    'Fill widget uses map container'
  ).toBe(map.getContainer());

  // Change to corner placement
  const widget2 = new TestWidget({id: 'change-fill', viewId: 'mapbox', placement: 'top-right'});
  overlay.setProps({widgets: [widget2]});

  expect(overlay._widgetControls.length, 'Still one control').toBe(1);
  expect(
    widget2.props._container !== map.getContainer(),
    'Corner widget does not use map container'
  ).toBeTruthy();
  expect(
    widget2.props._container?.classList.contains('deck-widget-ctrl'),
    'Corner widget uses control div'
  ).toBeTruthy();

  map.removeControl(overlay);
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
