// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {LayerTestCase, testLayerAsync} from '@deck.gl/test-utils/vitest';
import {Tile3DLayer} from '@deck.gl/geo-layers';
import {LayerExtension, WebMercatorViewport} from '@deck.gl/core';

/** An extension that adds nothing to the layer, for comparing extensions by class and options */
class TestExtension extends LayerExtension<{size: number}> {
  static extensionName = 'TestExtension';
}

/**
 * Loads the test tileset with `initial` overrides for the scenegraph sub layers, updates it
 * with `next`, and returns how many sub layers the update rebuilt and the first child's props.
 */
async function updateSubLayerProps(
  initial: Record<string, unknown>,
  next: Record<string, unknown>
): Promise<{rebuilt: number; childProps: Record<string, any> | null}> {
  const getSubLayer = vi.spyOn(Tile3DLayer.prototype as any, '_getSubLayer');
  let callsAfterLoad = 0;
  let rebuilt = -1;
  let childProps: Record<string, any> | null = null;

  const testCases: LayerTestCase<Tile3DLayer>[] = [
    {
      title: 'initial load',
      props: {
        id: 'tile-3d-sublayer-props',
        data: './test/data/3d-tiles/tileset.json',
        _subLayerProps: {scenegraph: initial}
      },
      onAfterUpdate: ({layer}) => {
        if (layer.isLoaded) {
          callsAfterLoad = getSubLayer.mock.calls.length;
        }
      }
    },
    {
      title: 'update _subLayerProps',
      updateProps: {_subLayerProps: {scenegraph: next}},
      onAfterUpdate: ({layer, subLayers}) => {
        expect(layer.isLoaded, 'the tileset is loaded before the update').toBe(true);
        expect(callsAfterLoad, 'loaded at least one tile').toBeGreaterThan(0);
        rebuilt = getSubLayer.mock.calls.length - callsAfterLoad;
        childProps = subLayers[0]?.props ?? null;
      }
    }
  ];

  try {
    await testLayerAsync({
      Layer: Tile3DLayer,
      viewport: new WebMercatorViewport({
        width: 400,
        height: 300,
        longitude: -75.61209423,
        latitude: 40.042530625,
        zoom: 12
      }),
      testCases,
      onError: err => expect(err).toBeFalsy()
    });
  } finally {
    getSubLayer.mockRestore();
  }
  return {rebuilt, childProps};
}

test('Tile3DLayer#equal _subLayerProps do not rebuild the sub layers', async () => {
  const {rebuilt} = await updateSubLayerProps(
    {opacity: 0.5, sizeScale: 2, getColor: [255, 0, 0, 255], updateTriggers: {getColor: 1}},
    {opacity: 0.5, sizeScale: 2, getColor: [255, 0, 0, 255], updateTriggers: {getColor: 1}}
  );
  expect(rebuilt, 'sub layers rebuilt by an equal scalar, array and updateTriggers').toBe(0);
});

test('Tile3DLayer#a changed _subLayerProps value reaches the sub layer', async () => {
  const {rebuilt, childProps} = await updateSubLayerProps({opacity: 0.5}, {opacity: 0.25});
  expect(rebuilt, 'sub layers rebuilt by a changed value').toBeGreaterThan(0);
  expect(childProps?.opacity, 'the child receives the new value').toBe(0.25);
});

test('Tile3DLayer#a new promise in _subLayerProps is a change', async () => {
  const {rebuilt} = await updateSubLayerProps(
    {extraData: Promise.resolve(null)},
    {extraData: Promise.resolve(null)}
  );
  expect(rebuilt, 'sub layers rebuilt by a different promise').toBeGreaterThan(0);
});

test('Tile3DLayer#equal extensions in _subLayerProps do not rebuild the sub layers', async () => {
  const equal = await updateSubLayerProps(
    {extensions: [new TestExtension({size: 1})]},
    {extensions: [new TestExtension({size: 1})]}
  );
  expect(equal.rebuilt, 'sub layers rebuilt by a new extension with equal options').toBe(0);

  const changed = await updateSubLayerProps(
    {extensions: [new TestExtension({size: 1})]},
    {extensions: [new TestExtension({size: 2})]}
  );
  expect(changed.rebuilt, 'sub layers rebuilt by different options').toBeGreaterThan(0);
});
