// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Fixtures and checks for the canvas sizing QA suite. See README.md in this folder.

import {Deck, WebMercatorViewport} from '@deck.gl/core';
import type {Layer} from '@deck.gl/core';
import type {Device} from '@luma.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {MapboxOverlay} from '@deck.gl/mapbox';
import {MapLibreOverlay} from '@deck.gl/maplibre';
import mapboxgl from 'mapbox-gl';
// The newest MapLibre the tests install; the root `maplibre-gl` is v5. See test/modules/maplibre.
import {Map as MapLibreMap} from 'maplibre-gl-v6-22';
import {page} from 'vitest/browser';

/** The deck.gl setups the suite mounts. */
export type Integration =
  | 'deck'
  | 'deck-canvas'
  | 'maplibre-overlaid'
  | 'maplibre-interleaved'
  | 'mapbox-overlaid'
  | 'mapbox-interleaved';

/** Every integration, in the order the cases run. */
export const INTEGRATIONS: Integration[] = [
  'deck',
  'deck-canvas',
  'maplibre-overlaid',
  'maplibre-interleaved',
  'mapbox-overlaid',
  'mapbox-interleaved'
];

/** Deck's `useDevicePixels` prop: device pixels, CSS pixels, or a fixed ratio. */
export type UseDevicePixels = boolean | number;

/** Options for a `Fixture`. */
export type FixtureOptions = {
  /** The setup to mount. */
  integration: Integration;
  /** Passed to Deck or the overlay. Defaults to `true`. */
  useDevicePixels?: UseDevicePixels;
  /** Initial CSS size of the container. */
  width?: number;
  /** Initial CSS height of the container. */
  height?: number;
  /** Create the fixture inside a `display: none` container. */
  hidden?: boolean;
  /**
   * Check sizes against the map's canvas instead of the container. For cases where the two differ,
   * such as a container with a border.
   */
  sizeFromMapCanvas?: boolean;
};

/** The view state every fixture starts at. */
export const VIEW_STATE = {longitude: -122.4, latitude: 37.78, zoom: 11, pitch: 0, bearing: 0};

/** Marker positions, as fractions of the initial container size. */
const MARKER_FRACTIONS: [number, number][] = [
  [0.5, 0.5],
  [0.15, 0.15],
  [0.85, 0.15],
  [0.15, 0.85],
  [0.85, 0.85]
];
/** Marker fill color, which the pixel check looks for. */
const MARKER_COLOR: [number, number, number] = [255, 0, 255];
/** Marker radius, in CSS pixels. */
const MARKER_RADIUS = 6;

/** A map style with only a white background, so it loads no hosted sources. */
const BLANK_STYLE = {
  version: 8 as const,
  sources: {},
  layers: [{id: 'background', type: 'background' as const, paint: {'background-color': '#ffffff'}}]
};

/** A map overlay of either kind. */
type Overlay = MapLibreOverlay | MapboxOverlay;

/** The major version of the installed Mapbox GL JS. */
const MAPBOX_MAJOR_VERSION = Number(mapboxgl.version.split('.')[0]);

/** WebGL contexts created while a fixture is alive. */
const fixtureContexts: (WebGLRenderingContext | WebGL2RenderingContext)[] = [];
/** Whether a fixture is alive, so new WebGL contexts are recorded. */
let isTrackingContexts = false;

/**
 * Records the WebGL contexts that fixtures create, so `Fixture#destroy` can release them. Every
 * case creates one or two, far more than the ~16 Chromium keeps live per page, and a finalized
 * Deck or removed map keeps its context until garbage collection. Chromium would then evict the
 * oldest live context, which can be the shared test device. Patches `getContext` once per page.
 */
function trackFixtureContexts(): void {
  const prototype = HTMLCanvasElement.prototype as HTMLCanvasElement & {
    __canvasSizingTracked?: boolean;
  };
  if (prototype.__canvasSizingTracked) {
    return;
  }
  prototype.__canvasSizingTracked = true;
  const getContext = prototype.getContext;
  prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
    const context = (getContext as (...params: unknown[]) => unknown).apply(this, args);
    const isWebGL =
      context instanceof WebGL2RenderingContext || context instanceof WebGLRenderingContext;
    if (isTrackingContexts && isWebGL && !fixtureContexts.includes(context)) {
      fixtureContexts.push(context);
    }
    return context;
  } as typeof getContext;
}

/** Loses the contexts that fixtures created. */
function releaseFixtureContexts(): void {
  for (const gl of fixtureContexts.splice(0)) {
    if (!gl.isContextLost()) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
}

/** One deck.gl integration mounted in a container, with the operations scenarios use. */
export class Fixture {
  /** The options, with defaults applied. */
  readonly options: Required<FixtureOptions>;
  /** The element whose size the app controls. Scenarios resize it. */
  readonly container: HTMLDivElement;
  /** Holds `container`; scenarios can reparent `container` into another host. */
  host: HTMLDivElement;
  /** The basemap, for map integrations. A Mapbox map is typed as a MapLibre one. */
  map?: MapLibreMap;
  /** The overlay currently added to `map`. */
  overlay?: Overlay;
  /** The Deck, for map-less integrations. */
  deck?: Deck;
  /** Geographic positions of the markers, fixed when the fixture is created. */
  markers: [number, number][] = [];
  /** Errors that Deck reported through `onError`. */
  readonly errors: string[] = [];
  /** Draws at a size other than the map's, recorded by `recordDraws`. */
  readonly drawFailures: string[] = [];

  /** Creates the container and adds it to the page. Call `create` to mount the integration. */
  constructor(options: FixtureOptions) {
    trackFixtureContexts();
    isTrackingContexts = true;
    this.options = {
      useDevicePixels: true,
      width: 400,
      height: 300,
      hidden: false,
      sizeFromMapCanvas: false,
      ...options
    };
    this.host = document.createElement('div');
    this.container = document.createElement('div');
    Object.assign(this.container.style, {
      position: 'relative',
      width: `${this.options.width}px`,
      height: `${this.options.height}px`,
      display: this.options.hidden ? 'none' : 'block'
    });
    this.host.append(this.container);
    document.body.append(this.host);
  }

  /** The mounted integration. */
  get integration(): Integration {
    return this.options.integration;
  }

  /** Whether the integration has a basemap. */
  get hasMap(): boolean {
    return !this.integration.startsWith('deck');
  }

  /** Whether deck.gl draws into the map's WebGL context. */
  get interleaved(): boolean {
    return this.integration.endsWith('interleaved');
  }

  /** Whether the canvas is one Mapbox GL JS v3 draws, which it leaves blank in headless Chromium. */
  get drawsNothingHeadless(): boolean {
    return this.integration === 'mapbox-interleaved' && MAPBOX_MAJOR_VERSION >= 3;
  }

  /** Places the markers, mounts the integration and, unless hidden, waits for Deck to draw. */
  async create(): Promise<void> {
    // Markers are placed from the initial size, so they stay in view after the scenarios' resizes.
    const viewport = new WebMercatorViewport({
      ...VIEW_STATE,
      width: this.options.width,
      height: this.options.height
    });
    this.markers = MARKER_FRACTIONS.map(
      ([fx, fy]) =>
        viewport.unproject([fx * this.options.width, fy * this.options.height]) as [number, number]
    );

    if (this.hasMap) {
      this.map = this.createMap();
      await new Promise<void>(resolve => this.map!.once('load', () => resolve()));
      this.addOverlay();
    } else {
      this.deck = this.createDeck();
    }
    // A hidden fixture is checked once shown, which is when its scenario waits for Deck. A map
    // overlay may not have a viewport until then.
    if (!this.options.hidden) {
      await this.waitForDeck();
    }
  }

  /**
   * Creates the basemap: MapLibre for `MapLibreOverlay` and Mapbox GL JS for `MapboxOverlay`. Both
   * load an inline style with no hosted sources, so Mapbox needs no access token. The scenarios use
   * only the API the two maps share, so a Mapbox map is typed as a MapLibre one. Mapbox GL JS
   * before v3 draws with WebGL 1, which interleaved deck.gl cannot share, so with an older version
   * installed `MapboxOverlay` runs on MapLibre, which it also supports there.
   */
  private createMap(): MapLibreMap {
    const options = {
      container: this.container,
      style: BLANK_STYLE,
      center: [VIEW_STATE.longitude, VIEW_STATE.latitude] as [number, number],
      zoom: VIEW_STATE.zoom,
      attributionControl: false,
      fadeDuration: 0
    };
    if (this.integration.startsWith('mapbox') && MAPBOX_MAJOR_VERSION >= 3) {
      const map = new mapboxgl.Map({
        ...options,
        preserveDrawingBuffer: true,
        testMode: true
      } as any);
      // Mapbox GL JS follows window resizes only. Apps resize it with their container, as
      // react-map-gl does.
      const observer = new ResizeObserver(() => map.resize());
      observer.observe(this.container);
      map.once('remove', () => observer.disconnect());
      return map as unknown as MapLibreMap;
    }
    return new MapLibreMap({...options, canvasContextAttributes: {preserveDrawingBuffer: true}});
  }

  /** Creates the marker layer. */
  createLayers(): Layer[] {
    return [
      new ScatterplotLayer<[number, number]>({
        id: 'markers',
        data: this.markers,
        getPosition: d => d,
        getFillColor: MARKER_COLOR,
        getRadius: MARKER_RADIUS,
        radiusUnits: 'pixels',
        pickable: true
      })
    ];
  }

  /** Props shared by Deck and the overlays. */
  private commonProps() {
    return {
      layers: this.createLayers(),
      useDevicePixels: this.options.useDevicePixels,
      onError: (error: Error) => {
        this.errors.push(`onError: ${error.message}`);
      }
    };
  }

  /** Creates a map-less Deck in the container, on its own canvas for `deck-canvas`. */
  private createDeck(): Deck {
    const props = {
      ...this.commonProps(),
      initialViewState: VIEW_STATE,
      controller: false,
      deviceProps: {type: 'webgl' as const, webgl: {preserveDrawingBuffer: true}}
    };
    if (this.integration === 'deck-canvas') {
      const canvas = document.createElement('canvas');
      Object.assign(canvas.style, {position: 'absolute', width: '100%', height: '100%'});
      this.container.append(canvas);
      return new Deck({...props, canvas});
    }
    return new Deck({...props, parent: this.container, width: '100%', height: '100%'});
  }

  /** Adds a new overlay to the map, as an app or `useControl` does on mount. */
  addOverlay(): Overlay {
    const OverlayClass = this.integration.startsWith('maplibre') ? MapLibreOverlay : MapboxOverlay;
    const overlay = new OverlayClass({
      ...this.commonProps(),
      interleaved: this.interleaved,
      deviceProps: this.interleaved
        ? undefined
        : {type: 'webgl' as const, webgl: {preserveDrawingBuffer: true}}
    } as any);
    this.map!.addControl(overlay as any);
    this.overlay = overlay;
    return overlay;
  }

  /** Removes the overlay from the map, as an app or `useControl` does on unmount. */
  removeOverlay(): void {
    if (this.overlay) {
      this.map!.removeControl(this.overlay as any);
      this.overlay = undefined;
    }
  }

  /** Replaces a map-less Deck with a new one, as a React remount does. */
  recreateDeck(): void {
    this.deck?.finalize();
    if (this.integration === 'deck-canvas') {
      // Keep the same canvas element, as a component that renders its own canvas does.
      const canvas = this.container.querySelector('canvas')!;
      const props = {
        ...this.commonProps(),
        initialViewState: VIEW_STATE,
        controller: false,
        deviceProps: {type: 'webgl' as const, webgl: {preserveDrawingBuffer: true}}
      };
      this.deck = new Deck({...props, canvas});
    } else {
      this.container.replaceChildren();
      this.deck = this.createDeck();
    }
  }

  /** The Deck that draws: the overlay's, or the map-less one. */
  getDeck(): Deck | undefined {
    return this.overlay ? (this.overlay as any)._deck : this.deck;
  }

  /** Waits for the Deck to initialize and draw. Does not request a redraw. */
  async waitForDeck(): Promise<void> {
    await waitFor(() => {
      const deck = this.getDeck();
      return Boolean(deck?.isInitialized && deck.getViewports().length);
    }, `${this.integration}: Deck initialized`);
    await settle();
  }

  /** Sets the container's CSS size. */
  resize(width: number, height: number): void {
    Object.assign(this.container.style, {width: `${width}px`, height: `${height}px`});
  }

  /**
   * Checks each Deck draw until the returned function is called: Deck must draw at the size the map
   * draws at in the same frame (#11668). Failures go in `drawFailures`. Both maps size their camera
   * to the container's client size in `map.resize()`, which then fires `resize`, so that size is
   * read at each `resize`. MapLibre v6 has no `map.transform` to read it from.
   * @returns Stops recording.
   */
  recordDraws(): () => void {
    const deck = this.getDeck()!;
    const map = this.map!;
    const {onAfterRender} = deck.props;
    let mapSize = [this.container.clientWidth, this.container.clientHeight];
    const onMapResize = () => {
      mapSize = [this.container.clientWidth, this.container.clientHeight];
    };
    map.on('resize', onMapResize);
    let draw = 0;
    deck.setProps({
      onAfterRender: context => {
        draw++;
        const [width, height] = mapSize;
        const canvasContext = (
          deck as unknown as {device: Device}
        ).device.getDefaultCanvasContext();
        const [cssWidth, cssHeight] = canvasContext.getCSSSize();
        const sizes = [deck.width, deck.height, cssWidth, cssHeight];
        // The first few are enough to see the pattern.
        if (
          sizes.join() !== [width, height, width, height].join() &&
          this.drawFailures.length < 3
        ) {
          this.drawFailures.push(
            `draw ${draw} at ${deck.width}x${deck.height} (canvas context ${cssWidth}x${cssHeight}), map ${width}x${height}`
          );
        }
        onAfterRender?.(context);
      }
    });
    return () => {
      map.off('resize', onMapResize);
      deck.setProps({onAfterRender});
    };
  }

  /** The element whose layout size deck.gl must match. */
  getSizeElement(): HTMLElement {
    return this.map && this.options.sizeFromMapCanvas ? this.map.getCanvas() : this.container;
  }

  /** The canvas that holds deck.gl's pixels. */
  getRenderCanvas(): HTMLCanvasElement {
    if (this.interleaved) return this.map!.getCanvas();
    return this.getDeck()!.getCanvas() as HTMLCanvasElement;
  }

  /** Where each marker should appear, in CSS pixels of the container. */
  getExpectedMarkerPositions(): [number, number][] {
    if (this.map) {
      return this.markers.map(lngLat => {
        const {x, y} = this.map!.project(lngLat);
        return [x, y];
      });
    }
    const viewport = new WebMercatorViewport({
      ...VIEW_STATE,
      width: this.container.clientWidth,
      height: this.container.clientHeight
    });
    return this.markers.map(lngLat => viewport.project(lngLat).slice(0, 2) as [number, number]);
  }

  /**
   * The pixel ratio the drawing buffer should have, relative to the container's CSS size.
   * - Interleaved: the map's canvas, at the map's pixel ratio.
   * - Overlaid: `css-dpr` sizing, so Deck's canvas matches the basemap's (#10370).
   * - Deck alone: device pixels, which include any CSS zoom on an ancestor.
   */
  getExpectedPixelRatio(): number {
    if (this.interleaved) {
      // Mapbox GL JS draws at the browser's devicePixelRatio and has no getter for it.
      return this.integration.startsWith('mapbox') && MAPBOX_MAJOR_VERSION >= 3
        ? window.devicePixelRatio
        : this.map!.getPixelRatio();
    }
    const {useDevicePixels} = this.options;
    if (typeof useDevicePixels === 'number') return useDevicePixels;
    if (!useDevicePixels) return 1;
    const cssZoom = this.hasMap ? 1 : getCSSZoom(this.container);
    return window.devicePixelRatio * cssZoom;
  }

  /** Unmounts the integration, removes the host and releases the case's WebGL contexts. */
  destroy(): void {
    try {
      this.removeOverlay();
      this.deck?.finalize();
      this.map?.remove();
    } finally {
      this.host.remove();
      // A case's contexts stay live until it ends, so the scenarios that reuse a map's context
      // still reuse it.
      isTrackingContexts = false;
      releaseFixtureContexts();
    }
  }
}

/** Runs the checks that every scenario ends with, and returns what failed. */
export function checkFixture(fixture: Fixture): string[] {
  const failures: string[] = [];
  const fail = (message: string) => failures.push(message);
  const deck = fixture.getDeck();
  if (!deck?.isInitialized) {
    return ['Deck is not initialized'];
  }
  const sizeElement = fixture.getSizeElement();
  const {clientWidth: cssWidth, clientHeight: cssHeight} = sizeElement;
  fixture.drawFailures.forEach(fail);

  // 1. Deck's size and viewport follow the container.
  const viewport = deck.getViewports()[0];
  if (deck.width !== cssWidth || deck.height !== cssHeight) {
    fail(`Deck size ${deck.width}x${deck.height}, container ${cssWidth}x${cssHeight}`);
  }
  if (viewport && (viewport.width !== cssWidth || viewport.height !== cssHeight)) {
    fail(`viewport ${viewport.width}x${viewport.height}, container ${cssWidth}x${cssHeight}`);
  }

  // 2. The canvas covers the container.
  const canvas = fixture.getRenderCanvas();
  const canvasRect = canvas.getBoundingClientRect();
  const containerRect = sizeElement.getBoundingClientRect();
  if (
    Math.abs(canvasRect.left - containerRect.left) > 0.5 ||
    Math.abs(canvasRect.top - containerRect.top) > 0.5 ||
    Math.abs(canvasRect.width - containerRect.width) > 0.5 ||
    Math.abs(canvasRect.height - containerRect.height) > 0.5
  ) {
    fail(`canvas box ${rect(canvasRect)}, container box ${rect(containerRect)}`);
  }

  // 3. The drawing buffer matches the canvas, at the expected pixel ratio.
  // `Deck#device` is protected; the check reads the drawing buffer luma.gl tracks.
  const {device} = deck as unknown as {device: Device};
  const canvasContext = device.getDefaultCanvasContext();
  const [bufferWidth, bufferHeight] = canvasContext.getDrawingBufferSize();
  if (bufferWidth !== canvas.width || bufferHeight !== canvas.height) {
    fail(`drawing buffer ${bufferWidth}x${bufferHeight}, canvas ${canvas.width}x${canvas.height}`);
  }
  const ratio = fixture.getExpectedPixelRatio();
  const expectedWidth = Math.round(cssWidth * ratio);
  const expectedHeight = Math.round(cssHeight * ratio);
  if (Math.abs(canvas.width - expectedWidth) > 1 || Math.abs(canvas.height - expectedHeight) > 1) {
    fail(
      `canvas ${canvas.width}x${canvas.height}, expected ${expectedWidth}x${expectedHeight} (ratio ${ratio})`
    );
  }

  // 4. Projection: deck.gl puts each marker where the basemap (or a fresh viewport) does.
  const expected = fixture.getExpectedMarkerPositions();
  fixture.markers.forEach((lngLat, i) => {
    const [x, y] = viewport.project(lngLat);
    const [ex, ey] = expected[i];
    if (Math.abs(x - ex) > 0.5 || Math.abs(y - ey) > 0.5) {
      fail(`marker ${i} projects to ${fmt([x, y])}, expected ${fmt([ex, ey])}`);
    }
  });

  // 5. Pixels: the last drawn frame has each marker in view where it is expected.
  const inView = (i: number) => {
    const [ex, ey] = expected[i];
    const margin = 8;
    return ex >= margin && ey >= margin && ex <= cssWidth - margin && ey <= cssHeight - margin;
  };
  const pixels = readCanvas(canvas);
  // Mapbox GL JS v3 draws nothing at all in headless Chromium, its white background included, so
  // its interleaved frames can't be checked here. Every other canvas is checked, blank or not.
  const skipPixels = fixture.drawsNothingHeadless && pixels[3] === 0;
  expected.forEach(([ex, ey], i) => {
    if (!inView(i) || skipPixels) return;
    const px = Math.round((ex * canvas.width) / cssWidth);
    const py = Math.round((ey * canvas.height) / cssHeight);
    if (!isMarkerPixel(pixels, canvas.width, px, py)) {
      fail(`marker ${i} not drawn at ${fmt([ex, ey])} (buffer pixel ${px},${py})`);
    }
  });

  // 6. Picking finds each marker in view at its expected position.
  expected.forEach(([ex, ey], i) => {
    if (!inView(i)) return;
    const info = deck.pickObject({x: ex, y: ey, radius: 2});
    if (info?.layer?.id !== 'markers') {
      fail(`marker ${i} not picked at ${fmt([ex, ey])}`);
    }
  });

  return failures;
}

/** Copies a canvas's pixels through a 2D canvas. */
function readCanvas(canvas: HTMLCanvasElement): Uint8ClampedArray {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  const context = copy.getContext('2d', {willReadFrequently: true})!;
  context.drawImage(canvas, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height).data;
}

/** Whether a marker-colored pixel is at, or next to, a drawing buffer position. */
function isMarkerPixel(data: Uint8ClampedArray, width: number, x: number, y: number): boolean {
  const height = data.length / 4 / width;
  // Allow a one pixel tolerance for rounding at fractional pixel ratios.
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = x + dx;
      const py = y + dy;
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
      const i = (py * width + px) * 4;
      if (data[i] > 200 && data[i + 1] < 80 && data[i + 2] > 200) return true;
    }
  }
  return false;
}

/** The product of the CSS `zoom` of an element and its ancestors. */
function getCSSZoom(element: HTMLElement): number {
  let zoom = 1;
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    zoom *= Number(getComputedStyle(node).zoom) || 1;
  }
  return zoom;
}

/** Formats a point for a failure message. */
const fmt = ([x, y]: number[]) => `${x.toFixed(1)},${y.toFixed(1)}`;
/** Formats a box for a failure message. */
const rect = (r: DOMRect) =>
  `${r.left.toFixed(1)},${r.top.toFixed(1)} ${r.width.toFixed(1)}x${r.height.toFixed(1)}`;

/** Waits until a condition holds, failing with `label` after about 4 seconds. */
export async function waitFor(condition: () => boolean, label: string): Promise<void> {
  for (let frame = 0; frame < 240; frame++) {
    if (condition()) return;
    await nextFrame();
  }
  throw new Error(`Timed out waiting for ${label}`);
}

/** Resolves on the next animation frame. */
export function nextFrame(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => resolve()));
}

/** Lets resize observers, map renders and Deck's animation loop run. Never forces a redraw. */
export async function settle(frames = 8): Promise<void> {
  for (let i = 0; i < frames; i++) {
    await nextFrame();
  }
}

/** Resizes the browser viewport. */
export async function setViewportSize(width: number, height: number): Promise<void> {
  await page.viewport(width, height);
}
