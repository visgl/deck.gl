// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, beforeAll, expect, test, vi} from 'vitest';
import {
  CompositeLayer,
  LayerManager,
  WebMercatorViewport,
  _CustomProjectionView as CustomProjectionView,
  log,
  type Layer,
  type Viewport
} from '@deck.gl/core';
import {BitmapLayer, type BitmapLayerProps} from '@deck.gl/layers';
import {device} from '@deck.gl/test-utils/vitest';

/** Polar stereographic grid of sea ice data (EPSG:3412). */
const SEA_ICE_CRS =
  '+proj=stere +lat_0=-90 +lat_ts=-70 +lon_0=0 +a=6378273 +b=6356889.449 +units=m +no_defs';
/** Antarctic polar stereographic (EPSG:3031): the sea ice grid at another scale. */
const ANTARCTIC_STEREOGRAPHIC =
  '+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +datum=WGS84 +units=m +no_defs';
/** South polar equal area: bends a stereographic grid. */
const ANTARCTIC_EQUAL_AREA = '+proj=laea +lat_0=-90 +lon_0=0 +datum=WGS84 +units=m +no_defs';

/** The full sea ice grid, in meters of its CRS. */
const seaIce: Partial<BitmapLayerProps> = {
  coordinateSystem: SEA_ICE_CRS as any,
  bounds: [-3950000, -3950000, 3950000, 4350000]
};

// A layer waits for a source CRS that is not loaded yet.
beforeAll(async () => {
  await new CustomProjectionView({crs: SEA_ICE_CRS}).initialize();
});

afterEach(() => vi.restoreAllMocks());

/** Creates the viewport of a custom projection view. */
async function getProjectedViewport(crs: string, resolution = 0): Promise<Viewport> {
  const view = new CustomProjectionView({crs, resolution});
  await view.initialize();
  return view.makeViewport({
    width: 800,
    height: 600,
    viewState: {center: [0, -90, 0], zoom: 0}
  })!;
}

/** Returns the warnings of a layer, or of a bitmap layer with the given props, in a viewport. */
function getWarnings(viewport: Viewport, input: Layer | Partial<BitmapLayerProps>): string[] {
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  const manager = new LayerManager(device, {viewport});
  manager.setProps({
    onError: error => {
      throw error;
    }
  });
  try {
    const layer =
      input instanceof CompositeLayer
        ? input
        : new BitmapLayer({id: 'image', ...input} as BitmapLayerProps);
    manager.setLayers([layer]);
    return warn.mock.calls.map(([message]) => String(message));
  } finally {
    manager.finalize();
  }
}

test('warns when a projection bends an image that is drawn as one quad', async () => {
  const warnings = getWarnings(await getProjectedViewport(ANTARCTIC_EQUAL_AREA), seaIce);
  expect(warnings).toHaveLength(1);
  expect(warnings[0]).toMatch(/^image: .*`resolution`.*`_projectionTolerance`/);
});

test('gives equal warnings for the bitmaps of one composite layer', async () => {
  /** Draws the same image in two sublayers, as a tile layer does with its tiles. */
  class Tiles extends CompositeLayer {
    /** Name that identifies the layer. */
    static layerName = 'Tiles';
    /** Creates the two bitmaps. */
    renderLayers() {
      return [0, 1].map(i => new BitmapLayer({id: `tile-${i}`, ...seaIce} as BitmapLayerProps));
    }
  }
  const viewport = await getProjectedViewport(ANTARCTIC_EQUAL_AREA);
  const warnings = getWarnings(viewport, new Tiles({id: 'tiles'}));
  // The logger shows equal messages once.
  expect(warnings).toHaveLength(2);
  expect(new Set(warnings).size).toBe(1);
  expect(warnings[0]).toMatch(/^tiles: /);
});

test('does not warn when the view CRS only scales the CRS of the image', async () => {
  const viewport = await getProjectedViewport(ANTARCTIC_STEREOGRAPHIC);
  expect(getWarnings(viewport, seaIce)).toEqual([]);
});

test('does not warn for a small tile in another CRS', async () => {
  // One Web Mercator tile at zoom 8, in degrees.
  const viewport = await getProjectedViewport(ANTARCTIC_EQUAL_AREA);
  expect(getWarnings(viewport, {bounds: [0, -70.6, 1.40625, -70.1]})).toEqual([]);
});

test('does not warn when a resolution or a tolerance refines the image', async () => {
  const [refined, flat] = await Promise.all([
    getProjectedViewport(ANTARCTIC_EQUAL_AREA, 72),
    getProjectedViewport(ANTARCTIC_EQUAL_AREA)
  ]);
  expect(getWarnings(refined, seaIce)).toEqual([]);
  expect(getWarnings(flat, {...seaIce, _projectionTolerance: 10000})).toEqual([]);
});

test('does not warn in a Web Mercator view', () => {
  const viewport = new WebMercatorViewport({width: 800, height: 600, longitude: 0, latitude: 0});
  expect(getWarnings(viewport, {bounds: [-180, -80, 180, 80]})).toEqual([]);
});
