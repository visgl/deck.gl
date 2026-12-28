// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {
  _CustomProjectionView as CustomProjectionView,
  log,
  WebMercatorViewport
} from '@deck.gl/core';
import {validateProps} from '@deck.gl/core/lifecycle/props';
import {PathStyleExtension} from '@deck.gl/extensions';
import {PathLayer} from '@deck.gl/layers';
import {testLayer} from '@deck.gl/test-utils/vitest';
import {Matrix4} from '@math.gl/core/matrix';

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

const TWO_VERTEX_ROW = [
  [0, 0],
  [1, 0]
];

test('PathStyleExtension#constant source distances are valid and update the dash metrics', () => {
  const getMetrics = (layer: PathLayer) =>
    Array.from(layer.getAttributeManager()!.getAttributes().instanceDashOffsets.value!.slice(0, 3));
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  try {
    testLayer({
      Layer: PathLayer,
      testCases: [
        {
          props: {
            data: [TWO_VERTEX_ROW],
            getPath: (row: number[][]) => row,
            _getDashSourceDistances: [0, 100],
            coordinateSystem: 'cartesian',
            extensions: [new PathStyleExtension({dashMode: 'path', _dashSourceDistance: true})]
          },
          onAfterUpdate: ({layer}) => {
            expect(getMetrics(layer as PathLayer)).toEqual([0, 100, 100]);
          }
        },
        {
          updateProps: {_getDashSourceDistances: [5, 105]},
          onAfterUpdate: ({layer}) => {
            expect(getMetrics(layer as PathLayer)).toEqual([5, 105, 100]);
          }
        }
      ],
      onError: error => expect(error, error?.message).toBeFalsy()
    });
  } finally {
    warn.mockRestore();
  }

  const layer = new PathLayer({
    id: 'constant-source-distances',
    data: [],
    extensions: [new PathStyleExtension({dashMode: 'path', _dashSourceDistance: true})],
    _getDashSourceDistances: [0, 100]
  } as any);
  expect(() => validateProps(layer.props)).not.toThrow();
});

test('PathStyleExtension#binary source distances use the offset and the stride', () => {
  testLayer({
    Layer: PathLayer,
    testCases: [
      {
        props: {
          data: {
            length: 2,
            startIndices: [0, 2, 4],
            attributes: {
              getPath: {value: new Float32Array([0, 0, 1, 0, 1, 0, 2, 0]), size: 2},
              _getDashSourceDistances: {
                value: new Float32Array([99, 0, 99, 10, 99, 10, 99, 20]),
                size: 1,
                offset: 4,
                stride: 8
              }
            }
          },
          _pathType: 'open',
          positionFormat: 'XY',
          coordinateSystem: 'cartesian',
          extensions: [new PathStyleExtension({dashMode: 'path', _dashSourceDistance: true})]
        } as any,
        onAfterUpdate: ({layer}) => {
          const {value} = layer.getAttributeManager()!.getAttributes().instanceDashOffsets;
          expect(Array.from(value!.slice(0, 9))).toEqual([0, 10, 10, 0, 0, 0, 10, 20, 10]);
        }
      }
    ],
    onError: error => expect(error, error?.message).toBeFalsy()
  });
});

test('PathStyleExtension#binary source distances can have space after the last path', () => {
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  try {
    testLayer({
      Layer: PathLayer,
      testCases: [
        {
          props: {
            data: {
              length: 2,
              // The last index is the end of the last path
              startIndices: [0, 2, 4],
              attributes: {
                getPath: {value: new Float32Array([0, 0, 1, 0, 1, 0, 2, 0, 0, 0, 0, 0]), size: 2},
                _getDashSourceDistances: new Float32Array([0, 10, 10, 20, 0, 0])
              }
            },
            _pathType: 'open',
            positionFormat: 'XY',
            coordinateSystem: 'cartesian',
            extensions: [new PathStyleExtension({dashMode: 'path', _dashSourceDistance: true})]
          } as any,
          onAfterUpdate: ({layer}) => {
            const {value} = layer.getAttributeManager()!.getAttributes().instanceDashOffsets;
            expect(Array.from(value!.slice(0, 9))).toEqual([0, 10, 10, 0, 0, 0, 10, 20, 10]);
          }
        }
      ],
      onError: error => expect(error, error?.message).toBeFalsy()
    });
    expect(warn).not.toHaveBeenCalled();
  } finally {
    warn.mockRestore();
  }
});

test.each([
  {type: 'open', path: [0, 0, 2, 0, 4, 0], count: 3, degrees: 2},
  {type: 'loop', path: [0, 0, 2, 0, 4, 0, 0, 0], count: 4, degrees: 4}
])(
  'PathStyleExtension#binary $type paths use projected positions for the rendered distances',
  async ({type, path, count, degrees}) => {
    const view = new CustomProjectionView({crs: '+proj=eqc +lon_0=0 +R=6378137 +units=m'});
    await view.initialize();
    const viewport = view.makeViewport({
      width: 800,
      height: 600,
      viewState: {center: [0, 0, 0], zoom: 2}
    })!;
    const binaryData = {
      length: 1,
      startIndices: [0, count],
      attributes: {getPath: {value: new Float64Array(path), size: 2}}
    };
    const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    try {
      for (const data of [[path], binaryData]) {
        testLayer({
          Layer: PathLayer,
          viewport,
          testCases: [
            {
              props: {
                data,
                ...(Array.isArray(data) && {getPath: (row: number[]) => row}),
                _pathType: type,
                positionFormat: 'XY',
                coordinateSystem: 'EPSG:4326',
                modelMatrix: new Matrix4().scale([0.5, 1, 1]),
                // The count does not match, so the row uses its rendered distances.
                _getDashSourceDistances: [0],
                extensions: [new PathStyleExtension({dashMode: 'path', _dashSourceDistance: true})]
              } as any,
              onAfterUpdate: ({layer}) => {
                const {value} = layer.getAttributeManager()!.getAttributes().instanceDashOffsets;
                // In both cases, the segment at index 1 starts at the second position
                const [offset, length] = value!.slice(3);
                expect(offset).toBeCloseTo(512 / 360, 5);
                expect(length).toBeCloseTo((degrees * 512) / 360, 5);
              }
            }
          ],
          onError: error => expect(error, error?.message).toBeFalsy()
        });
      }
    } finally {
      warn.mockRestore();
    }
  }
);
