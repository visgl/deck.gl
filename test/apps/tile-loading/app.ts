// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, FlyToInterpolator, MapView} from '@deck.gl/core';
import type {MapViewState} from '@deck.gl/core';
import {PolygonLayer, ScatterplotLayer} from '@deck.gl/layers';
import {Tile2DLayer} from '@deck.gl/proposals/layers';
import type {TileLoadProps} from '@deck.gl/geo-layers';

/** Content of one synthetic tile. */
type TileContent = {
  /** Source zoom of the tile, used for its color. */
  z: number;
  /** Corners of the tile bounds. */
  polygon: [number, number][];
  /** Random points inside the tile that make its sublayers costly to create. */
  points: [number, number][];
};

/** One completed flight, as listed in the results table. */
type RunResult = {
  /** Settings the flight ran with. */
  settings: string;
  /** Tile requests started during the flight. */
  requests: number;
  /** Requests aborted during the flight. */
  aborted: number;
  /** Milliseconds from the camera stop to a fully loaded destination; negative if earlier. */
  fullDetailAfterStop: number | null;
  /** Longest gap between animation frames during the flight, in milliseconds. */
  longestFrame: number;
};

/** Where every run starts. */
const START_VIEW_STATE: MapViewState = {longitude: -95, latitude: 38, zoom: 4};
/** Where every run ends. */
const END_VIEW_STATE: MapViewState = {longitude: -73.985, latitude: 40.758, zoom: 14};
/** Duration of the flight in milliseconds. */
const FLIGHT_DURATION = 4000;
/** Fill colors by zoom, cycling every eight levels. */
const ZOOM_COLORS: [number, number, number][] = [
  [68, 119, 170],
  [102, 204, 238],
  [34, 136, 51],
  [204, 187, 68],
  [238, 102, 119],
  [170, 51, 119],
  [0, 153, 136],
  [238, 153, 51]
];

/** Live counters for the current flight. */
const counters = {requests: 0, aborted: 0, inFlight: 0};
/** State of the run in progress. */
let run: {stopTime: number | null; loadTime: number | null; longestFrame: number} | null = null;
/** Increments for every run, so that each run gets a new layer and a cold cache. */
let runId = 0;
/** Completed runs, newest first. */
const results: RunResult[] = [];

/** Reads the value of a form control in the panel. */
function readControl(id: string): HTMLInputElement | HTMLSelectElement {
  return document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
}

/** Reads the panel settings that become layer props. */
function readSettings() {
  return {
    coverage: (readControl('coverage') as HTMLInputElement).checked,
    pacing: (readControl('pacing') as HTMLInputElement).checked,
    preload: (readControl('preload') as HTMLInputElement).checked,
    latency: Number(readControl('latency').value),
    maxRequests: Number(readControl('max-requests').value),
    pointsPerTile: Number(readControl('points').value)
  };
}

/** Describes the settings in one line for the results table. */
function describeSettings(settings: ReturnType<typeof readSettings>): string {
  const features = [
    settings.coverage && 'coverage',
    settings.pacing && 'pacing',
    settings.preload && 'preload'
  ].filter(Boolean);
  return `${features.join(' + ') || 'baseline'} · ${settings.latency} ms · ${settings.maxRequests} req · ${settings.pointsPerTile} pts`;
}

/** Resolves after `ms` milliseconds, or rejects when the signal aborts. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
}

/** Stands in for a tile server: answers after the configured latency with synthetic content. */
async function getTileData({index, bbox, signal}: TileLoadProps): Promise<TileContent> {
  const {latency, pointsPerTile} = readSettings();
  const {west, south, east, north} = bbox as {
    west: number;
    south: number;
    east: number;
    north: number;
  };
  counters.requests++;
  counters.inFlight++;
  try {
    await wait(latency, signal);
  } catch (error) {
    counters.aborted++;
    throw error;
  } finally {
    counters.inFlight--;
  }
  const points: [number, number][] = [];
  for (let i = 0; i < pointsPerTile; i++) {
    points.push([west + Math.random() * (east - west), south + Math.random() * (north - south)]);
  }
  return {
    z: index.z,
    polygon: [
      [west, north],
      [east, north],
      [east, south],
      [west, south]
    ],
    points
  };
}

/** Draws a tile as a polygon colored by zoom, with its points on top. */
function renderTile(props: {id: string; data: TileContent}) {
  const {id, data} = props;
  const color = ZOOM_COLORS[data.z % ZOOM_COLORS.length];
  return [
    new PolygonLayer<TileContent>({
      id: `${id}-bounds`,
      data: [data],
      getPolygon: d => d.polygon,
      getFillColor: [...color, 200],
      getLineColor: [255, 255, 255, 160],
      lineWidthUnits: 'pixels',
      getLineWidth: 1
    }),
    data.points.length > 0 &&
      new ScatterplotLayer<[number, number]>({
        id: `${id}-points`,
        data: data.points,
        getPosition: d => d,
        getFillColor: [255, 255, 255, 90],
        radiusUnits: 'pixels',
        getRadius: 1
      })
  ];
}

/** Records a run once both the camera stop and the full load of the destination are known. */
function finishRunIfDone(settings: ReturnType<typeof readSettings>): void {
  if (!run || run.stopTime === null || run.loadTime === null) {
    return;
  }
  results.unshift({
    settings: describeSettings(settings),
    requests: counters.requests,
    aborted: counters.aborted,
    fullDetailAfterStop: Math.round(run.loadTime - run.stopTime),
    longestFrame: Math.round(run.longestFrame)
  });
  run = null;
  renderResults();
}

/**
 * `Tile2DLayer` that exposes its live instance, so the frame loop can read `isLoaded`.
 * `onViewportLoad` can't time the arrival: with preloading, the destination is already loaded on
 * a frame before the camera stops, and the callback doesn't fire again for an unchanged view.
 */
class TimedTile2DLayer extends Tile2DLayer<TileContent> {
  static layerName = 'TimedTile2DLayer';

  /** Records this instance as the live layer, then renders the tiles. */
  renderLayers() {
    liveLayer = this;
    return super.renderLayers();
  }
}

/** The tile layer instance that rendered last. */
let liveLayer: TimedTile2DLayer | null = null;

/** Time at which the layer last became fully loaded, or null while tiles are missing. */
let loadedSince: number | null = null;

/** Tracks the load state of the layer, and completes the run once the destination has loaded. */
function onLoadStateChange(isLoaded: boolean): void {
  if (!isLoaded) {
    loadedSince = null;
    return;
  }
  loadedSince ??= performance.now();
  if (run && run.stopTime !== null && run.loadTime === null) {
    run.loadTime = loadedSince;
    finishRunIfDone(lastSettings);
  }
}

/** Settings of the run in progress. */
let lastSettings = readSettings();

/** Builds the tile layer for a run with the current settings. */
function createLayer(settings: ReturnType<typeof readSettings>, onViewportLoad: () => void) {
  return new TimedTile2DLayer({
    id: `tiles-${runId}`,
    data: 'synthetic://{z}/{x}/{y}',
    getTileData,
    renderSubLayers: renderTile as any,
    maxRequests: settings.maxRequests,
    maxZoom: 16,
    lodStrategy: settings.coverage ? 'coverage' : 'none',
    ...(settings.pacing ? {_maxNewTilesPerFrame: 2} : {}),
    _preloadTransitionTarget: settings.preload,
    onViewportLoad
  });
}

const deck = new Deck({
  parent: document.getElementById('map') as HTMLDivElement,
  views: new MapView({repeat: false}),
  initialViewState: START_VIEW_STATE,
  controller: true,
  layers: []
});

/** Starts a run: a cold cache at the start view, then a fly-to once the start view has loaded. */
function startRun(): void {
  const settings = readSettings();
  lastSettings = settings;
  runId++;
  run = null;
  loadedSince = null;
  let flying = false;
  const fly = () => {
    if (flying) {
      return;
    }
    flying = true;
    counters.requests = 0;
    counters.aborted = 0;
    run = {stopTime: null, loadTime: null, longestFrame: 0};
    deck.setProps({
      initialViewState: {
        ...END_VIEW_STATE,
        transitionDuration: FLIGHT_DURATION,
        transitionInterpolator: new FlyToInterpolator(),
        onTransitionEnd: () => {
          if (run) {
            run.stopTime = performance.now();
            if (loadedSince !== null) {
              run.loadTime = loadedSince;
            }
            finishRunIfDone(settings);
          }
        }
      }
    });
  };
  deck.setProps({
    initialViewState: {...START_VIEW_STATE},
    layers: [createLayer(settings, fly)]
  });
}

/** Fills the results table. */
function renderResults(): void {
  const body = document.getElementById('results') as HTMLTableSectionElement;
  body.innerHTML = results
    .map(
      result =>
        `<tr><td>${result.settings}</td><td>${result.requests}</td><td>${result.aborted}</td>` +
        `<td>${result.fullDetailAfterStop ?? '–'}</td><td>${result.longestFrame}</td></tr>`
    )
    .join('');
}

/** Updates the live counters and tracks the longest frame of the run in progress. */
function trackFrames(): void {
  let lastTime = performance.now();
  const onFrame = (time: number) => {
    if (run && run.stopTime === null) {
      run.longestFrame = Math.max(run.longestFrame, time - lastTime);
    }
    lastTime = time;
    if (liveLayer) {
      onLoadStateChange(liveLayer.isLoaded);
    }
    (document.getElementById('live') as HTMLElement).textContent =
      `requests ${counters.requests} · in flight ${counters.inFlight} · aborted ${counters.aborted}`;
    requestAnimationFrame(onFrame);
  };
  requestAnimationFrame(onFrame);
}

(document.getElementById('run') as HTMLButtonElement).addEventListener('click', startRun);
(document.getElementById('clear') as HTMLButtonElement).addEventListener('click', () => {
  results.length = 0;
  renderResults();
});
trackFrames();
deck.setProps({layers: [createLayer(readSettings(), () => {})]});
