// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {LayerTestCase, testLayerAsync} from '@deck.gl/test-utils/vitest';
import {Tile3DLayer} from '@deck.gl/geo-layers';
import {WebMercatorViewport} from '@deck.gl/core';

test('Tile3DLayer#equal _subLayerProps do not rebuild the sub layers', async () => {
  const makeSubLayerProps = () => ({scenegraph: {opacity: 0.5}});
  const getSubLayer = vi.spyOn(Tile3DLayer.prototype as any, '_getSubLayer');
  let callsAfterLoad = 0;
  let rendersAfterLoad = 0;

  const testCases: LayerTestCase<Tile3DLayer>[] = [
    {
      title: 'initial load',
      props: {
        id: 'tile-3d-sublayer-props',
        data: './test/data/3d-tiles/tileset.json',
        _subLayerProps: makeSubLayerProps()
      },
      onAfterUpdate: ({layer}) => {
        if (layer.isLoaded) {
          callsAfterLoad = getSubLayer.mock.calls.length;
          rendersAfterLoad++;
        }
      }
    },
    {
      title: 'a new _subLayerProps object with the same content',
      updateProps: {_subLayerProps: makeSubLayerProps()},
      onAfterUpdate: ({layer}) => {
        expect(layer.isLoaded, 'the tileset is loaded before the update').toBe(true);
        expect(callsAfterLoad, 'loaded at least one tile').toBeGreaterThan(0);
        expect(
          getSubLayer.mock.calls.length - callsAfterLoad,
          'sub layers rebuilt by an update that changes nothing'
        ).toBe(0);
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
});
