// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, FlyToInterpolator, MapView, WebMercatorViewport} from '@deck.gl/core';
import type {MapViewState} from '@deck.gl/core';
import {PolygonLayer, ScatterplotLayer} from '@deck.gl/layers';
import {_Tile2DLayer as Tile2DLayer} from '@deck.gl/geo-layers';
import type {TileLoadProps} from '@loaders.gl/tiles/tileset-2d';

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
let run: {
  /** When the camera stopped, or null during the flight. */
  stopTime: number | null;
  /** When every destination tile had loaded, or null while some are missing. */
  loadTime: number | null;
  /** Longest gap between animation frames up to the frame that follows the camera stop. */
  longestFrame: number;
  /** The settings the run started with, which its tiles and its result row both use. */
  settings: ReturnType<typeof readSettings>;
  /** Ids of the tiles that cover the destination, as `z/x/y`. */
  destinationTileIds: string[];
} | null = null;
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

/**
 * Stands in for a tile server: answers after the run's latency with synthetic content. It takes
 * the settings of its run, so a control changed while tiles load does not mix into the run.
 */
async function getTileData(
  {index, bbox, signal}: TileLoadProps,
  {latency, pointsPerTile}: ReturnType<typeof readSettings>
): Promise<TileContent> {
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
function finishRunIfDone(): void {
  if (!run || run.stopTime === null || run.loadTime === null) {
    return;
  }
  results.unshift({
    settings: describeSettings(run.settings),
    requests: counters.requests,
    aborted: counters.aborted,
    fullDetailAfterStop: Math.round(run.loadTime - run.stopTime),
    longestFrame: Math.round(run.longestFrame)
  });
  run = null;
  renderResults();
}

/**
 * Lists the tiles that cover the destination at its zoom, as `z/x/y`. The run compares them with
 * the tileset's cache, so it knows when the destination has loaded whatever the camera shows.
 */
function getDestinationTileIds(): string[] {
  /** The viewport the camera stops at. */
  const viewport = new WebMercatorViewport({
    ...END_VIEW_STATE,
    width: deck.width,
    height: deck.height
  });
  const [west, south, east, north] = viewport.getBounds();
  const z = Math.round(END_VIEW_STATE.zoom);
  const scale = 2 ** z;
  /** Tile column of a longitude. */
  const column = (longitude: number) => Math.floor(((longitude + 180) / 360) * scale);
  /** Tile row of a latitude. */
  const row = (latitude: number) =>
    Math.floor(((1 - Math.asinh(Math.tan((latitude * Math.PI) / 180)) / Math.PI) / 2) * scale);
  const ids: string[] = [];
  for (let x = column(west); x <= column(east); x++) {
    for (let y = row(north); y <= row(south); y++) {
      ids.push(`${z}/${x}/${y}`);
    }
  }
  return ids;
}

/** Whether every destination tile of the run is in the tileset's cache and loaded. */
function isDestinationLoaded(): boolean {
  /** The tiles the tileset holds, by `z/x/y`. */
  const loaded = new Set<string>();
  for (const tile of liveLayer?.state?.tileset?.tiles ?? []) {
    if (tile.contentReady) {
      loaded.add(`${tile.index.z}/${tile.index.x}/${tile.index.y}`);
    }
  }
  return Boolean(run?.destinationTileIds.every(id => loaded.has(id)));
}

/**
 * `Tile2DLayer` that exposes its live instance, so the frame loop can read its tileset.
 * `onViewportLoad` and `isLoaded` can't time the arrival: they describe the view the camera shows,
 * and with preloading the destination can finish loading while the flight still shows other tiles.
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

/** Builds the tile layer for a run with the current settings. */
function createLayer(settings: ReturnType<typeof readSettings>, onViewportLoad: () => void) {
  return new TimedTile2DLayer({
    id: `tiles-${runId}`,
    data: 'synthetic://{z}/{x}/{y}',
    getTileData: (tile: TileLoadProps) => getTileData(tile, settings),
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
  runId++;
  run = null;
  let flying = false;
  const fly = () => {
    if (flying) {
      return;
    }
    flying = true;
    counters.requests = 0;
    counters.aborted = 0;
    run = {
      stopTime: null,
      loadTime: null,
      longestFrame: 0,
      settings,
      destinationTileIds: getDestinationTileIds()
    };
    deck.setProps({
      initialViewState: {
        ...END_VIEW_STATE,
        transitionDuration: FLIGHT_DURATION,
        transitionInterpolator: new FlyToInterpolator(),
        onTransitionEnd: () => {
          if (run) {
            run.stopTime = performance.now();
            finishRunIfDone();
          }
        }
      }
    });
  };
  deck.setProps({
    // Deck ignores an `initialViewState` equal to the last one. `transitionDuration` makes this
    // differ from the constructor's, so the camera returns to the start after a pan or zoom.
    initialViewState: {...START_VIEW_STATE, transitionDuration: 0},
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

/** Updates the live counters, and tracks the longest frame and the destination of the run. */
function trackFrames(): void {
  let lastTime = performance.now();
  const onFrame = (time: number) => {
    if (run) {
      // Count the frame that crosses the camera stop too: creating the arrival's tiles can
      // block it, and the stop is recorded before this callback sees it.
      if (run.stopTime === null || lastTime < run.stopTime) {
        run.longestFrame = Math.max(run.longestFrame, time - lastTime);
      }
      if (run.loadTime === null && isDestinationLoaded()) {
        run.loadTime = performance.now();
        finishRunIfDone();
      }
    }
    lastTime = time;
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
