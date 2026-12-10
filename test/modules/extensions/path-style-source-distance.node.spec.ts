// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {log, WebMercatorViewport} from '@deck.gl/core';
import {PathStyleExtension} from '@deck.gl/extensions';
import {PathLayer} from '@deck.gl/layers';
import {testLayer} from '@deck.gl/test-utils/vitest';

/** One source path and its cumulative source distances in meters. */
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

test.each([
  {
    path: [
      [0, 0],
      [1, 0],
      [2, 0]
    ],
    distances: [0, 1],
    topology: 'open'
  },
  {
    path: [
      [0, 0],
      [1, 0],
      [2, 0],
      [0, 0]
    ],
    distances: [0, 1, 2, 4],
    topology: 'loop'
  },
  {
    path: [
      [179, 0],
      [-179, 0]
    ],
    distances: [0, 1],
    topology: 'wrapped'
  }
])('PathStyleExtension#warns and falls back for $topology paths', row => {
  const wrapLongitude = row.topology === 'wrapped';
  const rows = [
    row,
    {
      path: [
        [0, 0],
        [1, 0]
      ],
      distances: [20, 30]
    }
  ];
  const emitWarning = vi.fn();
  const warn = vi.spyOn(log, 'warn').mockReturnValue(emitWarning);
  let renderedMetrics: Float32Array;
  try {
    testLayer({
      Layer: PathLayer,
      viewport: wrapLongitude ? createViewport(0) : undefined,
      testCases: [
        {
          props: {
            data: rows,
            getPath: object => object.path,
            _getDashSourceDistances: object => object.distances,
            positionFormat: 'XY',
            coordinateSystem: wrapLongitude ? 'EPSG:4326' : 'cartesian',
            wrapLongitude,
            extensions: [new PathStyleExtension({dashMode: 'path'})]
          },
          onAfterUpdate: ({layer}) => {
            const {value, startIndices} = layer
              .getAttributeManager()!
              .getAttributes().instanceDashOffsets;
            renderedMetrics = (value as Float32Array).slice(0, startIndices![1] * 2);
          }
        },
        {
          updateProps: {
            extensions: [new PathStyleExtension({dashMode: 'path', _dashSourceDistance: true})]
          },
          onAfterUpdate: ({layer}) => {
            const {value, startIndices} = layer
              .getAttributeManager()!
              .getAttributes().instanceDashOffsets;
            const rowEnd = startIndices![1] * 3;
            const fallback = Array.from(value.slice(0, rowEnd));
            expect(fallback.filter((_, index) => index % 3 !== 2)).toEqual(
              Array.from(renderedMetrics)
            );
            expect(fallback.filter((_, index) => index % 3 === 2)).toEqual(
              Array(rowEnd / 3).fill(-1)
            );
            expect(Array.from(value.slice(rowEnd, startIndices![2] * 3))).toEqual([
              20, 30, 10, 0, 0, 0
            ]);
          }
        }
      ],
      onError: error => expect(error, error?.message).toBeFalsy()
    });
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith('PathStyleExtension: source distances skipped');
    expect(emitWarning).toHaveBeenCalledOnce();
  } finally {
    warn.mockRestore();
  }
});

test('PathStyleExtension#rendered fallback metrics track viewport pan', () => {
  const data: SourceDistanceRow[] = [
    {
      path: [
        [-122.46, 37.9],
        [-122.45, 37.91],
        [-122.44, 37.92]
      ],
      distances: [0, 1000]
    }
  ];
  let initialLength: number;
  testLayer({
    Layer: PathLayer,
    viewport: createViewport(37.78),
    testCases: [
      {
        props: {
          data,
          getPath: (row: SourceDistanceRow) => row.path,
          _getDashSourceDistances: (row: SourceDistanceRow) => row.distances,
          extensions: [new PathStyleExtension({dashMode: 'path', _dashSourceDistance: true})]
        },
        onAfterUpdate: ({layer}) => {
          const {value} = layer.getAttributeManager()!.getAttributes().instanceDashOffsets;
          expect(value[2]).toBe(-1);
          initialLength = value[1];
        }
      },
      {
        viewport: createViewport(38),
        onAfterUpdate: ({layer}) => {
          const {value} = layer.getAttributeManager()!.getAttributes().instanceDashOffsets;
          expect(value[2]).toBe(-1);
          expect(value[1]).not.toBe(initialLength);
        }
      }
    ],
    onError: error => expect(error, error?.message).toBeFalsy()
  });
});
