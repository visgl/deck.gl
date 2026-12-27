// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {Deck, Layer, log, MapView, WebMercatorViewport, _getDeviceProps} from '@deck.gl/core';
import {TileLayer} from '@deck.gl/geo-layers';
import type {WidgetManager} from '../../../../modules/core/src/lib/widget-manager';
import RedrawScope from '../../../../modules/core/src/lib/redraw-scope';
import DeckGL from '../../../../modules/core/src/scripting/deckgl';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {ScatterplotLayer} from '@deck.gl/layers';
import {FullscreenWidget} from '@deck.gl/widgets';
import {device} from '@deck.gl/test-utils/vitest';
import type {CanvasContext, CanvasContextProps, PresentationContext} from '@luma.gl/core';
import {Device, luma} from '@luma.gl/core';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {sleep} from './async-iterator-test-utils';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
}

function createPickingInfo(props = {}) {
  return {
    x: 0,
    y: 0,
    coordinate: [0, 0],
    layer: null,
    viewport: null,
    ...props
  };
}

function createPointPickResult(props = {}) {
  return {
    result: [createPickingInfo(props)],
    emptyInfo: createPickingInfo()
  };
}

function createMockCanvasContext(props: Partial<CanvasContext> = {}): CanvasContext {
  const canvasContext = device.getDefaultCanvasContext();
  return {
    canvas: canvasContext.canvas,
    getCSSSize: canvasContext.getCSSSize.bind(canvasContext),
    getDrawingBufferSize: canvasContext.getDrawingBufferSize.bind(canvasContext),
    cssToDeviceRatio: canvasContext.cssToDeviceRatio.bind(canvasContext),
    cssToDevicePixels: canvasContext.cssToDevicePixels.bind(canvasContext),
    setProps: () => {},
    props: canvasContext.props as CanvasContextProps,
    ...props
  } as CanvasContext;
}

async function waitForRender(deck: Deck): Promise<void> {
  await new Promise<void>(resolve => {
    const onAfterRender = deck.props.onAfterRender;
    deck.setProps({
      onAfterRender: (...args) => {
        onAfterRender?.(...args);
        resolve();
      }
    });
  });
}

/** Release test-owned WebGL contexts before Chromium evicts the shared test device. */
function finalizeOwnedDeck(deck: Deck): void {
  const ownedDevice = deck.device;
  deck.finalize();
  ownedDevice?.loseDevice();
  ownedDevice?.destroy();
}

test.each(['resolves', 'rejects'])('Deck#finalize before device creation %s', async outcome => {
  const pendingDevice = createDeferred<Device>();
  const createDevice = vi.spyOn(luma, 'createDevice').mockReturnValueOnce(pendingDevice.promise);
  const onLoad = vi.fn();
  const onError = vi.fn();
  const deck = new Deck({width: 1, height: 1, onLoad, onError});
  createDevice.mockRestore();
  const animationLoop = deck['animationLoop']!;
  const start = vi.spyOn(animationLoop, 'start');
  try {
    deck.finalize();

    if (outcome === 'resolves') {
      pendingDevice.resolve(device);
    } else {
      pendingDevice.reject(new Error('Device creation failed'));
    }
    await sleep(0);

    expect(start).not.toHaveBeenCalled();
    expect(onLoad).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  } finally {
    animationLoop.stop();
    start.mockRestore();
  }
});

const webglTest = device.type === 'webgl' ? test : test.skip;

webglTest('Deck#creates an explicitly requested WebGL device', async () => {
  const adapters = [webgpuAdapter];
  Object.freeze(adapters);
  const deck = new Deck({
    width: 1,
    height: 1,
    deviceProps: {type: 'webgl', adapters},
    initialViewState: {longitude: 0, latitude: 0, zoom: 0}
  });
  try {
    await waitForRender(deck);
    expect(deck.device?.type).toBe('webgl');
  } finally {
    finalizeOwnedDeck(deck);
  }
});

webglTest('Deck#selects WebGL when the WebGPU adapter reports no support', async () => {
  const support = vi.spyOn(webgpuAdapter, 'isSupported').mockReturnValue(false);
  let deck: Deck | undefined;
  try {
    deck = new Deck({width: 1, height: 1, initialViewState: {longitude: 0, latitude: 0, zoom: 0}});
    await waitForRender(deck);
    expect(deck.device?.type).toBe('webgl');
  } finally {
    support.mockRestore();
    if (deck) finalizeOwnedDeck(deck);
  }
});

test('Deck#preserves a supplied canvas after WebGPU falls back to WebGL2', async context => {
  if (!navigator.gpu) return context.skip();
  const canvas = document.createElement('canvas');
  const requestAdapter = vi.spyOn(navigator.gpu, 'requestAdapter').mockResolvedValue(null);
  let deck: Deck | undefined;
  try {
    deck = new Deck({
      canvas,
      width: 1,
      height: 1,
      deviceProps: {webgl: {premultipliedAlpha: false}},
      initialViewState: {longitude: 0, latitude: 0, zoom: 0}
    });
    await waitForRender(deck);
    expect(requestAdapter).toHaveBeenCalledTimes(1);
    expect(deck.device?.type).toBe('webgl');
    expect(deck.device?.ownsHandle).toBe(false);
    const gl = canvas.getContext('webgl2')!;
    expect(gl.getContextAttributes()?.premultipliedAlpha).toBe(false);
    deck.finalize();
    deck = undefined;
    await sleep(20);
    expect(gl.isContextLost()).toBe(false);
  } finally {
    requestAdapter.mockRestore();
    deck?.finalize();
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  }
});

test.for([
  {type: undefined, expected: 'premultiplied'},
  {type: 'webgpu', expected: 'premultiplied'},
  {type: 'best-available', expected: 'premultiplied'},
  {type: 'best-available', alphaMode: 'opaque', expected: 'opaque'}
] as const)('Deck#$type selects WebGPU with $expected canvas alpha', async (options, context) => {
  if (!(await getWebGPUTestDevice())) return context.skip();
  const deck = new Deck({
    width: 1,
    height: 1,
    deviceProps: {
      type: options.type,
      createCanvasContext: 'alphaMode' in options ? {alphaMode: options.alphaMode} : {}
    },
    initialViewState: {longitude: 0, latitude: 0, zoom: 0}
  });
  try {
    await waitForRender(deck);
    expect(deck.device?.type).toBe('webgpu');
    expect(deck.device?.getDefaultCanvasContext().props.alphaMode).toBe(options.expected);
  } finally {
    const ownedDevice = deck.device;
    deck.finalize();
    ownedDevice?.destroy();
  }
});

const gpuDebugTestCases = [
  {name: 'default', props: {}, expected: false},
  {name: 'enabled', props: {debug: true}, expected: true},
  {name: 'device override off', props: {debug: true, deviceProps: {debug: false}}, expected: false},
  {name: 'device override on', props: {debug: false, deviceProps: {debug: true}}, expected: true},
  {
    name: 'device override unset',
    props: {debug: true, deviceProps: {debug: undefined}},
    expected: true
  }
];

webglTest.each(gpuDebugTestCases)('Deck#GPU debug $name', async ({props, expected}) => {
  const defaultDebug = Device.defaultProps.debug;
  let deck: Deck | undefined;
  try {
    Device.defaultProps.debug = !expected;
    deck = new Deck({
      width: 1,
      height: 1,
      viewState: {longitude: 0, latitude: 0, zoom: 0},
      ...props
    });
    await waitForRender(deck);
    expect(deck.device!.props.debug).toBe(expected);
  } finally {
    Device.defaultProps.debug = defaultDebug;
    if (deck) finalizeOwnedDeck(deck);
  }
});

test('getDeviceProps#debug for integrations that attach to a context', () => {
  expect(_getDeviceProps({debug: true}).debug).toBe(true);
  expect(_getDeviceProps({debug: false, deviceProps: {debug: true}}).debug).toBe(true);
  expect(_getDeviceProps({debug: true, deviceProps: {debug: false}}).debug).toBe(false);
  expect(_getDeviceProps()._reuseDevices).toBe(true);
});

webglTest('Deck#preserves caller WebGL context', async () => {
  const canvas = document.createElement('canvas');
  // The host, e.g. a basemap, sizes its own canvas.
  canvas.width = 200;
  canvas.height = 100;
  const gl = canvas.getContext('webgl2')!;
  const onDeviceInitialized = vi.fn();
  const deck = new Deck({
    device: webgl2Adapter.attach(gl, _getDeviceProps()),
    width: 1,
    height: 1,
    onDeviceInitialized,
    initialViewState: {longitude: 0, latitude: 0, zoom: 0}
  });
  const loseContext = gl.getExtension('WEBGL_lose_context');
  try {
    try {
      // A second overlay may attach before the first device finishes initializing.
      const sharedDevice = await webgl2Adapter.attach(gl, _getDeviceProps());
      await waitForRender(deck);
      expect(deck.device).toBe(sharedDevice);
      expect(deck.device?.type).toBe('webgl');
      expect(deck.device?.getDefaultCanvasContext().canvas).toBe(canvas);
      // Without these an interleaved basemap creates new pipelines every frame (#9971).
      expect(deck.device?.props._cacheShaders, 'attached device caches shaders').toBe(true);
      expect(deck.device?.props._cachePipelines, 'attached device caches pipelines').toBe(true);
      expect(onDeviceInitialized).toHaveBeenCalledOnce();
      expect(onDeviceInitialized.mock.calls[0][0].handle).toBe(gl);
      deck.setProps({width: 64, height: 32});
      expect(deck.getViewports()[0]).toMatchObject({width: 64, height: 32});
      // Deck draws at its own viewport size but never resizes the host's canvas or drawing buffer.
      deck.redraw('host canvas size');
      await waitForRender(deck);
      expect([canvas.width, canvas.height], 'host canvas size').toEqual([200, 100]);
      expect([gl.drawingBufferWidth, gl.drawingBufferHeight], 'host drawing buffer size').toEqual([
        200, 100
      ]);
    } finally {
      deck.finalize();
    }
    expect(gl.isContextLost()).toBe(false);
  } finally {
    loseContext?.loseContext();
  }
});

test('Deck#constructor', async () => {
  const callbacks = {
    onDeviceInitialized: 0,
    onBeforeRender: 0,
    onResize: 0,
    onLoad: 0
  };

  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      // Keep the shared canvas at its current size so initialization is the only resize.
      width: null,
      height: null,

      viewState: {
        longitude: 0,
        latitude: 0,
        zoom: 0
      },

      layers: [],

      onDeviceInitialized: () => callbacks.onDeviceInitialized++,
      onBeforeRender: () => callbacks.onBeforeRender++,
      onResize: () => callbacks.onResize++,

      onAfterRender: () => {
        try {
          expect(callbacks.onDeviceInitialized, 'onDeviceInitialized called').toBe(1);
          expect(callbacks.onLoad, 'onLoad called').toBe(1);
          expect(callbacks.onResize, 'onResize called').toBe(1);
          expect(callbacks.onBeforeRender, 'first draw').toBe(1);

          deck.finalize();
          expect(deck.layerManager, 'layerManager is finalized').toBeFalsy();
          expect(deck.viewManager, 'viewManager is finalized').toBeFalsy();
          expect(deck.deckRenderer, 'deckRenderer is finalized').toBeFalsy();
          resolve();
        } catch (error) {
          reject(error);
        }
      },

      onLoad: () => {
        try {
          callbacks.onLoad++;

          expect(deck.layerManager, 'layerManager initialized').toBeTruthy();
          expect(deck.viewManager, 'viewManager initialized').toBeTruthy();
          expect(deck.deckRenderer, 'deckRenderer initialized').toBeTruthy();
        } catch (error) {
          reject(error);
        }
      }
    });
  });

  console.log('Deck constructor did not throw');
});

test('Deck#waits for the initial device promise and ignores subsequent promises', async () => {
  const pending = createDeferred<Device>();
  const onDeviceInitialized = vi.fn();
  const deck = new Deck({width: 1, height: 1, device: pending.promise, onDeviceInitialized});
  try {
    deck.setProps({device});
    expect(deck.props.device).toBe(pending.promise);
    expect(deck.isInitialized).toBe(false);
    expect(onDeviceInitialized).not.toHaveBeenCalled();
    pending.resolve(device);
    await waitForRender(deck);
    expect(onDeviceInitialized).toHaveBeenCalledExactlyOnceWith(device);
    expect(deck.getCanvas()).toBe(device.getDefaultCanvasContext().canvas);
    deck.setProps({device: Promise.resolve(device)});
    await sleep(0);
    expect(onDeviceInitialized).toHaveBeenCalledOnce();
  } finally {
    deck.finalize();
  }
});

test('Deck#validates a promised device for multi-canvas rendering', async () => {
  const onError = vi.fn();
  const invalid = {canvasContext: {}, getDefaultCanvasContext: () => ({offscreenCanvas: null})};
  const deck = new Deck({
    _canvases: [],
    device: Promise.resolve(invalid as unknown as Device),
    onError
  });
  try {
    await sleep(0);
    expect(onError).toHaveBeenCalledOnce();
    expect(deck.isInitialized).toBe(false);
  } finally {
    deck.finalize();
  }
});

test('Deck#reports a rejected device promise once', async () => {
  const error = new Error('Device unavailable');
  const onError = vi.fn();
  const deck = new Deck({device: Promise.reject(error), onError});
  try {
    await sleep(0);
    expect(onError).toHaveBeenCalledExactlyOnceWith(error);
    expect(deck.isInitialized).toBe(false);
  } finally {
    deck.finalize();
  }
});

test('Deck#ignores a device that resolves after finalization', async () => {
  const pending = createDeferred<Device>();
  const deck = new Deck({device: pending.promise});
  deck.finalize();
  pending.resolve(device);
  await sleep(0);
  expect(deck.isInitialized).toBe(false);
  expect(deck.getCanvas()).toBeNull();
});

test('Deck#setProps keeps the original device, canvas and managers', async () => {
  const deck = new Deck({width: 1, height: 1, device});
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  try {
    await waitForRender(deck);
    const canvas = deck.getCanvas();
    const manager = deck.layerManager;
    const other = {id: 'another-device'} as Device;
    // Resending the device Deck already has is not a switch.
    deck.setProps({device});
    expect(warn).not.toHaveBeenCalled();
    deck.setProps({device: other, pickingRadius: 7});
    expect(warn, 'warns that the device cannot change').toHaveBeenCalledOnce();
    expect(deck.props.pickingRadius).toBe(7);
    expect(deck.props.device).toBe(device);
    expect(deck.device).toBe(device);
    expect(deck.getCanvas()).toBe(canvas);
    expect(deck.layerManager).toBe(manager);
  } finally {
    warn.mockRestore();
    deck.finalize();
  }
});

test('Deck wires mjolnir requireFailure between recognizers', async () => {
  // Regression guard: deck.gl previously emitted `requestFailure` instead of
  // `requireFailure`, which mjolnir silently dropped — so pinch/pan/click no
  // longer waited for their blocking recognizer to fail.
  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,
      viewState: {longitude: 0, latitude: 0, zoom: 0},
      layers: [],
      controller: true,
      onLoad: () => {
        try {
          const recognizers = (deck as any).eventManager?.manager?.recognizers ?? [];
          const requiredFailures = (event: string): string[] =>
            (recognizers.find(r => r.options.event === event)?.requireFail ?? []).map(
              (r: any) => r.options.event
            );

          expect(requiredFailures('pinch'), 'pinch waits for multipan').toContain('multipan');
          expect(requiredFailures('pan'), 'pan waits for multipan').toContain('multipan');
          expect(requiredFailures('click'), 'click waits for dblclick').toContain('dblclick');

          const multipan = recognizers.find(r => r.options.event === 'multipan');
          const pinch = recognizers.find(r => r.options.event === 'pinch');
          expect(multipan.options.direction, 'multipan accepts movement in any direction').toBe(15);
          expect(multipan.options.trackpad, 'multipan recognizes trackpad swipes').toBe(true);
          expect(pinch.options.trackpad, 'pinch recognizes trackpad pinch').toBe(true);

          deck.finalize();
          resolve();
        } catch (error) {
          reject(error);
        }
      }
    });
  });
});

test('Deck#getEventManager resolves the default manager for views', async () => {
  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,
      views: [new MapView({id: 'main'}), new MapView({id: 'overlay', canvasId: 'overlay'})],
      viewState: {
        main: {longitude: 0, latitude: 0, zoom: 0},
        overlay: {longitude: 0, latitude: 0, zoom: 0}
      },
      layers: [],
      onLoad: () => {
        try {
          const eventManager = (deck as any).eventManager;
          const destroyEventManager = vi.spyOn(eventManager, 'destroy');
          expect(deck.getEventManager()).toBe(eventManager);
          expect(deck.getEventManager('main')).toBe(eventManager);
          expect(deck.getEventManager('overlay')).toBe(eventManager);
          expect(Object.keys((deck as any).eventManagers)).toEqual(['default-canvas']);

          deck.setProps({width: 2});
          expect(
            deck.getEventManager(),
            'ordinary updates preserve the single-canvas manager'
          ).toBe(eventManager);
          expect(
            destroyEventManager,
            'ordinary updates do not destroy existing listeners'
          ).not.toHaveBeenCalled();

          deck.finalize();
          expect(
            destroyEventManager,
            'finalization releases the single-canvas manager'
          ).toHaveBeenCalledTimes(1);
          resolve();
        } catch (error) {
          reject(error);
        }
      }
    });
  });
});

test('Deck#abort', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    onError: err => {
      expect(err, 'Deck encounters error').toBeFalsy();
    }
  });

  deck.finalize();

  await sleep(50);

  console.log('Deck initialization aborted');
});

test('Deck#canvas context resize drives Deck dimensions', async () => {
  const resizeEvents: Array<{
    dimensions: {width: number; height: number};
    canvasContext?: CanvasContext;
  }> = [];
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    layers: [],
    onResize: (dimensions, canvasContext) => resizeEvents.push({dimensions, canvasContext})
  });

  await waitForRender(deck);

  const nextSize: [number, number] = [17, 19];
  const canvasContext = createMockCanvasContext({getCSSSize: () => nextSize});

  try {
    resizeEvents.length = 0;

    // Call the internal resize hook directly so the test verifies Deck's reaction to luma state.
    // @ts-expect-error testing private resize hook
    deck._onCanvasContextResize(canvasContext);

    expect(deck.width, 'Deck width comes from canvas context CSS size').toBe(nextSize[0]);
    expect(deck.height, 'Deck height comes from canvas context CSS size').toBe(nextSize[1]);
    expect(resizeEvents[0]?.dimensions, 'Deck onResize fires from canvas context resize').toEqual({
      width: nextSize[0],
      height: nextSize[1]
    });
    expect(resizeEvents[0]?.canvasContext, 'Deck onResize receives canvas context').toBe(
      canvasContext
    );
    expect(deck.needsRedraw(), 'resize invalidates redraw').toBeTruthy();
  } finally {
    deck.finalize();
  }
});

webglTest('Deck#reattached context syncs a drawing buffer resized while detached', async () => {
  // A map with `reuseMaps` keeps its context between mounts. If its canvas is resized while no
  // overlay is attached, the next Deck must not keep the stale drawing buffer size (#10688).
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const gl = canvas.getContext('webgl2');
  expect(gl, 'WebGL2 context is created').toBeTruthy();
  // Attaching again returns the device already on the context.
  const getProps = () => ({
    device: webgl2Adapter.attach(gl!, _getDeviceProps()),
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    layers: []
  });

  const firstDeck = new Deck(getProps());
  await waitForRender(firstDeck);
  const attachedDevice = firstDeck.device!;
  firstDeck.finalize();

  // The map resizes its canvas while no Deck is attached.
  canvas.width = 37;
  canvas.height = 41;
  attachedDevice.props.onResize?.(attachedDevice.getDefaultCanvasContext(), {
    oldPixelSize: [1, 1]
  });

  const deck = new Deck(getProps());
  try {
    await waitForRender(deck);
    expect(
      deck.device!.getDefaultCanvasContext().getDrawingBufferSize(),
      'drawing buffer matches the canvas'
    ).toEqual([37, 41]);
  } finally {
    finalizeOwnedDeck(deck);
  }
});

webglTest('Deck#attached context keeps a canvas resized before the resize event', async () => {
  // The map can resize its canvas after the overlay attaches and draw before the resize event
  // reaches Deck. Deck must draw at the new size rather than write its stale size back.
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const gl = canvas.getContext('webgl2');
  expect(gl, 'WebGL2 context is created').toBeTruthy();

  const deck = new Deck({
    device: webgl2Adapter.attach(gl!, _getDeviceProps()),
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    layers: []
  });
  try {
    await waitForRender(deck);
    canvas.width = 37;
    canvas.height = 41;
    deck._drawLayers('test');
    expect([canvas.width, canvas.height], 'canvas keeps the size its owner set').toEqual([37, 41]);
    expect(
      deck.device!.getDefaultCanvasContext().getDrawingBufferSize(),
      'drawing buffer matches the canvas'
    ).toEqual([37, 41]);
  } finally {
    finalizeOwnedDeck(deck);
  }
});

webglTest('Deck#attached gl resize follows the external canvas drawing buffer', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const gl = canvas.getContext('webgl2');
  expect(gl, 'WebGL2 context is created').toBeTruthy();

  const resizeEvents: Array<{
    dimensions: {width: number; height: number};
    canvasContext?: CanvasContext;
  }> = [];
  const deck = new Deck({
    device: webgl2Adapter.attach(gl!, _getDeviceProps()),
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    layers: [],
    onResize: (dimensions, canvasContext) => resizeEvents.push({dimensions, canvasContext})
  });

  await waitForRender(deck);

  const canvasContext = deck.device!.getDefaultCanvasContext();

  try {
    canvas.width = 37;
    canvas.height = 41;
    resizeEvents.length = 0;

    deck.device!.props.onResize?.(canvasContext, {oldPixelSize: [1, 1]});

    expect(canvasContext.getDrawingBufferSize(), 'drawing buffer tracks external canvas').toEqual([
      37, 41
    ]);
    expect(resizeEvents, 'Deck onResize only fires when CSS size changes').toEqual([]);
    expect(deck.needsRedraw(), 'drawing buffer resize invalidates redraw').toBeTruthy();
  } finally {
    deck.finalize();
  }
});

test('Deck#useDevicePixels forwards to canvas context', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    layers: []
  });

  await waitForRender(deck);

  let useDevicePixels: boolean | number | undefined;
  const canvasContext = createMockCanvasContext({
    setProps: (props: CanvasContextProps) => {
      useDevicePixels = props.useDevicePixels;
    }
  });

  try {
    // @ts-expect-error testing private canvas context setter
    deck._setCanvasContext(canvasContext);

    // Deck.setProps should only forward the preference into luma's canvas context.
    deck.setProps({useDevicePixels: false});
    expect(useDevicePixels, 'canvas context useDevicePixels updated').toBe(false);

    // Numeric overrides should flow through unchanged so luma can size the drawing buffer.
    deck.setProps({useDevicePixels: 2});
    expect(useDevicePixels, 'numeric DPR override is forwarded').toBe(2);

    // Explicitly undefined resets the canvas context to the default.
    deck.setProps({useDevicePixels: undefined});
    expect(useDevicePixels, 'undefined resets to default').toBe(true);
  } finally {
    deck.finalize();
  }
});

test('Deck#provided device resize callback drives Deck dimensions', async () => {
  const originalOnResize = device.props.onResize;
  let lowerLevelOnResizeCalls = 0;
  device.props.onResize = () => lowerLevelOnResizeCalls++;

  const resizeEvents: Array<{
    dimensions: {width: number; height: number};
    canvasContext?: CanvasContext;
  }> = [];
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    layers: [],
    onResize: (dimensions, canvasContext) => resizeEvents.push({dimensions, canvasContext})
  });

  await waitForRender(deck);

  const nextSize: [number, number] = [23, 29];
  const canvasContext = createMockCanvasContext({getCSSSize: () => nextSize});

  try {
    // @ts-expect-error testing private canvas context setter
    deck._setCanvasContext(canvasContext);
    resizeEvents.length = 0;
    lowerLevelOnResizeCalls = 0;

    deck.device!.props.onResize?.(canvasContext, {oldPixelSize: [1, 1]});

    expect(deck.width, 'Deck width is refreshed from provided device resize').toBe(nextSize[0]);
    expect(deck.height, 'Deck height is refreshed from provided device resize').toBe(nextSize[1]);
    expect(resizeEvents[0]?.dimensions, 'Deck onResize fires from provided device resize').toEqual({
      width: nextSize[0],
      height: nextSize[1]
    });
    expect(resizeEvents[0]?.canvasContext, 'Deck onResize receives canvas context').toBe(
      canvasContext
    );
    expect(
      lowerLevelOnResizeCalls,
      'Deck owns the lower-level luma onResize callback while active'
    ).toBe(0);
  } finally {
    deck.finalize();
    device.props.onResize = originalOnResize;
  }
});

test('Deck#no views', async () => {
  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,

      viewState: {longitude: 0, latitude: 0, zoom: 0},
      views: [],
      layers: [],

      onAfterRender: () => {
        try {
          expect(deck.deckRenderer.renderCount, 'DeckRenderer did not render').toBe(0);
          deck.finalize();
          resolve();
        } catch (error) {
          reject(error);
        }
      }
    });
  });

  console.log('Deck constructor did not throw');
});

webglTest('Deck#rendering, picking, logging', async () => {
  // Test logging functionalities
  log.priority = 4;

  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,

      viewState: {
        longitude: 0,
        latitude: 0,
        zoom: 12
      },

      layers: [
        new ScatterplotLayer({
          data: [{position: [0, 0]}, {position: [0, 0]}],
          radiusMinPixels: 100,
          pickable: true
        })
      ],

      onAfterRender: () => {
        try {
          const info = deck.pickObject({x: 0, y: 0});
          expect(info && info.index, 'Picked object').toBe(1);

          let infos = deck.pickMultipleObjects({x: 0, y: 0});
          expect(infos.length, 'Picked multiple objects').toBe(2);

          infos = deck.pickObjects({x: 0, y: 0, width: 1, height: 1});
          expect(infos.length, 'Picked objects').toBe(1);

          deck.finalize();
          log.priority = 0;
          resolve();
        } catch (error) {
          log.priority = 0;
          reject(error);
        }
      }
    });
  });
});

webglTest('Deck#multi-canvas presentation', async () => {
  const parent = document.createElement('div');
  document.body.appendChild(parent);

  const eventRootA = document.createElement('div');
  eventRootA.className = 'deck-events-root';
  parent.appendChild(eventRootA);
  const canvasA = document.createElement('canvas');
  canvasA.id = 'deck-test-canvas-a';
  canvasA.width = 64;
  canvasA.height = 64;
  canvasA.getBoundingClientRect = () => ({left: 10, top: 20}) as DOMRect;
  eventRootA.appendChild(canvasA);

  const eventRootB = document.createElement('div');
  eventRootB.className = 'deck-events-root';
  parent.appendChild(eventRootB);
  const canvasB = document.createElement('canvas');
  canvasB.id = 'deck-test-canvas-b';
  canvasB.width = 32;
  canvasB.height = 48;
  parent.getBoundingClientRect = () => ({left: 10, top: 20}) as DOMRect;
  canvasB.getBoundingClientRect = () => ({left: 310, top: 220}) as DOMRect;
  eventRootB.appendChild(canvasB);

  const leftWidget = new FullscreenWidget({id: 'left-fullscreen', viewId: 'left'});
  const rightWidget = new FullscreenWidget({id: 'right-fullscreen', viewId: 'right'});

  const deck = new Deck({
    parent,
    width: 64,
    height: 64,
    _canvases: [canvasA, canvasB],
    initialViewState: {
      left: {longitude: 0, latitude: 0, zoom: 1},
      right: {longitude: 10, latitude: 10, zoom: 1}
    },
    views: [new MapView({id: 'left'}), new MapView({id: 'right', canvasId: 'deck-test-canvas-b'})],
    layers: [],
    widgets: [leftWidget, rightWidget]
  });

  await waitForRender(deck);

  expect(deck.getCanvas()).toBe(canvasA);
  // @ts-expect-error testing private state
  expect(Object.keys(deck._canvasManager.targets)).toEqual([
    'deck-test-canvas-a',
    'deck-test-canvas-b'
  ]);
  // @ts-expect-error testing private state
  expect(deck.eventManagers['deck-test-canvas-a'].getElement()).toBe(eventRootA);
  // @ts-expect-error testing private state
  expect(deck.eventManagers['deck-test-canvas-b'].getElement()).toBe(eventRootB);
  expect(deck.getEventManager('left')?.getElement()).toBe(eventRootA);
  expect(deck.getEventManager('right')?.getElement()).toBe(eventRootB);
  // @ts-expect-error testing private state
  expect(deck.getCanvasContext('left')).toBe(
    deck._canvasManager.targets['deck-test-canvas-a'].presentationContext
  );
  // @ts-expect-error testing private state
  expect(deck.getCanvasContext('right')).toBe(
    deck._canvasManager.targets['deck-test-canvas-b'].presentationContext
  );
  expect(deck.getViewports({x: 0, y: 0, canvasId: 'deck-test-canvas-a'}).map(v => v.id)).toEqual([
    'left'
  ]);
  expect(deck.getViewports({x: 0, y: 0, canvasId: 'deck-test-canvas-b'}).map(v => v.id)).toEqual([
    'right'
  ]);
  const rightViewport = deck.getViewports().find(viewport => viewport.id === 'right');
  expect(rightWidget.widgetManager?.getCanvasBounds(rightViewport)).toEqual({
    x: 300,
    y: 200,
    width: 32,
    height: 48
  });

  const leftWidgetContainer = leftWidget.rootElement?.parentElement?.parentElement;
  const rightWidgetContainer = rightWidget.rootElement?.parentElement?.parentElement;
  expect(parent.contains(leftWidget.rootElement), 'left widget stays under the shared root').toBe(
    true
  );
  expect(parent.contains(rightWidget.rootElement), 'right widget stays under the shared root').toBe(
    true
  );
  expect(leftWidgetContainer?.style.left, 'left widget uses its canvas offset').toBe('0px');
  expect(leftWidgetContainer?.style.top, 'left widget uses its canvas offset').toBe('0px');
  expect(rightWidgetContainer?.style.left, 'right widget uses its canvas offset').toBe('300px');
  expect(rightWidgetContainer?.style.top, 'right widget uses its canvas offset').toBe('200px');
  expect(rightWidgetContainer?.style.width, 'right widget uses its viewport width').toBe('32px');
  expect(rightWidgetContainer?.style.height, 'right widget uses its viewport height').toBe('48px');

  // @ts-expect-error testing private state
  const eventManagers = deck.eventManagers;
  const viewports = deck.getViewports();
  deck.setProps({_canvases: [canvasA, canvasB]});
  // @ts-expect-error testing private state
  expect(deck.eventManagers).toBe(eventManagers);
  expect(deck.getViewports()).toBe(viewports);

  // @ts-expect-error testing private state
  const rightCanvasContext = deck._canvasManager.targets['deck-test-canvas-b'].presentationContext;
  const originalGetCSSSize = rightCanvasContext.getCSSSize.bind(rightCanvasContext);
  rightCanvasContext.getCSSSize = () => [80, 96];
  deck.device!.props.onResize?.(rightCanvasContext, {oldPixelSize: [32, 48]});
  expect(deck.width, 'secondary canvas resize preserves the default canvas width').toBe(64);
  expect(
    deck.getViewports().find(viewport => viewport.id === 'right')?.width,
    'secondary canvas resize rebuilds its viewport from the context CSS size'
  ).toBe(80);
  rightCanvasContext.getCSSSize = originalGetCSSSize;

  finalizeOwnedDeck(deck);
  parent.remove();
});

webglTest('Deck#multi-canvas recreates device-bound targets', async () => {
  const canvas = document.createElement('canvas');
  canvas.id = 'deck-test-device-canvas';
  canvas.width = 64;
  canvas.height = 64;
  document.body.appendChild(canvas);

  const deck = new Deck({
    width: 64,
    height: 64,
    _canvases: [canvas],
    initialViewState: {longitude: 0, latitude: 0, zoom: 1},
    layers: []
  });

  await waitForRender(deck);

  // @ts-expect-error testing private state
  const canvasManager = deck._canvasManager;
  const oldTarget = canvasManager.targets['deck-test-device-canvas'];
  const destroyPresentationContext = vi.spyOn(oldTarget.presentationContext, 'destroy');
  const replacementPresentationContext = {
    destroy: vi.fn()
  };
  const replacementDevice = {
    createPresentationContext: vi.fn(() => replacementPresentationContext)
  };

  canvasManager.syncCanvasEntries({
    device: replacementDevice,
    canvases: [canvas],
    useDevicePixels: true
  });

  expect(destroyPresentationContext).toHaveBeenCalledOnce();
  expect(replacementDevice.createPresentationContext).toHaveBeenCalledOnce();
  expect(canvasManager.targets['deck-test-device-canvas'].presentationContext).toBe(
    replacementPresentationContext
  );

  finalizeOwnedDeck(deck);
  canvas.remove();
});

webglTest('Deck#multi-canvas isolates shared event roots', async () => {
  const eventRoot = document.createElement('div');
  eventRoot.className = 'deck-events-root';
  document.body.appendChild(eventRoot);

  const canvasA = document.createElement('canvas');
  canvasA.id = 'deck-test-shared-event-root-a';
  canvasA.width = 64;
  canvasA.height = 64;
  eventRoot.appendChild(canvasA);

  const canvasB = document.createElement('canvas');
  canvasB.id = 'deck-test-shared-event-root-b';
  canvasB.width = 64;
  canvasB.height = 64;
  eventRoot.appendChild(canvasB);

  const deck = new Deck({
    width: 64,
    height: 64,
    _canvases: [canvasA, canvasB],
    initialViewState: {
      left: {longitude: 0, latitude: 0, zoom: 1},
      right: {longitude: 0, latitude: 0, zoom: 1}
    },
    views: [
      new MapView({id: 'left', canvasId: canvasA.id}),
      new MapView({id: 'right', canvasId: canvasB.id})
    ],
    layers: []
  });

  await waitForRender(deck);

  expect(deck.getEventManager('left')?.getElement()).toBe(canvasA);
  expect(deck.getEventManager('right')?.getElement()).toBe(canvasB);

  finalizeOwnedDeck(deck);
  eventRoot.remove();
});

test('Deck#multi-canvas configuration', () => {
  expect(
    () =>
      new Deck({
        canvas: document.createElement('canvas'),
        _canvases: [],
        layers: []
      })
  ).toThrow();
});

webglTest('Deck#multi-canvas picking routes by canvas', async () => {
  const canvasA = document.createElement('canvas');
  canvasA.id = 'deck-test-pick-canvas-a';
  canvasA.width = 64;
  canvasA.height = 64;
  canvasA.style.width = '64px';
  canvasA.style.height = '64px';
  document.body.appendChild(canvasA);

  const canvasB = document.createElement('canvas');
  canvasB.id = 'deck-test-pick-canvas-b';
  canvasB.width = 32;
  canvasB.height = 48;
  canvasB.style.width = '32px';
  canvasB.style.height = '48px';
  document.body.appendChild(canvasB);

  const deck = new Deck({
    width: 64,
    height: 64,
    _canvases: [canvasA, canvasB],
    initialViewState: {
      left: {longitude: 0, latitude: 0, zoom: 10},
      right: {longitude: 10, latitude: 10, zoom: 10}
    },
    views: [
      new MapView({id: 'left', canvasId: 'deck-test-pick-canvas-a'}),
      new MapView({id: 'right', canvasId: 'deck-test-pick-canvas-b'})
    ],
    layers: []
  });

  await waitForRender(deck);

  const syncCalls: any[] = [];
  const asyncCalls: any[] = [];
  const rectCalls: any[] = [];

  // @ts-expect-error test override
  deck.deckPicker.pickObject = opts => {
    syncCalls.push(opts);
    return createPointPickResult({
      layer: {id: opts.canvasId === 'deck-test-pick-canvas-b' ? 'right-layer' : 'left-layer'}
    });
  };
  // @ts-expect-error test override
  deck.deckPicker.pickObjectAsync = opts => {
    asyncCalls.push(opts);
    return Promise.resolve(
      createPointPickResult({
        layer: {id: opts.canvasId === 'deck-test-pick-canvas-b' ? 'right-layer' : 'left-layer'}
      })
    );
  };
  // @ts-expect-error test override
  deck.deckPicker.pickObjects = opts => {
    rectCalls.push(opts);
    return [
      createPickingInfo({
        layer: {id: opts.canvasId === 'deck-test-pick-canvas-b' ? 'right-layer' : 'left-layer'}
      })
    ];
  };

  expect(deck.pickObject({x: 32, y: 32})?.layer?.id).toBe('left-layer');
  expect(syncCalls[0].canvasId).toBe('deck-test-pick-canvas-a');
  expect(syncCalls[0].viewports.map(viewport => viewport.id)).toEqual(['left']);

  expect(deck.pickObject({x: 16, y: 24, canvasId: 'deck-test-pick-canvas-b'})?.layer?.id).toBe(
    'right-layer'
  );
  expect(syncCalls[1].canvasId).toBe('deck-test-pick-canvas-b');
  expect(syncCalls[1].viewports.map(viewport => viewport.id)).toEqual(['right']);

  expect(
    (await deck.pickObjectAsync({x: 16, y: 24, canvasId: 'deck-test-pick-canvas-b'}))?.layer?.id
  ).toBe('right-layer');
  expect(asyncCalls[0].canvasId).toBe('deck-test-pick-canvas-b');
  expect(asyncCalls[0].viewports.map(viewport => viewport.id)).toEqual(['right']);

  expect(
    deck.pickObjects({x: 16, y: 24, width: 1, height: 1, canvasId: 'deck-test-pick-canvas-b'})[0]
      ?.layer?.id
  ).toBe('right-layer');
  expect(rectCalls[0].canvasId).toBe('deck-test-pick-canvas-b');
  expect(rectCalls[0].viewports.map(viewport => viewport.id)).toEqual(['right']);

  finalizeOwnedDeck(deck);
  canvasA.remove();
  canvasB.remove();
});

webglTest('Deck#multi-canvas mode cannot be changed', async () => {
  const deck = new Deck({
    device,
    width: 64,
    height: 64,
    initialViewState: {longitude: 0, latitude: 0, zoom: 1},
    layers: []
  });

  await waitForRender(deck);

  expect(() => deck.setProps({_canvases: []})).toThrow();

  deck.finalize();
});

webglTest('Deck#multi-canvas clears orphaned canvases', async () => {
  const canvasA = document.createElement('canvas');
  canvasA.id = 'deck-test-orphan-canvas-a';
  canvasA.width = 64;
  canvasA.height = 64;
  document.body.appendChild(canvasA);

  const canvasB = document.createElement('canvas');
  canvasB.id = 'deck-test-orphan-canvas-b';
  canvasB.width = 64;
  canvasB.height = 64;
  document.body.appendChild(canvasB);

  const deck = new Deck({
    width: 64,
    height: 64,
    _canvases: [canvasA, canvasB],
    initialViewState: {
      left: {longitude: 0, latitude: 0, zoom: 1},
      right: {longitude: 10, latitude: 10, zoom: 1}
    },
    views: [
      new MapView({id: 'left', canvasId: 'deck-test-orphan-canvas-a'}),
      new MapView({id: 'right', canvasId: 'deck-test-orphan-canvas-b'})
    ],
    layers: []
  });

  await waitForRender(deck);

  // @ts-expect-error testing private state
  const targetA = deck._canvasManager.targets['deck-test-orphan-canvas-a'];
  // @ts-expect-error testing private state
  const targetB = deck._canvasManager.targets['deck-test-orphan-canvas-b'];
  const presentCalls = {a: 0, b: 0};
  const renderCalls: string[][] = [];
  const originalPresentA = targetA.presentationContext.present.bind(targetA.presentationContext);
  const originalPresentB = targetB.presentationContext.present.bind(targetB.presentationContext);
  const originalRenderLayers = deck.deckRenderer.renderLayers.bind(deck.deckRenderer);
  const beginRenderPass = vi.spyOn(deck.device!, 'beginRenderPass');

  targetA.presentationContext.present = () => {
    presentCalls.a++;
    originalPresentA();
  };
  targetB.presentationContext.present = () => {
    presentCalls.b++;
    originalPresentB();
  };
  // @ts-expect-error test override
  deck.deckRenderer.renderLayers = opts => {
    renderCalls.push(opts.viewports.map(viewport => viewport.id));
    originalRenderLayers(opts);
  };

  deck.setProps({
    views: [new MapView({id: 'left', canvasId: 'deck-test-orphan-canvas-a'})]
  });
  await waitForRender(deck);

  expect(renderCalls).toEqual([['left'], []]);
  expect(presentCalls).toEqual({a: 1, b: 1});
  const orphanClearPass = beginRenderPass.mock.calls
    .map(([renderPass]) => renderPass)
    .find(
      renderPass => renderPass.framebuffer === targetB.presentationContext.getCurrentFramebuffer()
    );
  expect(orphanClearPass?.framebuffer, 'orphan canvas clears its own framebuffer').toBe(
    targetB.presentationContext.getCurrentFramebuffer()
  );
  expect(orphanClearPass?.clearColor, 'orphan canvas clears stale color').toEqual([0, 0, 0, 0]);
  expect(orphanClearPass?.clearDepth, 'orphan canvas clears stale depth').toBe(1);
  beginRenderPass.mockRestore();

  finalizeOwnedDeck(deck);
  canvasA.remove();
  canvasB.remove();
});

test('Deck#async picking', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,

    viewState: {
      longitude: 0,
      latitude: 0,
      zoom: 12
    },

    layers: [
      new ScatterplotLayer({
        data: [{position: [0, 0]}, {position: [0, 0]}],
        radiusMinPixels: 100,
        pickable: true
      })
    ],
    onAfterRender: () => {}
  });

  await waitForRender(deck);
  expect(true, 'Deck rendered').toBe(true);

  const info = await deck.pickObjectAsync({x: 0, y: 0});
  expect(info && info.index, 'Async picked object').toBe(1);

  const rectInfos = await deck.pickObjectsAsync({x: 0, y: 0, width: 1, height: 1});
  expect(rectInfos.length, 'Async picked objects').toBe(1);

  deck.finalize();
});

webglTest('Deck#explicit sync picking unaffected by pickAsync', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    pickAsync: 'async',
    viewState: {
      longitude: 0,
      latitude: 0,
      zoom: 12
    },
    layers: [
      new ScatterplotLayer({
        data: [{position: [0, 0]}, {position: [0, 0]}],
        radiusMinPixels: 100,
        pickable: true
      })
    ]
  });

  await waitForRender(deck);

  const info = deck.pickObject({x: 0, y: 0});
  expect(info && info.index, 'Explicit sync picking still uses the sync API').toBe(1);

  deck.finalize();
});

test('Deck#does not expose pickMultipleObjectsAsync', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 12},
    layers: []
  });

  await waitForRender(deck);

  expect('pickMultipleObjectsAsync' in deck, 'Async deep-pick API is removed from Deck').toBe(
    false
  );

  deck.finalize();
});

webglTest('Deck#internal hover uses sync picking on WebGL auto mode', async () => {
  const hovered: number[] = [];
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    pickAsync: 'auto',
    viewState: {longitude: 0, latitude: 0, zoom: 12},
    layers: [],
    onHover: info => hovered.push(info.index)
  });

  await waitForRender(deck);

  let syncCalls = 0;
  let asyncCalls = 0;

  // @ts-expect-error testing private method override
  deck._pick = () => {
    syncCalls++;
    return createPointPickResult({index: 2});
  };
  // @ts-expect-error testing private method override
  deck._pickAsync = () => {
    asyncCalls++;
    return Promise.resolve(createPointPickResult({index: 3}));
  };

  // @ts-expect-error testing private state injection
  deck._pickRequest = {
    mode: 'hover',
    x: 0,
    y: 0,
    radius: 0,
    event: {type: 'pointermove', offsetCenter: {x: 0, y: 0}}
  };

  // @ts-expect-error testing private method access
  deck._pickAndCallback();

  expect(syncCalls, 'sync internal picker is used').toBe(1);
  expect(asyncCalls, 'async internal picker is not used').toBe(0);
  expect(hovered, 'hover callback fires immediately with sync picking').toEqual([2]);

  deck.finalize();
});

test('Deck#async hover ignores stale results', async () => {
  const hovered: number[] = [];
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    pickAsync: 'async',
    viewState: {longitude: 0, latitude: 0, zoom: 12},
    layers: [],
    onHover: info => hovered.push(info.index)
  });

  await waitForRender(deck);

  const firstPick = createDeferred<ReturnType<typeof createPointPickResult>>();
  const secondPick = createDeferred<ReturnType<typeof createPointPickResult>>();
  let asyncCalls = 0;

  // @ts-expect-error testing private method override
  deck._pickAsync = () => {
    asyncCalls++;
    return asyncCalls === 1 ? firstPick.promise : secondPick.promise;
  };

  // @ts-expect-error testing private state injection
  deck._pickRequest = {
    mode: 'hover',
    x: 0,
    y: 0,
    radius: 0,
    event: {type: 'pointermove', offsetCenter: {x: 0, y: 0}}
  };
  // @ts-expect-error testing private method access
  deck._pickAndCallback();

  // @ts-expect-error testing private state injection
  deck._pickRequest = {
    mode: 'hover',
    x: 1,
    y: 1,
    radius: 0,
    event: {type: 'pointermove', offsetCenter: {x: 1, y: 1}}
  };
  // @ts-expect-error testing private method access
  deck._pickAndCallback();

  secondPick.resolve(createPointPickResult({index: 22}));
  await sleep(0);
  firstPick.resolve(createPointPickResult({index: 11}));
  await sleep(0);

  expect(hovered, 'stale hover result is ignored').toEqual([22]);

  deck.finalize();
});

test('Deck#pointerleave clears the hovered layer', async () => {
  const layerHovers: boolean[] = [];
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    pickAsync: 'sync',
    viewState: {longitude: 0, latitude: 0, zoom: 1},
    layers: [
      new ScatterplotLayer({
        id: 'covering-point',
        data: [{position: [0, 0]}],
        getPosition: d => d.position,
        radiusMinPixels: 100,
        pickable: true,
        autoHighlight: true,
        onHover: info => {
          layerHovers.push(info.picked);
        }
      })
    ]
  });

  await waitForRender(deck);

  deck._onPointerMove({type: 'pointermove', offsetCenter: {x: 0, y: 0}} as never);
  // @ts-expect-error testing private method access
  deck._pickAndCallback();
  expect(layerHovers, 'the layer is hovered').toEqual([true]);
  expect(deck.cursorState.isHovering).toBe(true);

  // A single pointerleave, as when the pointer jumps off a layer that reaches the canvas edge.
  deck._onPointerMove({type: 'pointerleave'} as never);
  // @ts-expect-error testing private method access
  deck._pickAndCallback();
  expect(layerHovers, 'the layer gets its leave event').toEqual([true, false]);
  expect(deck.cursorState.isHovering, 'the cursor is no longer hovering').toBe(false);

  deck.finalize();
});

test('Deck#async pointerdown delays click callback until picking resolves', async () => {
  const clicked: number[] = [];
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    pickAsync: 'async',
    viewState: {longitude: 0, latitude: 0, zoom: 12},
    layers: [],
    onClick: info => clicked.push(info.index)
  });

  await waitForRender(deck);

  const pointerDownPick = createDeferred<ReturnType<typeof createPointPickResult>>();

  // @ts-expect-error testing private method override
  deck._pickAsync = () => pointerDownPick.promise;

  // @ts-expect-error testing private method access
  deck._onPointerDown({offsetCenter: {x: 0, y: 0}});
  // @ts-expect-error testing private method access
  deck._onEvent({type: 'click', offsetCenter: {x: 0, y: 0}});

  expect(clicked, 'click callback is deferred while pointerdown picking is pending').toEqual([]);

  pointerDownPick.resolve(createPointPickResult({index: 7}));
  await sleep(0);

  expect(clicked, 'click callback uses resolved pointerdown picking info').toEqual([7]);

  deck.finalize();
});

test('Deck#controller pickPosition returns null in async mode', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    pickAsync: 'async',
    viewState: {longitude: 0, latitude: 0, zoom: 12},
    layers: []
  });

  await waitForRender(deck);

  // @ts-expect-error testing private method access
  expect(
    deck._pickPositionForController(0, 0),
    'controllers degrade gracefully in async mode'
  ).toBe(null);

  deck.finalize();
});

test('Deck#pickAsync sync on WebGPU reports an error', async () => {
  const errors: Error[] = [];
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 12},
    layers: [],
    onError: error => errors.push(error)
  });

  await waitForRender(deck);

  // @ts-expect-error testing private device override
  const fakeDevice = Object.create(deck.device);
  Object.defineProperty(fakeDevice, 'type', {value: 'webgpu'});
  Object.defineProperty(deck, 'device', {value: fakeDevice});

  deck.setProps({pickAsync: 'sync'});

  expect(errors.length, 'invalid sync-on-WebGPU configuration is reported').toBe(1);
  expect(
    errors[0].message.includes('`pickAsync: "sync"`'),
    'error message explains the invalid config'
  ).toBe(true);

  deck.finalize();
});
test('Deck#auto view state', async () => {
  let onViewStateChangeCalled = 0;

  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,

      views: [
        new MapView({id: 'default'}),
        new MapView({id: 'map'}),
        new MapView({id: 'minimap', viewState: {id: 'map', zoom: 12, pitch: 0, bearing: 0}})
      ],

      initialViewState: {
        longitude: 0,
        latitude: 0,
        zoom: 12
      },

      onViewStateChange: ({viewId, viewState}) => {
        onViewStateChangeCalled++;
        if (viewId === 'default') {
          // block view state change from the default view
          return {longitude: 0, latitude: 0, zoom: 12};
        }
        // use default (a.k.a. viewState)
        return null;
      },

      onLoad: () => {
        try {
          deck._onViewStateChange({
            viewId: 'default',
            viewState: {longitude: 0, latitude: 0, zoom: 11}
          });
          expect(onViewStateChangeCalled, 'onViewStateChange is called').toBe(1);
          expect(deck.getViewports()[0].longitude, 'default view state should not change').toBe(0);

          deck._onViewStateChange({
            viewId: 'map',
            viewState: {longitude: 1, latitude: 1, zoom: 11}
          });
          expect(onViewStateChangeCalled, 'onViewStateChange is called').toBe(2);
          expect(deck.getViewports()[0].longitude, 'default view state should not change').toBe(0);
          expect(deck.getViewports()[1].longitude, 'map longitude is updated').toBe(1);
          expect(deck.getViewports()[1].zoom, 'map zoom is updated').toBe(11);
          expect(deck.getViewports()[2].longitude, 'minimap longitude is updated').toBe(1);
          expect(deck.getViewports()[2].zoom, 'minimap zoom should not change').toBe(12);

          deck._onViewStateChange({
            viewId: 'minimap',
            viewState: {longitude: 2, latitude: 2, zoom: 12}
          });
          expect(onViewStateChangeCalled, 'onViewStateChange is called').toBe(3);
          expect(deck.getViewports()[1].longitude, 'map state should not change').toBe(1);
          expect(deck.getViewports()[2].longitude, 'minimap state should not change').toBe(1);

          deck.setProps({viewState: {longitude: 3, latitude: 3, zoom: 12}});
          deck._onViewStateChange({
            viewId: 'map',
            viewState: {longitude: 1, latitude: 1, zoom: 11}
          });
          expect(
            deck.getViewports()[0].longitude,
            'external viewState should override internal'
          ).toBe(3);
          expect(
            deck.getViewports()[1].longitude,
            'external viewState should override internal'
          ).toBe(3);

          deck.finalize();
          resolve();
        } catch (error) {
          reject(error);
        }
      }
    });
  });
});

test('Deck#resourceManager', async () => {
  const layer1 = new ScatterplotLayer({
    id: 'scatterplot-global-data',
    data: 'deck://pins',
    getPosition: d => d.position
  });
  const layer2 = new ScatterplotLayer({
    id: 'scatterplot-shared-data-A',
    data: 'cities.json',
    getPosition: d => d.position
  });
  const layer3 = new ScatterplotLayer({
    id: 'scatterplot-shared-data-B',
    data: 'cities.json',
    getPosition: d => d.position
  });

  const deck = new Deck({
    device,
    width: 1,
    height: 1,

    viewState: {
      longitude: 0,
      latitude: 0,
      zoom: 0
    },

    layers: [layer1, layer2, layer3],

    onError: () => null
  });

  function update(props = {}) {
    return new Promise(resolve => {
      deck.setProps({
        ...props,
        onAfterRender: resolve
      });
    });
  }

  await update();
  // @ts-expect-error Accessing private member
  const {resourceManager} = deck.layerManager;
  expect(layer1.getNumInstances(), 'layer subscribes to global data resource').toBe(0);
  expect(resourceManager.contains('cities.json'), 'data url is cached').toBeTruthy();

  deck._addResources({
    pins: [{position: [1, 0, 0]}]
  });
  await update();
  expect(layer1.getNumInstances(), 'layer subscribes to global data resource').toBe(1);

  deck._addResources({
    pins: [{position: [1, 0, 0]}, {position: [0, 2, 0]}]
  });
  await update();
  expect(layer1.getNumInstances(), 'layer data is updated').toBe(2);

  await update({layers: []});
  await sleep(300);
  expect(resourceManager.contains('cities.json'), 'cached data is purged').toBeFalsy();

  deck._removeResources(['pins']);
  expect(resourceManager.contains('pins'), 'data resource is removed').toBeFalsy();

  deck.finalize();
});

test('Deck#view getters before initialization', () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    views: new MapView({id: 'map'}),
    viewState: {longitude: 0, latitude: 0, zoom: 12}
  });
  try {
    expect(deck.isInitialized, 'deck is not initialized yet').toBe(false);
    expect(deck.getViews(), 'getViews returns an empty array').toEqual([]);
    expect(deck.getView('map'), 'getView returns undefined').toBeUndefined();
    expect(deck.getViewports(), 'getViewports returns an empty array').toEqual([]);
    expect(
      deck.getViewports({x: 0, y: 0}),
      'getViewports with rect returns an empty array'
    ).toEqual([]);
  } finally {
    deck.finalize();
  }
});

test('Deck#picking before initialization', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    views: new MapView({id: 'map'}),
    viewState: {longitude: 0, latitude: 0, zoom: 12}
  });
  try {
    expect(deck.isInitialized, 'deck is not initialized yet').toBe(false);
    expect(deck.pickObject({x: 0, y: 0}), 'pickObject returns null').toBeNull();
    expect(deck.pickMultipleObjects({x: 0, y: 0}), 'pickMultipleObjects returns []').toEqual([]);
    expect(deck.pickObjects({x: 0, y: 0}), 'pickObjects returns []').toEqual([]);
    expect(await deck.pickObjectAsync({x: 0, y: 0}), 'pickObjectAsync resolves null').toBeNull();
    expect(await deck.pickObjectsAsync({x: 0, y: 0}), 'pickObjectsAsync resolves []').toEqual([]);
  } finally {
    deck.finalize();
  }
});

test('Deck#getView with single view', async () => {
  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,

      views: new MapView({id: 'map'}),

      viewState: {
        longitude: 0,
        latitude: 0,
        zoom: 12
      },

      onLoad: () => {
        try {
          const mapView = deck.getView('map');
          expect(mapView, 'getView returns a view for valid id').toBeTruthy();
          expect(mapView?.id, 'getView returns the correct view').toBe('map');

          const unknownView = deck.getView('unknown');
          expect(unknownView, 'getView returns undefined for unknown id').toBeFalsy();

          deck.finalize();
          resolve();
        } catch (error) {
          reject(error);
        }
      }
    });
  });
});

test('Deck#controller prop does not modify the views array', async () => {
  const mapView = new MapView({id: 'map'});
  const views: MapView[] = [mapView];
  Object.freeze(views);

  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,

      views,
      controller: true,

      viewState: {
        longitude: 0,
        latitude: 0,
        zoom: 12
      },

      onLoad: () => {
        try {
          expect(views[0], 'views array is unchanged').toBe(mapView);
          expect(mapView.props.controller, 'original view is unchanged').toBeFalsy();
          expect(deck.getView('map')?.props.controller, 'controller is applied').toBeTruthy();

          deck.finalize();
          resolve();
        } catch (error) {
          reject(error);
        }
      }
    });
  });
});

test('Deck#getView with multiple views', async () => {
  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,

      views: [new MapView({id: 'map'}), new MapView({id: 'minimap'})],

      viewState: {
        longitude: 0,
        latitude: 0,
        zoom: 12
      },

      onLoad: () => {
        try {
          const mapView = deck.getView('map');
          expect(mapView, 'getView returns a view for valid id').toBeTruthy();
          expect(mapView?.id, 'getView returns the correct view').toBe('map');

          const minimapView = deck.getView('minimap');
          expect(minimapView, 'getView returns a view for second valid id').toBeTruthy();
          expect(minimapView?.id, 'getView returns the correct view').toBe('minimap');

          const unknownView = deck.getView('unknown');
          expect(unknownView, 'getView returns undefined for unknown id').toBeFalsy();

          deck.finalize();
          resolve();
        } catch (error) {
          reject(error);
        }
      }
    });
  });
});

test('Deck#cursor is only written when it changes', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    getCursor: ({isHovering}) => (isHovering ? 'pointer' : 'grab')
  });
  await waitForRender(deck);

  const {style} = deck.getCanvas()!;
  let cursorWrites = 0;
  Object.defineProperty(style, 'cursor', {
    configurable: true,
    get: () => style.getPropertyValue('cursor'),
    set: value => {
      cursorWrites++;
      style.setProperty('cursor', value);
    }
  });

  // @ts-expect-error testing private method
  deck._updateCursor();
  // @ts-expect-error testing private method
  deck._updateCursor();
  expect(style.cursor, 'cursor is set').toBe('grab');
  expect(cursorWrites, 'unchanged cursor is not written').toBe(0);

  // @ts-expect-error testing private state
  deck.cursorState.isHovering = true;
  // @ts-expect-error testing private method
  deck._updateCursor();
  // @ts-expect-error testing private method
  deck._updateCursor();
  expect(style.cursor, 'cursor is updated').toBe('pointer');
  expect(cursorWrites, 'changed cursor is written once').toBe(1);

  delete (style as {cursor?: string}).cursor;
  deck.finalize();
});

webglTest('Deck#cursor is only written when it changes on multiple canvases', async () => {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const canvases = ['deck-test-cursor-a', 'deck-test-cursor-b'].map(id => {
    const canvas = document.createElement('canvas');
    canvas.id = id;
    canvas.width = 64;
    canvas.height = 64;
    parent.appendChild(canvas);
    return canvas;
  });

  const deck = new Deck({
    parent,
    width: 64,
    height: 64,
    _canvases: canvases,
    initialViewState: {
      left: {longitude: 0, latitude: 0, zoom: 1},
      right: {longitude: 0, latitude: 0, zoom: 1}
    },
    views: [
      new MapView({id: 'left', canvasId: canvases[0].id}),
      new MapView({id: 'right', canvasId: canvases[1].id})
    ],
    layers: [],
    getCursor: ({isHovering}) => (isHovering ? 'pointer' : 'grab')
  });
  await waitForRender(deck);

  let cursorWrites = 0;
  for (const {style} of canvases) {
    Object.defineProperty(style, 'cursor', {
      configurable: true,
      get: () => style.getPropertyValue('cursor'),
      set: value => {
        cursorWrites++;
        style.setProperty('cursor', value);
      }
    });
  }

  // @ts-expect-error testing private method
  deck._updateCursor();
  expect(
    canvases.map(canvas => canvas.style.cursor),
    'cursor is set'
  ).toEqual(['grab', 'grab']);
  expect(cursorWrites, 'unchanged cursor is not written').toBe(0);

  // @ts-expect-error testing private state
  deck.cursorState.isHovering = true;
  // @ts-expect-error testing private method
  deck._updateCursor();
  // @ts-expect-error testing private method
  deck._updateCursor();
  expect(
    canvases.map(canvas => canvas.style.cursor),
    'cursor is updated'
  ).toEqual(['pointer', 'pointer']);
  expect(cursorWrites, 'changed cursor is written once per canvas').toBe(2);

  for (const {style} of canvases) {
    delete (style as {cursor?: string}).cursor;
  }
  finalizeOwnedDeck(deck);
  parent.remove();
});

test('Deck#props omitted are unchanged', async () => {
  const layer = new ScatterplotLayer({
    id: 'scatterplot-global-data',
    data: 'deck://pins',
    getPosition: d => d.position
  });

  const widget = new FullscreenWidget();

  // Initialize with widgets and layers.
  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,

      viewState: {
        longitude: 0,
        latitude: 0,
        zoom: 0
      },

      layers: [layer],
      widgets: [widget],

      onLoad: () => {
        try {
          const {widgets, layers} = deck.props;
          expect(widgets && Array.isArray(widgets) && widgets.length, 'Widgets is set').toBe(1);
          expect(layers && Array.isArray(layers) && layers.length, 'Layers is set').toBe(1);

          // Render deck a second time without changing widget or layer props.
          deck.setProps({
            onAfterRender: () => {
              try {
                const {widgets: nextWidgets, layers: nextLayers} = deck.props;
                expect(
                  nextWidgets && Array.isArray(nextWidgets) && nextWidgets.length,
                  'Widgets remain set'
                ).toBe(1);
                expect(
                  nextLayers && Array.isArray(nextLayers) && nextLayers.length,
                  'Layers remain set'
                ).toBe(1);

                deck.finalize();
                resolve();
              } catch (error) {
                reject(error);
              }
            }
          });
        } catch (error) {
          reject(error);
        }
      }
    });
  });
});

test('Deck#props explicitly undefined use defaults', async () => {
  await new Promise<void>((resolve, reject) => {
    const deck = new Deck({
      device,
      width: 1,
      height: 1,

      viewState: {
        longitude: 0,
        latitude: 0,
        zoom: 0
      },

      layers: [],

      // e.g. `onAfterRender: debug ? callback : undefined`
      onAfterRender: undefined,
      onBeforeRender: () => {},

      onLoad: () => {
        try {
          expect(deck.props.onAfterRender, 'onAfterRender falls back to default').toBe(
            Deck.defaultProps.onAfterRender
          );

          deck.setProps({
            onBeforeRender: undefined,
            // Only called if rendering did not stop after the first frame
            onAfterRender: () => {
              try {
                expect(deck.props.onBeforeRender, 'onBeforeRender restored to default').toBe(
                  Deck.defaultProps.onBeforeRender
                );
                deck.finalize();
                resolve();
              } catch (error) {
                reject(error);
              }
            }
          });
        } catch (error) {
          reject(error);
        }
      }
    });
  });
});

test('Deck#setProps layers undefined removes the layers', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    layers: [new ScatterplotLayer({id: 'points', data: []})]
  });

  try {
    await waitForRender(deck);
    // @ts-expect-error Accessing protected member
    expect(deck.layerManager.getLayers().length, 'layer added').toBe(1);

    deck.setProps({layers: undefined});
    expect(deck.props.layers, 'layers falls back to default').toEqual([]);
    // Layer changes are applied on the next update
    await waitForRender(deck);
    // @ts-expect-error Accessing protected member
    expect(deck.layerManager.getLayers().length, 'layers removed').toBe(0);
  } finally {
    deck.finalize();
  }
});

test('Deck#props effects undefined initializes without throwing', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    layers: [],
    effects: undefined
  });

  try {
    await waitForRender(deck);
    expect(deck.props.effects, 'effects falls back to default').toEqual([]);
  } finally {
    deck.finalize();
  }
});

test('Deck#props undefined inherited keys are not resolved to defaults', async () => {
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    viewState: {longitude: 0, latitude: 0, zoom: 0},
    layers: [],
    // `toString` is inherited by `defaultProps`, not one of its own keys
    // @ts-expect-error not a Deck prop
    toString: undefined
  });

  try {
    expect(deck.props.toString, 'constructor keeps undefined').toBeUndefined();

    // @ts-expect-error not a Deck prop
    deck.setProps({toString: undefined});
    expect(deck.props.toString, 'setProps keeps undefined').toBeUndefined();
  } finally {
    deck.finalize();
  }
});

test('Deck waits for asynchronous viewports before initializing and updating layers', async () => {
  const initialGate = createDeferred<void>();
  const nextGate = createDeferred<void>();
  const readyViews = new WeakSet<MapView>();
  class PendingView extends MapView {
    initialize() {
      const gate = this.id === 'initial' ? initialGate : nextGate;
      return gate.promise.then(() => {
        readyViews.add(this);
      });
    }
    makeViewport(options) {
      return readyViews.has(this) ? super.makeViewport(options) : null;
    }
  }
  class PendingLayer extends Layer {
    initializeState() {}
    shouldUpdateState() {
      return true;
    }
  }
  PendingLayer.layerName = 'PendingLayer';
  const layer = new PendingLayer({id: 'pending-layer'});
  const initialize = vi.spyOn(layer, '_initialize');
  const update = vi.spyOn(layer, '_update');
  const updateState = vi.spyOn(layer, 'updateState');
  const errors = vi.fn();
  const loaded = createDeferred<void>();
  const deck = new Deck({
    device,
    width: 1,
    height: 1,
    views: new PendingView({id: 'initial'}),
    viewState: {longitude: 0, latitude: 0, zoom: 1},
    layers: [layer],
    onLoad: () => loaded.resolve(),
    onError: errors
  });
  try {
    await loaded.promise;
    await sleep(50);
    expect(deck.getViewports()).toHaveLength(0);
    expect(initialize).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    initialGate.resolve();
    await vi.waitFor(() => expect(initialize).toHaveBeenCalledTimes(1));
    expect(deck.getViewports()).toHaveLength(1);
    expect(layer.context.viewport.id).toBe('initial');

    deck.setProps({views: new PendingView({id: 'next'})});
    update.mockClear();
    updateState.mockClear();
    layer.setNeedsUpdate();
    await sleep(50);
    expect(deck.getViewports()).toHaveLength(0);
    expect(update).not.toHaveBeenCalled();
    nextGate.resolve();
    await vi.waitFor(() => expect(updateState).toHaveBeenCalled());
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(layer.internalState!.viewport!.id).toBe('next');
    expect(errors).not.toHaveBeenCalled();
  } finally {
    deck.finalize();
  }
});

webglTest.each([
  {name: 'Deck', DeckClass: Deck},
  {name: 'DeckGL', DeckClass: DeckGL}
])('$name#selective multi-canvas invalidations and callbacks', async ({DeckClass}) => {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const canvases = ['left', 'right'].map(id => {
    const canvas = document.createElement('canvas');
    canvas.id = `selective-${id}`;
    canvas.width = 64;
    canvas.style.width = '64px';
    canvas.style.height = '64px';
    canvas.height = 64;
    parent.appendChild(canvas);
    return canvas;
  });
  let viewState = {
    left: {longitude: 0, latitude: 0, zoom: 1},
    right: {longitude: 10, latitude: 10, zoom: 1}
  };
  const makeLayers = () =>
    ['left', 'right'].map(
      id =>
        new ScatterplotLayer({
          id: `points-${id}`,
          data: [{position: [0, 0]}],
          getPosition: d => d.position,
          getRadius: 100000,
          getFillColor: [255, 0, 0]
        })
    );
  const before = vi.fn();
  const after = vi.fn();
  const deck = new DeckClass({
    ...(DeckClass === DeckGL ? {container: parent, canvas: null, map: false} : {}),
    parent,
    width: 64,
    height: 64,
    useDevicePixels: false,
    deviceProps: {type: 'webgl'},
    _canvases: canvases,
    _selectiveRedraw: true,
    _layerViewIds: {'points-left': 'left', 'points-right': 'right'},
    views: ['left', 'right'].map(id => new MapView({id, canvasId: `selective-${id}`})),
    viewState,
    layers: makeLayers(),
    layerFilter: ({layer, viewport}) => layer.id === `points-${viewport.id}`,
    onBeforeRender: before,
    onAfterRender: after
  });
  try {
    await waitForRender(deck);
    // Drive deterministic frames after resource initialization; no animation races.
    // @ts-expect-error testing private state
    deck.animationLoop.stop();
    // @ts-expect-error testing private method
    const frame = () => deck._onRenderFrame();
    for (let i = 0; i < 5; i++) frame();
    const presents = canvases.map(canvas => {
      // @ts-expect-error testing private state
      return vi.spyOn(deck._canvasManager.targets[canvas.id].presentationContext, 'present');
    });
    // @ts-expect-error testing private state
    const widgetManager: WidgetManager = deck.widgetManager!;
    const widgets = vi.spyOn(widgetManager, 'onRedraw');
    const ownerAdds = vi.spyOn(RedrawScope.prototype, 'add');
    const reset = () => {
      presents.forEach(spy => spy.mockClear());
      before.mockClear();
      after.mockClear();
      widgets.mockClear();
      ownerAdds.mockClear();
    };
    const pan = () => {
      viewState = {
        ...viewState,
        right: {...viewState.right, longitude: viewState.right.longitude + 1}
      };
      deck.setProps({viewState});
    };
    reset();
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([0, 1]);
    expect(ownerAdds).toHaveBeenCalled();
    expect(before).toHaveBeenCalledTimes(1);
    expect(after).toHaveBeenCalledTimes(1);
    expect(widgets.mock.calls[0][0].viewports.map(viewport => viewport.id)).toEqual([
      'left',
      'right'
    ]);

    // Disabling tracking inside a callback must invalidate the already selected target.
    const originalViewState = viewState;
    for (const [changeLayers, reenable] of [
      [false, false],
      [true, false],
      [true, true]
    ]) {
      reset();
      before.mockImplementationOnce(() => {
        deck.setProps({
          _selectiveRedraw: false,
          ...(changeLayers ? {layers: makeLayers()} : {})
        });
        if (reenable) deck.setProps({_selectiveRedraw: true});
      });
      pan();
      frame();
      expect.soft(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
      frame();
      deck.setProps({_selectiveRedraw: true});
      frame();
      reset();
      pan();
      frame();
      expect(presents.map(spy => spy.mock.calls.length)).toEqual([0, 1]);
    }

    viewState = originalViewState;
    deck.setProps({viewState});
    frame();

    // Background state arrival must survive an unrelated camera update.
    reset();
    // @ts-expect-error testing private state
    deck.layerManager.getLayers()[0].setState({loaded: true});
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);

    reset();
    before.mockImplementationOnce(() => {
      // @ts-expect-error testing private state
      deck.layerManager.getLayers()[0].setState({arrivedDuringCallback: true});
    });
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
    frame();

    reset();
    before.mockImplementationOnce(() => deck.setProps({getCursor: () => 'wait'}));
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
    frame();

    reset();
    pan();
    deck.redraw('explicit global');
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
    reset();
    pan();
    deck.setProps({layers: makeLayers()});
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);

    reset();
    viewState = {
      left: {...viewState.left, longitude: 1},
      right: {...viewState.right, longitude: 20}
    };
    deck.setProps({viewState});
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);

    deck.setProps({_layerViewIds: {'points-right': 'right'}});
    frame();
    reset();
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);

    const layerFilter = deck.props.layerFilter;
    deck.setProps({
      _layerViewIds: {'points-left': 'left', 'points-right': 'right'},
      layerFilter: null
    });
    frame();
    reset();
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
    deck.setProps({
      layerFilter,
      _layerViewIds: {'points-left': 'missing-view', 'points-right': 'right'}
    });
    frame();
    reset();
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);

    deck.setProps({_selectiveRedraw: false});
    frame();
    reset();
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
    expect(ownerAdds).not.toHaveBeenCalled();

    deck.setProps({
      _selectiveRedraw: true,
      _layerViewIds: {'points-left': 'left', 'points-right': 'right'}
    });
    frame();
    reset();
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([0, 1]);
    expect(ownerAdds).toHaveBeenCalled();
    reset();
    pan();
    // Canvas layout invalidation must present every target, even during isolated navigation.
    // @ts-expect-error testing resize lifecycle
    deck._updateMultiCanvasDimensions();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);

    // A widget consuming renderedLayers must receive the complete visibility map.
    const widget = new FullscreenWidget({id: 'layer-visibility', viewId: 'left'});
    widget.onRedraw = vi.fn();
    deck.setProps({widgets: [widget]});
    frame();
    reset();
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
    const visibility = vi.mocked(widget.onRedraw).mock.lastCall![0].renderedLayers!;
    expect([...visibility.keys()].map(viewport => viewport.id)).toEqual(['left', 'right']);
    deck.setProps({widgets: []});
    frame();

    // A transition on a different canvas is global work, even during a camera gesture.
    deck.setProps({
      layers: makeLayers().map(layer =>
        layer.clone({transitions: {getRadius: 10000}, getRadius: 200000})
      )
    });
    frame();
    reset();
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
    deck.setProps({layers: makeLayers()});
    frame();

    const customRender = vi.fn();
    deck.setProps({_customRender: customRender});
    reset();
    pan();
    frame();
    expect(customRender).toHaveBeenCalledTimes(1);
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([0, 0]);
    deck.setProps({_customRender: null});
    frame();

    // Internally controlled cameras use the same invalidation ownership contract.
    deck.setProps({viewState: null, initialViewState: viewState});
    frame();
    reset();
    // @ts-expect-error exercise controller callback
    deck._onViewStateChange({
      viewId: 'right',
      viewState: {...viewState.right, longitude: 21},
      interactionState: {}
    });
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([0, 1]);
    deck.setProps({viewState});
    frame();

    // Two independently named views may share one camera state key.
    deck.setProps({
      _selectiveRedraw: true,
      _layerViewIds: {'points-left': 'left', 'points-right': 'right'},
      views: [
        new MapView({id: 'left', canvasId: canvases[0].id}),
        new MapView({id: 'right', canvasId: canvases[1].id, viewState: 'left'})
      ]
    });
    frame();
    reset();
    viewState = {...viewState, left: {...viewState.left, longitude: 15}};
    deck.setProps({viewState});
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);

    deck.setProps({
      views: ['left', 'right'].map(id => new MapView({id, canvasId: `selective-${id}`}))
    });
    deck._addDefaultEffect({
      id: 'shared-effect',
      props: {},
      setup() {},
      cleanup() {},
      preRender() {}
    });
    frame();
    reset();
    pan();
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
  } finally {
    vi.restoreAllMocks();
    finalizeOwnedDeck(deck);
    parent.remove();
  }
});

webglTest(
  'Deck#late tile arrival during another canvas pan preserves rendered contents',
  async () => {
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    const canvases = ['late-left', 'late-right'].map(id => {
      const canvas = document.createElement('canvas');
      canvas.id = id;
      canvas.width = 64;
      canvas.style.width = '64px';
      canvas.style.height = '64px';
      canvas.height = 64;
      parent.appendChild(canvas);
      return canvas;
    });
    const delayed = createDeferred<{position: number[]}[]>();
    let requested = false;
    const tileLayer = new TileLayer({
      id: 'late-tiles',
      maxRequests: 0,
      minZoom: 0,
      maxZoom: 0,
      getTileData: () => {
        requested = true;
        return delayed.promise;
      },
      renderSubLayers: props =>
        new ScatterplotLayer(props, {
          getPosition: d => d.position,
          getRadius: 2000000,
          getFillColor: [255, 0, 0]
        })
    });
    let viewState = {
      'late-left': {longitude: 0, latitude: 0, zoom: 0},
      'late-right': {longitude: 10, latitude: 10, zoom: 0}
    };
    const deck = new Deck({
      parent,
      width: 64,
      height: 64,
      useDevicePixels: false,
      deviceProps: {type: 'webgl'},
      _canvases: canvases,
      _selectiveRedraw: true,
      _layerViewIds: {'late-tiles': 'late-left', 'right-points': 'late-right'},
      views: canvases.map(canvas => new MapView({id: canvas.id, canvasId: canvas.id})),
      viewState,
      layers: [
        tileLayer,
        new ScatterplotLayer({
          id: 'right-points',
          data: [{position: [10, 10]}],
          getPosition: d => d.position,
          getRadius: 2000000,
          getFillColor: [0, 255, 0]
        })
      ],
      layerFilter: ({layer, viewport}) => {
        while (layer.parent) layer = layer.parent;
        return viewport.id === (layer.id === 'late-tiles' ? 'late-left' : 'late-right');
      }
    });
    const pixels = (canvas: HTMLCanvasElement) => {
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      const context = copy.getContext('2d')!;
      context.drawImage(canvas, 0, 0);
      return Array.from(context.getImageData(0, 0, copy.width, copy.height).data);
    };
    try {
      await waitForRender(deck);
      // @ts-expect-error deterministic manual frames
      deck.animationLoop.stop();
      // @ts-expect-error testing frame lifecycle
      const frame = () => deck._onRenderFrame();
      for (let i = 0; i < 5; i++) frame();
      expect(
        requested,
        JSON.stringify({
          selected: tileLayer.state.tileset?.selectedTiles?.map(t => t.index),
          viewports: deck.getViewports().map(v => ({
            id: v.id,
            width: v.width,
            height: v.height,
            zoom: (v as WebMercatorViewport).zoom
          })),
          state: Boolean(tileLayer.internalState)
        })
      ).toBe(true);
      expect(tileLayer.isLoaded).toBe(false);
      const emptyLeft = pixels(canvases[0]);
      const presents = canvases.map(canvas =>
        vi.spyOn(deck.getCanvasContext(canvas.id) as PresentationContext, 'present')
      );
      viewState = {...viewState, 'late-right': {...viewState['late-right'], longitude: 11}};
      deck.setProps({viewState});
      frame();
      expect(presents.map(spy => spy.mock.calls.length)).toEqual([0, 1]);
      presents.forEach(spy => spy.mockClear());

      delayed.resolve([{position: [0, 0]}]);
      await sleep(0);
      viewState = {...viewState, 'late-right': {...viewState['late-right'], longitude: 12}};
      deck.setProps({viewState});
      frame();
      expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
      for (let i = 0; i < 4; i++) {
        await sleep(0);
        frame();
      }
      expect(tileLayer.isLoaded).toBe(true);
      // v10 may still be resolving projection resources after tile data arrives.
      await expect
        .poll(() => {
          viewState = {
            ...viewState,
            'late-right': {
              ...viewState['late-right'],
              longitude: viewState['late-right'].longitude + 0.01
            }
          };
          deck.setProps({viewState});
          frame();
          return canvases.map(canvas =>
            pixels(canvas).some((value, index) => index % 4 < 3 && value > 200)
          );
        })
        .toEqual([true, true]);
      const selectivePixels = canvases.map(pixels);
      expect(selectivePixels[0]).not.toEqual(emptyLeft);
      const center = (32 * 64 + 32) * 4;
      expect(selectivePixels[0][center]).toBeGreaterThan(200);
      expect(selectivePixels[1][center + 1]).toBeGreaterThan(200);
      expect(
        deck.getViewports().map(viewport => (viewport as WebMercatorViewport).longitude)
      ).toEqual([0, viewState['late-right'].longitude]);

      // Compare every pixel against the stock complete presentation loop at the same cameras.
      deck.setProps({_selectiveRedraw: false});
      frame();
      expect(canvases.map(pixels)).toEqual(selectivePixels);
    } finally {
      vi.restoreAllMocks();
      finalizeOwnedDeck(deck);
      parent.remove();
    }
  }
);

webglTest(
  'Deck#view initialization during another camera change redraws empty canvases',
  async () => {
    const pending = createDeferred<void>();
    let ready = false;
    class PendingView extends MapView {
      initialize() {
        return pending.promise.then(() => {
          ready = true;
        });
      }
      makeViewport(params: Parameters<MapView['makeViewport']>[0]) {
        return ready ? super.makeViewport(params) : null;
      }
    }
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    const canvases = ['pending-left', 'pending-right'].map(id => {
      const canvas = document.createElement('canvas');
      canvas.id = id;
      canvas.style.width = '64px';
      canvas.style.height = '64px';
      parent.appendChild(canvas);
      return canvas;
    });
    let viewState = {
      left: {longitude: 0, latitude: 0, zoom: 1},
      right: {longitude: 0, latitude: 0, zoom: 1}
    };
    const deck = new Deck({
      parent,
      width: 64,
      height: 64,
      deviceProps: {type: 'webgl'},
      _canvases: canvases,
      _selectiveRedraw: true,
      layers: [],
      viewState,
      views: [
        new PendingView({
          id: 'left',
          canvasId: canvases[0].id,
          clear: true,
          clearColor: [255, 0, 0, 255]
        }),
        new MapView({id: 'right', canvasId: canvases[1].id})
      ]
    });
    try {
      await waitForRender(deck);
      // @ts-expect-error deterministic frames
      deck.animationLoop.stop();
      // @ts-expect-error deterministic frames
      const frame = () => deck._onRenderFrame();
      frame();
      const presents = canvases.map(canvas =>
        vi.spyOn(deck.getCanvasContext(canvas.id === 'pending-left' ? 'left' : 'right')!, 'present')
      );
      viewState = {...viewState, right: {...viewState.right, longitude: 1}};
      deck.setProps({viewState});
      pending.resolve();
      await sleep(0);
      frame();
      expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 1]);
      expect(deck.getViewports().map(viewport => viewport.id)).toEqual(['left', 'right']);
      const pixels = canvases[0].getContext('2d')!.getImageData(32, 32, 1, 1).data;
      expect([...pixels]).toEqual([255, 0, 0, 255]);
    } finally {
      vi.restoreAllMocks();
      finalizeOwnedDeck(deck);
      parent.remove();
    }
  }
);

webglTest('Deck#settled cached tile visibility only presents its owning canvas', async () => {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const canvases = ['cached-left', 'cached-right'].map(id => {
    const canvas = document.createElement('canvas');
    canvas.id = id;
    canvas.style.width = '64px';
    canvas.style.height = '64px';
    parent.appendChild(canvas);
    return canvas;
  });
  const getTileData = vi.fn((tile: Parameters<TileLayer['getTileData']>[0]) => {
    const {bbox, index} = tile;
    if (!('west' in bbox)) throw new Error('Expected geographic tile bounds');
    const points: {position: number[]; color: number[]}[] = [];
    for (let longitude = -60; longitude <= 60; longitude += 5) {
      for (let latitude = -10; latitude <= 10; latitude += 5) {
        if (
          longitude >= bbox.west &&
          longitude < bbox.east &&
          latitude >= bbox.south &&
          latitude < bbox.north
        ) {
          points.push({
            position: [longitude, latitude],
            color: index.x ? [0, 0, 255] : [255, 0, 0]
          });
        }
      }
    }
    return Promise.resolve(points);
  });
  const tileLayer = new TileLayer({
    id: 'cached-tiles',
    minZoom: 1,
    maxZoom: 1,
    maxRequests: 0,
    maxCacheSize: 16,
    getTileData,
    renderSubLayers: props =>
      new ScatterplotLayer(props, {
        getPosition: d => d.position,
        getFillColor: d => d.color,
        getRadius: 200000
      })
  });
  let viewState = {
    left: {longitude: 0, latitude: 0, zoom: 1},
    right: {longitude: 10, latitude: 10, zoom: 1}
  };
  const deck = new Deck({
    parent,
    width: 64,
    height: 64,
    useDevicePixels: false,
    deviceProps: {type: 'webgl'},
    _canvases: canvases,
    _selectiveRedraw: true,
    _layerViewIds: {'cached-tiles': 'left', 'cached-right-points': 'right'},
    views: [
      new MapView({id: 'left', canvasId: canvases[0].id}),
      new MapView({id: 'right', canvasId: canvases[1].id})
    ],
    viewState,
    layers: [
      tileLayer,
      new ScatterplotLayer({
        id: 'cached-right-points',
        data: [{position: [10, 10]}],
        getPosition: d => d.position,
        getFillColor: [0, 255, 0],
        getRadius: 2000000
      })
    ],
    layerFilter: ({layer, viewport}) => {
      while (layer.parent) layer = layer.parent;
      return viewport.id === (layer.id === 'cached-tiles' ? 'left' : 'right');
    }
  });
  const pixels = (canvas: HTMLCanvasElement) =>
    Array.from(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data);
  const visibleTiles = () =>
    tileLayer.state
      .tileset!.tiles.filter(tile => tile.isVisible)
      .map(tile => tile.id)
      .sort();
  try {
    await waitForRender(deck);
    // @ts-expect-error deterministic manual frames
    deck.animationLoop.stop();
    // @ts-expect-error exercise normal frame lifecycle
    const frame = () => deck._onRenderFrame();
    await expect
      .poll(() => {
        frame();
        deck.redraw('initial resource readiness');
        const image = pixels(canvases[0]);
        return (
          tileLayer.isLoaded &&
          image.some((value, index) => index % 4 === 0 && value > 200) &&
          image.some((value, index) => index % 4 === 2 && value > 200)
        );
      })
      .toBe(true);
    for (let i = 0; i < 5; i++) frame();
    const beforeVisibility = visibleTiles();
    expect(beforeVisibility).toHaveLength(4);
    const requests = getTileData.mock.calls.length;
    const beforePixels = canvases.map(pixels);
    const presents = canvases.map(canvas =>
      vi.spyOn(
        deck.getCanvasContext(
          canvas.id === 'cached-left' ? 'left' : 'right'
        ) as PresentationContext,
        'present'
      )
    );
    viewState = {...viewState, left: {...viewState.left, longitude: 45}};
    deck.setProps({viewState});
    frame();
    expect(presents.map(spy => spy.mock.calls.length)).toEqual([1, 0]);
    for (let i = 0; i < 4; i++) frame();
    expect(presents[1]).not.toHaveBeenCalled();
    expect(getTileData).toHaveBeenCalledTimes(requests);
    expect(tileLayer.isLoaded).toBe(true);
    expect(visibleTiles()).toHaveLength(2);
    expect(visibleTiles()).not.toEqual(beforeVisibility);
    const selectivePixels = canvases.map(pixels);
    expect(selectivePixels[0]).not.toEqual(beforePixels[0]);
    expect(selectivePixels[1]).toEqual(beforePixels[1]);
    deck.redraw('full redraw pixel comparison');
    expect(canvases.map(pixels)).toEqual(selectivePixels);
  } finally {
    vi.restoreAllMocks();
    finalizeOwnedDeck(deck);
    parent.remove();
  }
});
