// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {beforeEach, describe, expect, test, vi} from 'vitest';

const loadModules = vi.fn();

vi.mock('esri-loader', () => ({loadModules}));

/** Stand-in for an ArcGIS base class: `createSubclass` returns a new constructor. */
function createArcGISClass() {
  return {createSubclass: () => function ArcGISSubclass() {}};
}

const Accessor = createArcGISClass();
const Layer = createArcGISClass();
const BaseLayerViewGL2D = createArcGISClass();
const RenderNode = createArcGISClass();

/** Imports a fresh copy of load-modules, so its module cache starts empty. */
async function importLoadModules() {
  vi.resetModules();
  return await import('@deck.gl/arcgis/load-modules');
}

describe('loadArcGISModules', () => {
  beforeEach(() => {
    loadModules.mockReset();
    loadModules.mockImplementation(async (names: string[]) =>
      names.length === 4 ? [Layer, Accessor, BaseLayerViewGL2D, RenderNode] : names
    );
  });

  test('loads an ArcGIS version that has RenderNode by default', async () => {
    const {loadArcGISModules, DEFAULT_ARCGIS_VERSION} = await importLoadModules();
    const result = await loadArcGISModules(['esri/Map']);

    expect(loadModules).toHaveBeenCalledTimes(2);
    for (const [, options] of loadModules.mock.calls) {
      expect(options).toEqual({version: DEFAULT_ARCGIS_VERSION});
    }
    expect(result.modules).toEqual(['esri/Map']);
    expect(result.DeckLayer).toBeTypeOf('function');
    expect(result.DeckRenderer).toBeTypeOf('function');
  });

  test('the default version is 4.29 or later, which has RenderNode', async () => {
    const {DEFAULT_ARCGIS_VERSION} = await importLoadModules();
    const [major, minor] = DEFAULT_ARCGIS_VERSION.split('.').map(Number);

    expect(major > 4 || (major === 4 && minor >= 29)).toBe(true);
  });

  test('keeps other options next to the default version', async () => {
    const {loadArcGISModules, DEFAULT_ARCGIS_VERSION} = await importLoadModules();
    await loadArcGISModules(['esri/Map'], {css: true});

    expect(loadModules.mock.calls[0][1]).toEqual({css: true, version: DEFAULT_ARCGIS_VERSION});
  });

  test.each([[{version: '4.30'}], [{url: 'https://js.arcgis.com/4.32/'}]])(
    'passes %o through unchanged',
    async options => {
      const {loadArcGISModules} = await importLoadModules();
      await loadArcGISModules(['esri/Map'], options);

      expect(loadModules.mock.calls[0][1]).toEqual(options);
    }
  );
});
