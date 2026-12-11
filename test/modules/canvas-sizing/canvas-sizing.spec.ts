// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Canvas sizing QA suite: every integration, pixel ratio and resize scenario, checked the same way.
// See README.md in this folder for the matrix, the regressions it covers and the manual checks.

import {device} from '@deck.gl/test-utils/vitest';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';

import {
  checkFixture,
  Fixture,
  INTEGRATIONS,
  setViewportSize,
  settle,
  type FixtureOptions,
  type Integration
} from './harness';

/** The suite needs WebGL, so it is skipped on other devices. */
const webglDescribe = device.type === 'webgl' ? describe : describe.skip;

/** A resize sequence, run on each integration it applies to. */
type Scenario = {
  /** Names the scenario in test names and `KNOWN_FAILURES` keys. */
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
    name: 'mounted while hidden, then shown',
    issues: '#10076 #10599 #10842',
    options: {hidden: true},
    async run(fixture) {
      fixture.container.style.display = 'block';
      await fixture.waitForDeck();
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
  }
];

/** A known failure: its issue, and the messages its case fails with. */
type KnownFailure = {issue: string; messages: RegExp[]};

/**
 * Known failures on this branch. A key is `integration | scenario`, for every pixel ratio, or
 * `integration | scenario | dpr N` for one. The case passes only while it fails, and every failure
 * matches one of `messages`, so a new failure still shows. Remove an entry once its case passes.
 */
const KNOWN_FAILURES: Record<string, KnownFailure> = {
  // The interleaved overlay keeps the drawing buffer size from before the resize. On MapLibre,
  // its markers are then missing from the map's canvas too
  'maplibre-interleaved | overlay re-added after the map resized without it': {
    issue: '#10688',
    messages: [/^drawing buffer \d+x\d+, canvas \d+x\d+$/, /^marker \d not drawn at /]
  },
  'mapbox-interleaved | overlay re-added after the map resized without it': {
    issue: '#10688',
    messages: [/^drawing buffer \d+x\d+, canvas \d+x\d+$/]
  },
  // The overlay never gets a viewport, so Deck never draws
  'mapbox-overlaid | mounted while hidden, then shown': {
    issue: 'no issue yet',
    messages: [/^Timed out waiting for mapbox-overlaid: Deck initialized$/]
  }
};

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
 * Runs a case with a known failure. It passes only while it fails, and only with failures that
 * match one of its known messages, so a new failure next to the known one still shows.
 */
async function runKnownCase(
  integration: Integration,
  scenario: Scenario,
  known: KnownFailure
): Promise<void> {
  const failures = await getCaseFailures(integration, scenario, true);
  expect(failures, 'The known failure passes now: remove it from KNOWN_FAILURES').not.toEqual([]);
  const unknown = failures.filter(
    failure => !known.messages.some(message => message.test(failure))
  );
  expect(unknown, unknown.join('; ')).toEqual([]);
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
      const key = `${integration} | ${scenario.name}`;
      const known = KNOWN_FAILURES[`${key} | dpr ${DPR}`] ?? KNOWN_FAILURES[key];
      if (known) {
        test(`${name} [known: ${known.issue}]`, () => runKnownCase(integration, scenario, known));
      } else {
        test(name, () => runCase(integration, scenario, true));
      }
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
