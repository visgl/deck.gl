// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect} from 'vitest';
import {commands} from 'vitest/browser';
import {Deck, MapView} from '@deck.gl/core';
import type {DeckProps} from '@deck.gl/core';
import {luma} from '@luma.gl/core';
import type {Device} from '@luma.gl/core';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {WIDTH, HEIGHT, OS} from './constants';

export type TestDeviceType = 'webgl' | 'webgpu';

export interface TestCase {
  name: string;
  skip?: boolean | string[];
  views?: any;
  viewState: any;
  layers: any[];
  /** Passed to `Deck`'s `layerFilter` to choose which layers draw in which view. */
  layerFilter?: DeckProps['layerFilter'];
  effects?: any[];
  useDevicePixels?: boolean | number;
  onBeforeRender?: (params: {deck: Deck; layers: any[]}) => void;
  onAfterRender?: (params: {deck: Deck; layers: any[]; done: () => void}) => void;
  goldenImage: string;
  imageDiffOptions?: {
    threshold?: number;
    tolerance?: number;
    /**
     * pixelmatch detects antialiased pixels and excludes them from the mismatch count by
     * default, which makes a diff blind to changes that only affect edge coverage. Set to
     * `true` when antialiasing itself is what the test is checking.
     */
    includeAA?: boolean;
  };
}

export interface DeckTestContext {
  deck: Deck | null;
  container: HTMLDivElement | null;
  device?: Device;
  deviceLoss?: DeviceLossState;
}

export interface DeviceLossState {
  error: Error | null;
  promise: Promise<Error>;
}

/**
 * Creates a device and canvas for a render test.
 */
export function createTestDevice(
  type: TestDeviceType,
  container: HTMLDivElement,
  /** Additional WebGL context attributes. MSAA is disabled by default. */
  webgl?: {antialias?: boolean}
): Promise<Device> {
  return luma.createDevice({
    type,
    adapters: type === 'webgl' ? [webgl2Adapter] : [webgpuAdapter],
    webgl: type === 'webgl' ? {antialias: false, ...webgl} : undefined,
    createCanvasContext: {
      container,
      width: WIDTH,
      height: HEIGHT,
      useDevicePixels: false,
      autoResize: true,
      alphaMode: type === 'webgpu' ? 'premultiplied' : undefined
    }
  });
}

/**
 * Creates the container element for Deck tests.
 * Call this in beforeAll.
 */
export function createContainer(id = 'deck-container'): HTMLDivElement {
  // Hide scrollbars to prevent them from appearing in screenshots
  document.body.style.cssText = 'margin: 0; padding: 0; overflow: hidden;';

  const container = document.createElement('div');
  container.id = id;
  container.style.cssText = `position: absolute; left: 0; top: 0; width: ${WIDTH}px; height: ${HEIGHT}px;`;
  document.body.appendChild(container);
  return container;
}

/**
 * Removes the container element.
 * Call this in afterAll.
 */
export function removeContainer(container: HTMLDivElement | null): void {
  if (container) {
    container.remove();
  }
}

/**
 * Finalizes the deck instance.
 * Call this in afterEach.
 */
export function finalizeDeck(ctx: DeckTestContext): void {
  if (ctx.deck) {
    ctx.deck.finalize();
    ctx.deck = null;
  }
}

function throwIfDeviceLost(ctx: DeckTestContext): void {
  const deviceLoss = ctx.deviceLoss;
  if (deviceLoss?.error) {
    throw deviceLoss.error;
  }
}

function failOnDeviceLoss<T>(operation: Promise<T>, ctx: DeckTestContext): Promise<T> {
  const deviceLoss = ctx.deviceLoss;
  if (!deviceLoss) {
    return operation;
  }
  if (deviceLoss.error) {
    return Promise.reject(deviceLoss.error);
  }
  return Promise.race([
    operation,
    deviceLoss.promise.then(error => {
      throw error;
    })
  ]);
}

/**
 * Default render completion check - matches the old SnapshotTestRunner behavior.
 * Called after each render until layers are loaded and no more updates needed.
 */
export function defaultOnAfterRender({
  deck,
  layers,
  done
}: {
  deck: Deck;
  layers: any[];
  done: () => void;
}): void {
  // @ts-expect-error Accessing protected layerManager
  const needsUpdate = deck.layerManager?.needsUpdate();
  const allLoaded = layers.every((layer: any) => layer.isLoaded);

  if (!needsUpdate && allLoaded) {
    done();
  }
}

/**
 * Creates a Deck instance for reuse across multiple tests.
 * Use with updateDeckForTest() for tests that need the animation loop to keep running.
 */
export function createDeck(container: HTMLDivElement, device?: Device): Deck {
  return new Deck({
    id: 'render-test-deck',
    container,
    device,
    width: WIDTH,
    height: HEIGHT,
    useDevicePixels: false,
    debug: true
  });
}

/**
 * Helper to get canvas bounding box for screenshot region
 */
function getCanvasRegion(deck: Deck | null) {
  const canvas = deck?.getCanvas();
  if (!canvas) {
    return {x: 0, y: 0, width: WIDTH, height: HEIGHT};
  }
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.round(window.scrollX + rect.left),
    y: Math.round(window.scrollY + rect.top),
    width: Math.round(rect.width),
    height: Math.round(rect.height)
  };
}

function areViewsReady(deck: Deck): boolean {
  const viewports = deck.getViewports();
  // A synchronous view can render while another view is still resolving its CRS.
  // Wait for every requested view so callbacks and snapshots see the complete scene.
  return deck.getViews().every(view => viewports.some(viewport => viewport.id === view.id));
}

/**
 * Runs a single render test case.
 * Creates a Deck instance, waits for render completion, captures and diffs screenshot.
 */
export async function runRenderTest(
  testCase: TestCase,
  ctx: DeckTestContext,
  timeout = 60000
): Promise<void> {
  await throwIfDeviceLost(ctx);

  const {
    views,
    viewState,
    layers,
    layerFilter,
    effects,
    useDevicePixels,
    onBeforeRender,
    onAfterRender
  } = testCase;

  // Create a new Deck instance for each test (like the old SnapshotTestRunner)
  // This ensures Deck enters a fresh render loop and properly handles async loading
  await failOnDeviceLoss(
    new Promise<void>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error('Timeout waiting for render to complete'));
      }, timeout);

      const onAfterRenderCheck = onAfterRender || defaultOnAfterRender;

      ctx.deck = new Deck({
        id: 'render-test-deck',
        container: ctx.container!,
        device: ctx.device,
        width: WIDTH,
        height: HEIGHT,
        views: views || new MapView({}),
        viewState,
        layers,
        layerFilter: layerFilter ?? null,
        effects: effects || [],
        useDevicePixels: useDevicePixels ?? false,
        debug: true,

        onLoad: () => {
          // Call onBeforeRender if provided
          if (onBeforeRender) {
            onBeforeRender({
              deck: ctx.deck!,
              // @ts-expect-error Accessing protected layerManager
              layers: ctx.deck!.layerManager?.getLayers() || []
            });
          }
        },

        onAfterRender: () => {
          // @ts-expect-error Accessing protected layerManager
          const currentLayers = ctx.deck!.layerManager?.getLayers() || [];

          if (currentLayers.length === 0 || !areViewsReady(ctx.deck!)) {
            return;
          }

          onAfterRenderCheck({
            deck: ctx.deck!,
            layers: currentLayers,
            done: () => {
              clearTimeout(timeoutId);
              resolve();
            }
          });
        }
      });
    }),
    ctx
  );

  // Capture and diff screenshot
  await failOnDeviceLoss(captureAndDiffScreenshot(testCase, ctx), ctx);
}

/**
 * Captures the deck canvas and diffs it against the test case's golden image.
 * Used by runRenderTest, updateDeckForTest and specs that create their own Deck.
 */
export async function captureAndDiffScreenshot(
  testCase: Pick<TestCase, 'name' | 'goldenImage' | 'imageDiffOptions'>,
  ctx: Pick<DeckTestContext, 'deck' | 'device'>
): Promise<void> {
  const {name, goldenImage, imageDiffOptions} = testCase;
  const goldenImagePath = goldenImage.split('golden-images/').at(-1)!;
  const deviceType = ctx.device?.type ?? 'webgl';
  const osName = OS.toLowerCase();
  const candidateDirectories = [
    `./test/render/golden-images/platform-overrides/${osName}/${deviceType}`,
    `./test/render/golden-images/platform-overrides/${deviceType}`,
    `./test/render/golden-images/platform-overrides/${osName}`,
    './test/render/golden-images'
  ];
  const resolvedGoldenImage = await commands.findGoldenImage({
    goldenImage: goldenImagePath,
    candidateDirectories
  });

  if (!resolvedGoldenImage) {
    throw new Error(
      `${name}: Golden image "${goldenImagePath}" not found in ${candidateDirectories.join(', ')}`
    );
  }

  const region = getCanvasRegion(ctx.deck);
  const diffOptions = {
    goldenImage: resolvedGoldenImage,
    region,
    threshold: imageDiffOptions?.threshold ?? 0.99,
    tolerance: 0.1,
    includeAA: imageDiffOptions?.includeAA ?? false,
    includeEmpty: false,
    platform: OS,
    saveOnFail: true,
    createDiffImage: true
  };

  // Wait until the GPU has done the submitted work. A large WebGPU pipeline (for example fp64 on
  // software WebGPU in CI) can take more than 20 s to compile. Without this wait, that time falls
  // into the 30 s timeout of `page.screenshot`, which waits for the next frame.
  const device = ctx.device;
  if (device?.type === 'webgpu' && !device.isLost) {
    await (device.handle as GPUDevice).queue.onSubmittedWorkDone();
  }

  const result = await commands.captureAndDiffScreen(diffOptions);

  expect(result.success, `${name}: ${result.error || `match: ${result.matchPercentage}%`}`).toBe(
    true
  );
}

/**
 * Updates an existing Deck instance for a test case using setProps().
 * Use this instead of runRenderTest when tests need the animation loop to keep running
 * between onAfterRender callbacks (e.g., for timeline/transition tests).
 *
 * The Deck instance must be created beforehand with createDeck().
 */
export async function updateDeckForTest(
  testCase: TestCase,
  ctx: DeckTestContext,
  timeout = 60000
): Promise<void> {
  await throwIfDeviceLost(ctx);

  const {
    views,
    viewState,
    layers,
    layerFilter,
    effects,
    useDevicePixels,
    onBeforeRender,
    onAfterRender
  } = testCase;

  if (!ctx.deck) {
    throw new Error('Deck instance not found. Call createDeck() in beforeAll first.');
  }

  // Use setProps on existing deck - keeps the animation loop running
  await failOnDeviceLoss(
    new Promise<void>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error('Timeout waiting for render to complete'));
      }, timeout);

      const onAfterRenderCheck = onAfterRender || defaultOnAfterRender;

      ctx.deck!.setProps({
        views: views || new MapView({}),
        viewState,
        layers,
        layerFilter: layerFilter ?? null,
        effects: effects || [],
        useDevicePixels: useDevicePixels ?? false,

        // onBeforeRender is called before each render frame - used for timeline setup
        // Always provide a function to clear any previous callback
        onBeforeRender: () => {
          if (onBeforeRender) {
            onBeforeRender({
              deck: ctx.deck!,
              // @ts-expect-error Accessing protected layerManager
              layers: ctx.deck!.layerManager?.getLayers() || []
            });
          }
        },

        onAfterRender: () => {
          // @ts-expect-error Accessing protected layerManager
          const currentLayers = ctx.deck!.layerManager?.getLayers() || [];

          if (currentLayers.length === 0 || !areViewsReady(ctx.deck!)) {
            return;
          }

          onAfterRenderCheck({
            deck: ctx.deck!,
            layers: currentLayers,
            done: () => {
              clearTimeout(timeoutId);
              resolve();
            }
          });
        }
      });
    }),
    ctx
  );

  // Capture and diff screenshot
  await failOnDeviceLoss(captureAndDiffScreenshot(testCase, ctx), ctx);
}
