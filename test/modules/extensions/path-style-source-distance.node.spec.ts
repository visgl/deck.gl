// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {WebMercatorViewport} from '@deck.gl/core';
import {PathStyleExtension} from '@deck.gl/extensions';
import {PathLayer} from '@deck.gl/layers';
import {testLayer} from '@deck.gl/test-utils/vitest';

/** One source path and its cumulative source distances in metres. */
type SourceDistanceRow = {path: number[][]; distances: number[]};

/** Creates a Web Mercator viewport above the auto-offset zoom at the given latitude. */
function createViewport(latitude: number): WebMercatorViewport {
  return new WebMercatorViewport({width: 800, height: 600, longitude: -122.45, latitude, zoom: 14});
}

test('PathStyleExtension#source distance metrics ignore viewport pan', () => {
  const data: SourceDistanceRow[] = [
    {
      path: [
        [-122.46, 37.9],
        [-122.45, 37.91],
        [-122.44, 37.92]
      ],
      distances: [0, 1000, 2000]
    }
  ];
  let accessorCalls = 0;

  testLayer({
    Layer: PathLayer,
    viewport: createViewport(37.78),
    testCases: [
      {
        props: {
          data,
          getPath: (row: SourceDistanceRow) => row.path,
          _getDashSourceDistances: (row: SourceDistanceRow) => {
            accessorCalls++;
            return row.distances;
          },
          extensions: [new PathStyleExtension({dashMode: 'path', _dashSourceDistance: true})]
        },
        onAfterUpdate: () => {
          expect(accessorCalls, 'initial update reads source distances').toBe(1);
        }
      },
      {
        // At zoom 12 and above, a latitude pan changes the Web Mercator auto-offset scale.
        viewport: createViewport(38),
        onAfterUpdate: () => {
          expect(accessorCalls, 'latitude pan does not read source distances again').toBe(1);
        }
      }
    ],
    onError: error => expect(error, error?.message).toBeFalsy()
  });
});
