// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Canvas sizing QA suite: every integration, pixel ratio and resize scenario, checked the same way.
// See README.md in this folder for the matrix, the regressions it covers and the manual checks.

import {device} from '@deck.gl/test-utils/vitest';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';

import {finalizeResources, initializeResources, render} from '@deck.gl/arcgis/commons';

import {
  checkFixture,
  Fixture,
  INTEGRATIONS,
  nextFrame,
  setViewportSize,
  settle,
  type FixtureOptions,
  type Integration
} from './harness';

/** The suite needs WebGL, so it is skipped on other devices. */
const webglDescribe = device.type === 'webgl' ? describe : describe.skip;

/** A resize sequence, run on each integration it applies to. */
type Scenario = {
  /** Names the scenario in test names. */
  name: string;
  /** Regressions this scenario guards against. */
  issues: string;
  /** Integrations it applies to. Defaults to all. */
  integrations?: Integration[];
  /** Fixture options, on top of the matrix's. */
  options?: Partial<FixtureOptions>;
  /** Runs after the fixture is created; the checks follow. */
  run(fixture: Fixture): Promise<void>;
};

/** The integrations with a basemap. */
const MAP_INTEGRATIONS = INTEGRATIONS.filter(name => !name.startsWith('deck'));

/** The scenarios, each ending with `checkFixture`. */
const SCENARIOS: Scenario[] = [
  {
    name: 'initial mount',
    issues: '#10599 #10624 #10842',
    async run() {}
  },
  {
    name: 'container grows to an odd size',
    issues: '#9666 #9886 #9918',
    async run(fixture) {
      fixture.resize(521, 389);
      await settle();
    }
  },
  {
    name: 'container shrinks',
    issues: '#9666 #9886',
    async run(fixture) {
      fixture.resize(301, 227);
      await settle();
    }
  },
  {
    name: 'window resizes',
    issues: '#9666 #9803',
    options: {width: 400, height: 300},
    async run(fixture) {
      // The container follows the viewport, as a full-window map does.
      Object.assign(fixture.container.style, {width: '90vw', height: '40vh'});
      await settle();
      await setViewportSize(500, 640);
      await settle();
    }
  },
  {
    name: 'hidden, resized, then shown',
    issues: '#9856 #10076',
    async run(fixture) {
      fixture.container.style.display = 'none';
      await settle();
      fixture.resize(480, 360);
      await settle();
      fixture.container.style.display = 'block';
      await settle();
    }
  },
  {
    name: 'hidden and shown before the next frame',
    issues: '#11668',
    integrations: ['mapbox-overlaid', 'maplibre-overlaid'],
    async run(fixture) {
      const map = fixture.map!;
      // Mapbox GL JS sizes a hidden map to 400x300, so start from another size.
      fixture.resize(521, 389);
      await settle();
      fixture.container.style.display = 'none';
      map.resize();
      fixture.resize(480, 360);
      fixture.container.style.display = 'block';
      map.resize();
      // The map draws at this size next. No observer has run, so nothing else has told Deck.
      const {clientWidth, clientHeight} = map.getCanvas();
      const deck = fixture.getDeck()!;
      expect([deck.width, deck.height]).toEqual([clientWidth, clientHeight]);
      await settle();
    }
  },
  {
    name: 'mounted while hidden, then shown',
    issues: '#10076 #10599 #10842',
    options: {hidden: true},
    async run(fixture) {
      fixture.container.style.display = 'block';
      await fixture.waitForDeck();
    }
  },
  {
    name: 'every draw during resizes and a drag matches the map',
    issues: '#11668',
    integrations: MAP_INTEGRATIONS,
    async run(fixture) {
      const stopRecording = fixture.recordDraws();
      for (const [width, height] of [
        [523, 317],
        [611, 401]
      ]) {
        fixture.resize(width, height);
        await settle();
      }
      // A drag resizes once per frame.
      for (let step = 1; step <= 20; step++) {
        fixture.resize(400 + 7 * step, 300 + 3 * step);
        await nextFrame();
      }
      await settle();
      stopRecording();
    }
  },
  {
    name: 'an earlier resize listener redraws the map',
    issues: '#11668',
    // Mapbox GL JS has no public method that draws at once
    integrations: ['maplibre-overlaid', 'maplibre-interleaved'],
    async run(fixture) {
      // The app's listener runs before the overlay's, so it draws before the overlay hears of the
      // new size.
      fixture.removeOverlay();
      const redrawMap = () => {
        fixture.map!.redraw();
      };
      fixture.map!.on('resize', redrawMap);
      fixture.addOverlay();
      await fixture.waitForDeck();
      const stopRecording = fixture.recordDraws();
      fixture.resize(521, 389);
      fixture.map!.resize();
      await settle();
      stopRecording();
      fixture.map!.off('resize', redrawMap);
    }
  },
  {
    name: 'overlay re-added after the map resized without it',
    issues: '#10688',
    integrations: MAP_INTEGRATIONS,
    async run(fixture) {
      fixture.removeOverlay();
      fixture.resize(480, 360);
      await settle();
      fixture.addOverlay();
      await fixture.waitForDeck();
    }
  },
  {
    name: 'map container moved to a larger host, then overlay re-added',
    issues: '#10688',
    integrations: MAP_INTEGRATIONS,
    async run(fixture) {
      // react-map-gl's `reuseMaps` keeps the map and moves its container to the next mount.
      fixture.removeOverlay();
      fixture.container.remove();
      fixture.resize(500, 380);
      const nextHost = document.createElement('div');
      document.body.append(nextHost);
      nextHost.append(fixture.container);
      fixture.host.remove();
      fixture.host = nextHost;
      fixture.map!.resize();
      fixture.addOverlay();
      await fixture.waitForDeck();
    }
  },
  {
    name: 'overlay removed and re-added in the same tick',
    issues: '#10681',
    integrations: MAP_INTEGRATIONS,
    async run(fixture) {
      // React StrictMode replays the effect that adds the control.
      fixture.removeOverlay();
      fixture.addOverlay();
      fixture.removeOverlay();
      fixture.addOverlay();
      await fixture.waitForDeck();
    }
  },
  {
    name: 'Deck recreated on the same container',
    issues: '#10688 #11220',
    integrations: ['deck', 'deck-canvas'],
    async run(fixture) {
      fixture.recreateDeck();
      await fixture.waitForDeck();
    }
  },
  {
    name: 'fractional zoom with pitch and bearing',
    issues: '#10173',
    integrations: MAP_INTEGRATIONS,
    async run(fixture) {
      fixture.map!.jumpTo({zoom: 11.37, pitch: 35, bearing: 17});
      // Markers that leave the view are still checked for alignment, not for pixels.
      await settle();
    }
  },
  {
    name: 'CSS zoom on an ancestor',
    issues: '#10703 #10909',
    async run(fixture) {
      fixture.host.style.zoom = '2';
      await settle();
    }
  },
  {
    name: 'map with a border resizes',
    issues: '#11668',
    integrations: MAP_INTEGRATIONS,
    // Mapbox GL JS includes the border in the map's size
    options: {sizeFromMapCanvas: true},
    async run(fixture) {
      Object.assign(fixture.container.style, {boxSizing: 'border-box', border: '12px solid gray'});
      const stopRecording = fixture.recordDraws();
      fixture.resize(521, 389);
      await settle();
      stopRecording();
    }
  },
  {
    name: 'map resizes under a CSS zoom',
    issues: '#11668 #10703',
    integrations: MAP_INTEGRATIONS,
    // Mapbox GL JS includes the zoom in the map's size
    options: {sizeFromMapCanvas: true},
    async run(fixture) {
      fixture.host.style.zoom = '1.25';
      // Whole pixels once zoomed: 650x485
      fixture.resize(520, 388);
      await settle();
    }
  }
];

/** Spies on `console.error` during a case. */
let consoleError: ReturnType<typeof vi.spyOn>;
/** Spies on `console.warn` during a case. */
let consoleWarn: ReturnType<typeof vi.spyOn>;
/** The current case's fixture, destroyed after it. */
let fixture: Fixture | undefined;

/**
 * The viewport size each case starts at. Vitest scales its test frame down when the viewport does
 * not fit the browser window, which changes the frame's devicePixelRatio. This size fits the
 * default headless window (1280x720).
 */
const VIEWPORT: [number, number] = [800, 600];
/** The viewport before this file, restored after it for the files that share the page. */
let initialViewport: [number, number];

beforeAll(() => {
  initialViewport = [window.innerWidth, window.innerHeight];
});

afterAll(async () => {
  await setViewportSize(...initialViewport);
});

beforeEach(async () => {
  await setViewportSize(...VIEWPORT);
  consoleError = vi.spyOn(console, 'error');
  consoleWarn = vi.spyOn(console, 'warn');
});

afterEach(async () => {
  fixture?.destroy();
  fixture = undefined;
  consoleError.mockRestore();
  consoleWarn.mockRestore();
});

/** Messages from the test page that are unrelated to deck.gl. */
const ENVIRONMENT_MESSAGES = ['Worker failed to load', 'missing CSS declarations for Mapbox GL JS'];

/** Console errors and warnings from the case, other than `ENVIRONMENT_MESSAGES`. */
function getConsoleProblems(): string[] {
  return [...consoleError.mock.calls, ...consoleWarn.mock.calls]
    .map(args => args.map(String).join(' ').slice(0, 160))
    .filter(message => !ENVIRONMENT_MESSAGES.some(known => message.includes(known)));
}

/**
 * Runs one scenario on one integration and returns every check that did not pass. A step that
 * throws, such as a wait that times out, ends the case with its message as the only failure.
 */
async function getCaseFailures(
  integration: Integration,
  scenario: Scenario,
  useDevicePixels: boolean | number
): Promise<string[]> {
  try {
    fixture = new Fixture({integration, useDevicePixels, ...scenario.options});
    await fixture.create();
    await scenario.run(fixture);
  } catch (error) {
    return [(error as Error).message];
  }
  return [...checkFixture(fixture), ...fixture.errors, ...getConsoleProblems()];
}

/** Runs one scenario on one integration, then fails with every check that did not pass. */
async function runCase(
  integration: Integration,
  scenario: Scenario,
  useDevicePixels: boolean | number
): Promise<void> {
  const failures = await getCaseFailures(integration, scenario, useDevicePixels);
  expect(failures, failures.join('; ')).toEqual([]);
}

/**
 * The page's pixel ratio, set by the Vitest project: `headless` runs at 1, and the
 * `canvas-sizing-dpr-*` projects launch the browser at 2 and 1.5. Emulating a ratio with the
 * DevTools protocol does not notify resize observers, so it cannot stand in for a real one.
 */
const DPR = window.devicePixelRatio;

webglDescribe(`canvas sizing at dpr ${DPR}`, () => {
  for (const integration of INTEGRATIONS) {
    for (const scenario of SCENARIOS) {
      if (scenario.integrations && !scenario.integrations.includes(integration)) continue;
      const name = `${integration} | ${scenario.name} (${scenario.issues})`;
      test(name, () => runCase(integration, scenario, true));
    }
  }

  /** The integrations where Deck owns its canvas, the only ones `useDevicePixels` applies to. */
  const OWN_CANVAS: Integration[] = ['deck', 'deck-canvas', 'maplibre-overlaid', 'mapbox-overlaid'];
  for (const integration of OWN_CANVAS) {
    for (const useDevicePixels of [false, 2]) {
      for (const scenario of SCENARIOS.slice(0, 3)) {
        const name = `${integration} | ${scenario.name} | useDevicePixels ${useDevicePixels} (${scenario.issues})`;
        test(name, () => runCase(integration, scenario, useDevicePixels));
      }
    }
  }
});

/** The camera that the ArcGIS check draws with, on top of the container's size. */
const ARCGIS_CAMERA = {longitude: -122.4, latitude: 37.78, zoom: 12, pitch: 30, bearing: 0};

webglDescribe(`ArcGIS canvas sizing at dpr ${DPR}`, () => {
  // `DeckRenderer` and `DeckLayer` draw into the ArcGIS canvas, which ArcGIS sizes to its container
  // with `width: 100%; height: 100%`. The Deck writes its pixel size into that style while it draws.
  test('canvas follows its container after the renderer is removed (#11970)', async () => {
    const container = document.createElement('div');
    container.style.width = '300px';
    container.style.height = '200px';
    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);
    document.body.appendChild(container);
    try {
      const gl = canvas.getContext('webgl2')!;
      const resources = await initializeResources.call({redraw: () => {}}, gl);
      render(resources, {width: 300, height: 200, ...ARCGIS_CAMERA});
      finalizeResources(resources);

      container.style.width = '451px';
      container.style.height = '333px';
      await settle();

      expect([canvas.clientWidth, canvas.clientHeight]).toEqual([451, 333]);
    } finally {
      container.remove();
    }
  });
});
