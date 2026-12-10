// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {LayerManager, MapView, DeckRenderer, assert} from '@deck.gl/core';

import {device} from './utils/setup-gl';

import type {Layer, CompositeLayer, Viewport} from '@deck.gl/core';
import type {Timeline} from '@luma.gl/engine';
import type {Device, StatsManager} from '@luma.gl/core';

const testViewport = new MapView({}).makeViewport({
  width: 100,
  height: 100,
  viewState: {longitude: 0, latitude: 0, zoom: 1}
}) as Viewport;

function defaultOnError(error: unknown, title: string): void {
  if (error) {
    throw error;
  }
}

type InitializeLayerTestOptions = {
  /** The layer instance to test */
  layer: Layer;
  /** The initial viewport
   * @default WebMercatorViewport
   */
  viewport?: Viewport;
  /** Callback if any error is thrown */
  onError?: (error: unknown, title: string) => void;
};

function initializeLayerManager({
  layer,
  viewport = testViewport,
  onError = defaultOnError
}: InitializeLayerTestOptions): LayerManager {
  const layerManager = new LayerManager(device, {viewport});
  layerManager.setProps({
    onError: error => onError(error, `initializing ${layer.id}`)
  });

  layerManager.setLayers([layer]);
  return layerManager;
}

/** Test that initializing a layer does not throw.
 * Use `testInitializeLayerAsync` if the layer's initialization flow contains async operations.
 */
export function testInitializeLayer(
  opts: InitializeLayerTestOptions & {
    /** Automatically finalize the layer and release all resources after the test */
    finalize?: true;
  }
): null;
export function testInitializeLayer(
  opts: InitializeLayerTestOptions & {
    /** Automatically finalize the layer and release all resources after the test */
    finalize: false;
  }
): {
  /** Finalize the layer and release all resources */
  finalize: () => void;
};

export function testInitializeLayer(
  opts: InitializeLayerTestOptions & {
    /** Automatically finalize the layer and release all resources after the test */
    finalize?: boolean;
  }
): {
  /** Finalize the layer and release all resources */
  finalize: () => void;
} | null {
  const layerManager = initializeLayerManager(opts);
  if (opts.finalize === false) {
    return {
      finalize: () => layerManager.finalize()
    };
  }
  layerManager.finalize();
  return null;
}

/** Test that initializing a layer does not throw.
 * Resolves when the layer's isLoaded flag becomes true.
 */
export function testInitializeLayerAsync(
  opts: InitializeLayerTestOptions & {
    /** Automatically finalize the layer and release all resources after the test */
    finalize?: true;
  }
): Promise<null>;
export function testInitializeLayerAsync(
  opts: InitializeLayerTestOptions & {
    /** Automatically finalize the layer and release all resources after the test */
    finalize: false;
  }
): Promise<{
  /** Finalize the layer and release all resources */
  finalize: () => void;
}>;

export async function testInitializeLayerAsync(
  opts: InitializeLayerTestOptions & {
    /** Automatically finalize the layer and release all resources after the test */
    finalize?: boolean;
  }
): Promise<{
  /** Finalize the layer and release all resources */
  finalize: () => void;
} | null> {
  const layerManager = initializeLayerManager(opts);
  const deckRenderer = new DeckRenderer(device);
  while (!opts.layer.isLoaded) {
    await update({draw: true, layerManager, deckRenderer, oldResourceCounts: {}});
  }
  if (opts.finalize === false) {
    return {
      finalize: () => layerManager.finalize()
    };
  }
  layerManager.finalize();
  return null;
}

/** Spy object returned by a `SpyFactory`, e.g. a vitest or Jest mock function */
export type Spy = {
  /** Restore the original method */
  mockRestore?: () => void;
  /** Call history */
  mock?: {calls: unknown[][]};
};

/** Factory function to create a spy on an object method */
export type SpyFactory = (obj: object, method: string) => Spy;

/** Function to reset/cleanup a spy after each test case */
export type ResetSpy = (spy: Spy) => void;

export type LayerClass<LayerT extends Layer> = {
  new (...args): LayerT;
  layerName: string;
  defaultProps: any;
};

export type LayerTestCase<LayerT extends Layer> = {
  title: string;
  viewport?: Viewport;
  /** Reset the props of the test layer instance */
  props?: Partial<LayerT['props']>;
  /** Update the given props of the test layer instance */
  updateProps?: Partial<LayerT['props']>;
  /** List of layer method names to watch */
  spies?: string[];

  /** Called before layer updates */
  onBeforeUpdate?: (params: {layer: Layer; testCase: LayerTestCase<LayerT>}) => void;

  /** Called after layer is updated. Async assertions require `testLayerAsync`. */
  onAfterUpdate?: (params: {
    testCase: LayerTestCase<LayerT>;
    layer: LayerT;
    oldState: any;
    subLayers: Layer[];
    subLayer: Layer | null;
    spies: Record<string, Spy>;
  }) => void | Promise<void>;
};

type TestResources = {
  draw: boolean;
  layerManager: LayerManager;
  deckRenderer: DeckRenderer;
  oldResourceCounts: Record<string, number>;
};

export type TestLayerOptions<LayerT extends Layer> = {
  /** Render after each update. Disable for tests that only inspect attribute bindings. */
  draw?: boolean;
  /** Device used to initialize and render the layer. Defaults to the WebGL test device. */
  device?: Device;
  /** The layer class to test against */
  Layer: LayerClass<LayerT>;
  /** The initial viewport
   * @default WebMercatorViewport
   */
  viewport?: Viewport;
  /**
   * If provided, used to controls time progression. Useful for testing transitions and animations.
   */
  timeline?: Timeline;
  testCases?: LayerTestCase<LayerT>[];
  /**
   * List of layer method names to watch
   */
  spies?: string[];
  /** Callback if any error is thrown */
  onError?: (error: Error, title: string) => void;
  /** Factory function to create spies. Required if any test case lists `spies`. */
  createSpy?: SpyFactory;
  /** Function to reset/cleanup a spy after each test case. Required if any test case lists `spies`. */
  resetSpy?: ResetSpy;
};

/**
 * Initialize and updates a layer over a sequence of scenarios (test cases).
 * Use `testLayerAsync` if the layer's update flow contains async operations.
 */
export function testLayer<LayerT extends Layer>(opts: TestLayerOptions<LayerT>): void {
  const {Layer, testCases = [], spies = [], onError = defaultOnError, createSpy, resetSpy} = opts;

  validateSpyOptions(opts);
  const resources = setupLayerTests(`testing ${Layer.layerName}`, opts);

  let layer = new Layer();
  // Run successive update tests
  for (const testCase of testCases) {
    // Save old state before update
    const oldState = {...layer.state};

    const {layer: newLayer, spyMap} = runLayerTestUpdate(testCase, resources, layer, spies, {
      createSpy,
      resetSpy
    });

    runLayerTestPostUpdateCheck(testCase, newLayer, oldState, spyMap);

    // Reset spies between test cases
    Object.keys(spyMap).forEach(k => resetSpy?.(spyMap[k]));
    layer = newLayer;
  }

  const error = cleanupAfterLayerTests(resources);
  if (error) {
    onError(error, `${Layer.layerName} should delete all resources`);
  }
}

/**
 * Initialize and updates a layer over a sequence of scenarios (test cases).
 * Each test case waits for loaded data and checks all requested layer updates.
 */
export async function testLayerAsync<LayerT extends Layer>(
  opts: TestLayerOptions<LayerT>
): Promise<void> {
  const {Layer, testCases = [], spies = [], onError = defaultOnError, createSpy, resetSpy} = opts;

  validateSpyOptions(opts);
  const resources = setupLayerTests(`testing ${Layer.layerName}`, opts);

  let layer = new Layer();
  try {
    // Run successive update tests
    for (const testCase of testCases) {
      // Save old state before update
      const oldState = {...layer.state};

      const {layer: newLayer, spyMap} = runLayerTestUpdate(testCase, resources, layer, spies, {
        createSpy,
        resetSpy
      });

      await runLayerTestPostUpdateCheck(testCase, newLayer, oldState, spyMap);

      // Async props may finish while an assertion is awaited. Apply their requested updates too.
      while (
        !newLayer.isLoaded ||
        resources.layerManager.getLayers().some(layer => layer.internalState?.needsUpdate)
      ) {
        await update(resources);
        await runLayerTestPostUpdateCheck(testCase, newLayer, oldState, spyMap);
      }

      // Reset spies between test cases
      Object.keys(spyMap).forEach(k => resetSpy?.(spyMap[k]));
      layer = newLayer;
    }
  } finally {
    // Use async cleanup to allow pending luma.gl async operations to complete
    const error = await cleanupAfterLayerTestsAsync(resources);
    if (error) {
      onError(error, `${Layer.layerName} should delete all resources`);
    }
  }
}

function setupLayerTests(
  testTitle: string,
  {
    device: testDevice = device,
    draw = true,
    viewport = testViewport,
    timeline,
    onError = defaultOnError
  }: {
    device?: Device;
    draw?: boolean;
    viewport?: Viewport;
    timeline?: Timeline;
    onError?: (error: Error, title: string) => void;
  }
): TestResources {
  const oldResourceCounts = getResourceCounts();

  const layerManager = new LayerManager(testDevice, {viewport, timeline});
  const deckRenderer = new DeckRenderer(testDevice);

  const props = {
    layerFilter: null,
    drawPickingColors: false,
    onError: error => onError(error, testTitle)
  };
  layerManager.setProps(props);
  deckRenderer.setProps(props);

  return {draw, layerManager, deckRenderer, oldResourceCounts};
}

function cleanupAfterLayerTests({
  layerManager,
  deckRenderer,
  oldResourceCounts
}: TestResources): Error | null {
  layerManager.setLayers([]);
  layerManager.finalize();
  deckRenderer.finalize();

  return getResourceCountDelta(oldResourceCounts);
}

/**
 * Async cleanup that waits for pending async operations before finalizing resources.
 * This prevents unhandled rejections from luma.gl's async shader error reporting
 * which may try to access destroyed WebGL resources if cleanup happens too early.
 */
async function cleanupAfterLayerTestsAsync({
  layerManager,
  deckRenderer,
  oldResourceCounts
}: TestResources): Promise<Error | null> {
  layerManager.setLayers([]);

  // Wait for any pending async operations (e.g., luma.gl's deferred shader compilation
  // error handling) to complete before destroying resources. This prevents
  // "getProgramInfoLog" errors when async error reporting tries to access
  // already-destroyed WebGL programs.
  await new Promise(resolve => setTimeout(resolve, 0));

  layerManager.finalize();
  deckRenderer.finalize();

  return getResourceCountDelta(oldResourceCounts);
}

function getResourceCounts(): Record<string, number> {
  /* global luma */
  const resourceStats = (luma.stats as StatsManager).get('Resource Counts');
  return {
    Texture2D: resourceStats.get('Texture2Ds Active').count,
    Buffer: resourceStats.get('Buffers Active').count
  };
}

function getResourceCountDelta(oldResourceCounts: Record<string, number>): Error | null {
  const resourceCounts = getResourceCounts();

  for (const resourceName in resourceCounts) {
    if (resourceCounts[resourceName] !== oldResourceCounts[resourceName]) {
      return new Error(
        `${resourceCounts[resourceName] - oldResourceCounts[resourceName]} ${resourceName}s`
      );
    }
  }
  return null;
}

/** Spy functions supplied by the caller of `testLayer` or `testLayerAsync` */
type SpyOptions = Pick<TestLayerOptions<Layer>, 'createSpy' | 'resetSpy'>;

/** Throw before any layer is created if spies are requested without the functions to make them */
function validateSpyOptions<LayerT extends Layer>(opts: TestLayerOptions<LayerT>): void {
  const {spies = [], testCases = [], createSpy, resetSpy} = opts;
  // A test case's own `spies` replaces the top-level list, as in runLayerTestUpdate
  const usesSpies = testCases.some(testCase => (testCase.spies || spies).length > 0);
  if (usesSpies && !(createSpy && resetSpy)) {
    throw new Error(
      'testLayer: pass createSpy and resetSpy to use spies, or import from @deck.gl/test-utils/vitest'
    );
  }
}

/** Wrap the listed methods of the layer's prototype in spies */
function injectSpies(layer: Layer, spies: string[], {createSpy}: SpyOptions): Record<string, Spy> {
  const spyMap: Record<string, Spy> = {};
  if (spies?.length) {
    // validateSpyOptions has checked that createSpy is defined when spies are requested
    assert(createSpy);
    for (const functionName of spies) {
      spyMap[functionName] = createSpy(Object.getPrototypeOf(layer), functionName);
    }
  }
  return spyMap;
}

function runLayerTestPostUpdateCheck<LayerT extends Layer>(
  testCase: LayerTestCase<LayerT>,
  newLayer: LayerT,
  oldState: any,
  spyMap: Record<string, Spy>
) {
  // assert on updated layer
  if (testCase.onAfterUpdate) {
    // layer manager should handle match subLayer and tranfer state and props
    // here we assume subLayer matches copy over the new props from a new subLayer
    const subLayers = newLayer.isComposite
      ? (newLayer as Layer as CompositeLayer).getSubLayers()
      : [];
    const subLayer = subLayers.length ? subLayers[0] : null;

    return testCase.onAfterUpdate({
      testCase,
      layer: newLayer,
      oldState,
      subLayers,
      subLayer,
      spies: spyMap
    });
  }
}

function runLayerTestUpdate<LayerT extends Layer>(
  testCase: LayerTestCase<LayerT>,
  {draw, layerManager, deckRenderer}: TestResources,
  layer: LayerT,
  spies: string[],
  spyOptions: SpyOptions
): {
  layer: LayerT;
  spyMap: Record<string, Spy>;
} {
  const {props, updateProps, onBeforeUpdate, viewport = layerManager.context.viewport} = testCase;
  // Lifecycle tests construct their manager with a materialized test viewport.
  assert(viewport);

  if (onBeforeUpdate) {
    onBeforeUpdate({layer, testCase});
  }

  if (props) {
    // Test case can reset the props on every iteration
    layer = new (layer.constructor as LayerClass<LayerT>)(props);
  } else if (updateProps) {
    // Test case can override with new props on every iteration
    layer = layer.clone(updateProps);
  }

  // Create a map of spies that the test case can inspect
  spies = testCase.spies || spies;
  const spyMap = injectSpies(layer, spies, spyOptions);
  const drawLayers = () => {
    if (!draw) return;
    deckRenderer.renderLayers({
      pass: 'test',
      views: {},
      effects: [],
      viewports: [viewport],
      layers: layerManager.getLayers(),
      onViewportActive: layerManager.activateViewport
    });
  };

  layerManager.setLayers([layer]);
  drawLayers();

  // clear update flags set by viewport change, if any
  if (layerManager.needsUpdate()) {
    layerManager.updateLayers();
    drawLayers();
  }

  return {layer, spyMap};
}

/* global setTimeout */
async function update({draw, layerManager, deckRenderer}: TestResources): Promise<void> {
  let delay = 0;
  while (true) {
    // Let asynchronous data and coordinate-system loads finish between update attempts.
    await new Promise<void>(resolve => setTimeout(resolve, delay));
    if (layerManager.getLayers().some(layer => layer.internalState?.needsUpdate)) {
      layerManager.setNeedsUpdate('pending layer update');
    }
    if (!layerManager.needsUpdate()) {
      delay = 50;
      continue;
    }
    layerManager.updateLayers();

    const viewport = layerManager.context.viewport;
    // Lifecycle tests always provide a viewport before running updates.
    assert(viewport);
    if (draw)
      deckRenderer.renderLayers({
        pass: 'test',
        views: {},
        effects: [],
        viewports: [viewport],
        layers: layerManager.getLayers(),
        onViewportActive: layerManager.activateViewport
      });
    return;
  }
}
