// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';

import {testLayer, generateLayerTests} from '@deck.gl/test-utils/vitest';

import {
  PathLayer,
  PolygonLayer,
  SolidPolygonLayer,
  WebMercatorViewport,
  GlobeViewport
} from 'deck.gl';

import * as FIXTURES from 'deck.gl-test/data';

test('PolygonLayer', () => {
  const testCases = generateLayerTests({
    Layer: PolygonLayer,
    sampleProps: {
      data: FIXTURES.polygons.slice(0, 3),
      getPolygon: f => f,
      getFillColor: (f, {index}) => [index, 0, 0]
    },
    assert: (cond, msg) => expect(cond, msg).toBeTruthy(),
    onBeforeUpdate: ({testCase}) => console.log(testCase.title),
    onAfterUpdate({layer}) {
      if (layer.props.data && layer.props.data.length) {
        expect(layer.state.paths.length, 'should update state.paths').toBeTruthy();
      }
      if (Object.prototype.hasOwnProperty.call(layer.props, '_dataDiff') && layer.props._dataDiff) {
        expect(
          Array.isArray(layer.state.pathsDiff),
          'created diff for sub path layer'
        ).toBeTruthy();
      }
    }
  });

  testLayer({Layer: PolygonLayer, testCases, onError: err => expect(err).toBeFalsy()});
});

test('PathLayer packs normalized per-vertex colors and keeps typed bytes', () => {
  const data = [
    {
      path: [
        [0, 0],
        [1, 0],
        [1, 1]
      ]
    }
  ];
  const byteColor = new Uint8Array([65, 32, 16, 128]);
  const getColor = () => [[1, 0.5, 0, 0], byteColor, [0, 1, 0]];

  testLayer({
    Layer: PathLayer,
    onError: error => {
      throw error;
    },
    testCases: [
      {props: {data, getPath: row => row.path, getColor}},
      {
        onBeforeUpdate: ({layer}) => {
          layer.context.layerManager.setProps({normalizedColors: true});
        },
        onAfterUpdate: ({layer}) => {
          const {instanceColors} = layer.getAttributeManager()!.attributes;
          expect(Array.from(instanceColors.value!.slice(0, 12))).toEqual([
            255, 128, 0, 0, 65, 32, 16, 128, 0, 255, 0, 255
          ]);
        }
      }
    ]
  });
});

test('SolidPolygonLayer packs normalized fills and wireframes', () => {
  const data = [
    {
      polygon: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0]
      ]
    }
  ];
  testLayer({
    Layer: SolidPolygonLayer,
    onError: error => {
      throw error;
    },
    testCases: [
      {
        props: {
          data,
          getPolygon: row => row.polygon,
          extruded: true,
          wireframe: true,
          getFillColor: [0, 0.5, 1],
          getLineColor: () => [1, 0, 0, 0]
        }
      },
      {
        onBeforeUpdate: ({layer}) => {
          layer.context.layerManager.setProps({normalizedColors: true});
        },
        onAfterUpdate: ({layer}) => {
          const {fillColors, lineColors} = layer.getAttributeManager()!.attributes;
          expect(Array.from(fillColors.value!)).toEqual(
            Array.from(new Float32Array([0, 128 / 255, 1, 1]))
          );
          expect(Array.from(lineColors.value!.slice(0, 4))).toEqual([255, 0, 0, 0]);
        }
      }
    ]
  });
});

test('PolygonLayer forwards normalized strokes and wireframes as bytes', () => {
  const data = [
    {
      polygon: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0]
      ]
    }
  ];
  const getLineColor = vi.fn(() => [1, 0.5, 0, 0]);
  testLayer({
    Layer: PolygonLayer,
    onError: error => {
      throw error;
    },
    testCases: [
      {
        props: {
          data,
          getPolygon: row => row.polygon,
          getLineColor,
          updateTriggers: {getLineColor: [1]}
        }
      },
      {
        onBeforeUpdate: ({layer}) => {
          layer.context.layerManager.setProps({normalizedColors: true});
        },
        onAfterUpdate: ({subLayers}) => {
          const fill = subLayers.find(layer => layer.id.endsWith('-fill'))!;
          const stroke = subLayers.find(layer => layer.id.endsWith('-stroke'))!;
          expect(fill.props.getFillColor).toEqual([0, 0, 0, 255]);
          const {instanceColors} = stroke.getAttributeManager()!.attributes;
          expect(Array.from(instanceColors.value!.slice(0, 4))).toEqual([255, 128, 0, 0]);
        }
      },
      {
        updateProps: {updateTriggers: {getLineColor: [1]}},
        onBeforeUpdate: () => {
          getLineColor.mockClear();
        },
        onAfterUpdate: () => {
          expect(getLineColor).not.toHaveBeenCalled();
        }
      },
      {
        updateProps: {extruded: true, wireframe: true, getFillColor: [0, 1, 0, 0]},
        onAfterUpdate: ({subLayers}) => {
          const fill = subLayers.find(layer => layer.id.endsWith('-fill'))!;
          expect(fill.props.getFillColor).toEqual([0, 255, 0, 0]);
          const {lineColors} = fill.getAttributeManager()!.attributes;
          expect(Array.from(lineColors.value!.slice(0, 4))).toEqual([255, 128, 0, 0]);
        }
      }
    ]
  });
});

test('PolygonLayer repeats normalized callback colors across RGB child vertices', () => {
  const data = [
    {
      polygon: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0]
      ]
    }
  ];
  testLayer({
    Layer: PolygonLayer,
    onError: error => {
      throw error;
    },
    testCases: [
      {
        props: {
          data,
          getPolygon: row => row.polygon,
          getFillColor: () => [1, 0.5, 0],
          getLineColor: () => [0, 1, 0.5, 0],
          _subLayerProps: {fill: {colorFormat: 'RGB'}, stroke: {colorFormat: 'RGB'}}
        }
      },
      {
        onBeforeUpdate: ({layer}) => {
          layer.context.layerManager.setProps({normalizedColors: true});
        },
        onAfterUpdate: ({subLayers}) => {
          const fill = subLayers.find(layer => layer.id.endsWith('-fill'))!;
          const stroke = subLayers.find(layer => layer.id.endsWith('-stroke'))!;
          expect(
            Array.from(fill.getAttributeManager()!.attributes.fillColors.value!.slice(0, 6))
          ).toEqual([255, 128, 0, 255, 128, 0]);
          expect(
            Array.from(stroke.getAttributeManager()!.attributes.instanceColors.value!.slice(0, 6))
          ).toEqual([0, 255, 128, 0, 255, 128]);
        }
      }
    ]
  });
});

/** Returns the start and end longitude of every outline segment that a PolygonLayer draws. */
function getOutlineSegments(subLayers: any[]): [number, number][] {
  const stroke = subLayers.find(layer => layer.id.endsWith('-stroke'));
  const {pathTesselator} = stroke.state;
  const positions = pathTesselator.get('positions');
  const segmentTypes = pathTesselator.get('segmentTypes');
  const segments: [number, number][] = [];
  for (let i = 0; i < pathTesselator.instanceCount - 1; i++) {
    // Segments with this flag are not drawn
    if (!(segmentTypes[i] & 4)) {
      segments.push([positions[i * 3], positions[i * 3 + 3]]);
    }
  }
  return segments;
}

/** Longest longitude difference between the ends of a segment. */
function getLongestSpan(segments: [number, number][]): number {
  return Math.max(...segments.map(([start, end]) => Math.abs(end - start)));
}

test.each([
  ['WebMercatorViewport', new WebMercatorViewport({width: 100, height: 100, zoom: 1})],
  ['GlobeViewport', new GlobeViewport({width: 100, height: 100, zoom: 1})],
  [
    'GlobeViewport with resolution',
    new GlobeViewport({width: 100, height: 100, zoom: 1, resolution: 36})
  ]
])('PolygonLayer cuts outlines at the 180th meridian with wrapLongitude: %s', (_, viewport) => {
  const outerRing = [
    [170, -20],
    [170, 20],
    [-170, 20],
    [-170, -20]
  ];
  const hole = [
    [175, -10],
    [-175, -10],
    [-175, 10],
    [175, 10]
  ];
  const awayFromMeridian = [
    [0, 0],
    [10, 0],
    [10, 10]
  ];

  testLayer({
    Layer: PolygonLayer,
    viewport,
    onError: error => {
      throw error;
    },
    testCases: [
      {
        title: 'wrapLongitude: false',
        props: {data: [[outerRing, hole], awayFromMeridian], getPolygon: d => d},
        onAfterUpdate: ({subLayers}) => {
          const segments = getOutlineSegments(subLayers);
          expect(segments).toHaveLength(4 + 4 + 3);
          expect(getLongestSpan(segments)).toBe(350);
        }
      },
      {
        title: 'wrapLongitude: true',
        updateProps: {wrapLongitude: true},
        onAfterUpdate: ({subLayers}) => {
          const segments = getOutlineSegments(subLayers);
          // Two edges of each ring cross the meridian and are drawn as two segments
          expect(segments).toHaveLength(6 + 6 + 3);
          expect(getLongestSpan(segments)).toBe(10);
        }
      },
      {
        title: 'wrapLongitude: false again',
        updateProps: {wrapLongitude: false},
        onAfterUpdate: ({subLayers}) => {
          expect(getOutlineSegments(subLayers)).toHaveLength(4 + 4 + 3);
        }
      }
    ]
  });
});
