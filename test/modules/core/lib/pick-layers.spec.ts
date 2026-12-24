// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* eslint-disable dot-notation, max-statements, no-unused-vars */

import {test, expect, vi} from 'vitest';
import {Deck, MapView, OrthographicView, log} from '@deck.gl/core';
import {
  ScatterplotLayer,
  ColumnLayer,
  PolygonLayer,
  PathLayer,
  GeoJsonLayer,
  SolidPolygonLayer
} from '@deck.gl/layers';
import {GridLayer} from '@deck.gl/aggregation-layers';

import {MaskExtension, _TerrainExtension as TerrainExtension} from '@deck.gl/extensions';
import * as DATA from '../../../../examples/layer-browser/src/data-samples';
import type {DeckProps} from '@deck.gl/core';
import {equals} from '@math.gl/core/matrix';

const VIEW_STATE = {
  longitude: -122.42694203247012,
  latitude: 37.751537058389985,
  zoom: 11.5,
  pitch: 0,
  bearing: 0
};

const DECK_PROPS: DeckProps = {
  deviceProps: {type: 'webgl'},
  width: 500,
  height: 550,
  viewState: VIEW_STATE,
  useDevicePixels: false,
  layerFilter: null
};

const GRID_LAYER_PICK_METHODS = {
  pickObject: [
    {
      parameters: {
        x: 60,
        y: 1
      },
      results: {
        count: 0
      }
    },
    {
      parameters: {
        x: 120,
        y: 120
      },
      results: {
        count: 1,
        // point count in the aggregated cell for each pickInfo object
        cellCounts: [7]
      }
    }
  ],
  pickObjects: [
    {
      parameters: {
        x: 300,
        y: 300,
        width: 50,
        height: 50
      },
      results: {
        count: 8,
        cellCounts: [1, 2, 11, 2, 1, 4, 4, 1]
      }
    },
    {
      parameters: {
        x: 50,
        y: 50,
        width: 10,
        height: 10
      },
      results: {
        count: 0
      }
    }
  ],
  pickMultipleObjects: [
    {
      parameters: {
        x: 350,
        y: 60,
        radius: 1
      },
      results: {
        count: 2,
        cellCounts: [43, 26]
      }
    }
  ]
};

const TEST_CASES = [
  {
    id: 'scatterplotLayer',
    props: {
      layers: [
        new ScatterplotLayer({
          data: DATA.points,
          getPosition: d => d.COORDINATES,
          getRadius: d => d.SPACES,
          pickable: true,
          radiusScale: 30,
          radiusMinPixels: 1,
          radiusMaxPixels: 30
        })
      ]
    },
    pickingMethods: {
      pickObject: [
        {
          parameters: {
            x: 60,
            y: 160
          },
          results: {
            count: 1
          }
        },
        {
          parameters: {
            x: 90,
            y: 350
          },
          results: {
            count: 0
          }
        }
      ],
      pickObjects: [
        {
          parameters: {
            x: 300,
            y: 300,
            width: 100,
            height: 100
          },
          results: {
            count: 34
          }
        },
        {
          parameters: {
            x: 50,
            y: 50,
            width: 10,
            height: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickMultipleObjects: [
        {
          parameters: {
            x: 250,
            y: 273
          },
          results: {
            count: 2
          }
        },
        {
          parameters: {
            x: 300,
            y: 300
          },
          results: {
            count: 0
          }
        }
      ]
    }
  },
  {
    id: 'scatterplotLayer-binary',
    props: {
      layers: [
        new ScatterplotLayer({
          data: {
            length: DATA.points.length,
            attributes: {
              getPosition: {
                value: new Float64Array(DATA.points.flatMap(d => d.COORDINATES)),
                size: 2
              },
              getRadius: {value: new Float32Array(DATA.points.map(d => d.SPACES)), size: 1}
            }
          },
          pickable: true,
          radiusScale: 30,
          radiusMinPixels: 1,
          radiusMaxPixels: 30
        })
      ]
    },
    pickingMethods: {
      pickObject: [
        {
          parameters: {
            x: 60,
            y: 160
          },
          results: {
            count: 1
          }
        },
        {
          parameters: {
            x: 90,
            y: 350
          },
          results: {
            count: 0
          }
        }
      ],
      pickObjects: [
        {
          parameters: {
            x: 300,
            y: 300,
            width: 100,
            height: 100
          },
          results: {
            count: 34
          }
        },
        {
          parameters: {
            x: 50,
            y: 50,
            width: 10,
            height: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickMultipleObjects: [
        {
          parameters: {
            x: 250,
            y: 273
          },
          results: {
            count: 2
          }
        },
        {
          parameters: {
            x: 300,
            y: 300
          },
          results: {
            count: 0
          }
        }
      ]
    }
  },
  {
    id: 'scatterplotLayer-masked',
    props: {
      layers: [
        new ScatterplotLayer({
          id: 'mask',
          operation: 'mask',
          data: DATA.points.slice(0, 300),
          getPosition: d => d.COORDINATES,
          getRadius: d => d.SPACES,
          radiusScale: 5,
          radiusMinPixels: 1,
          radiusMaxPixels: 5
        }),
        new ScatterplotLayer({
          id: 'points',
          data: DATA.points,
          getPosition: d => d.COORDINATES,
          getRadius: d => d.SPACES,
          pickable: true,
          radiusScale: 30,
          radiusMinPixels: 1,
          radiusMaxPixels: 30,
          extensions: [new MaskExtension()],
          maskId: 'mask'
        })
      ]
    },
    pickingMethods: {
      pickObjects: [
        {
          parameters: {
            x: 300,
            y: 300,
            width: 100,
            height: 100
          },
          results: {
            count: 6
          }
        }
      ]
    }
  },
  {
    id: 'polygonLayer',
    props: {
      layers: [
        new PolygonLayer({
          data: DATA.polygons,
          getPolygon: f => f,
          pickable: true
        })
      ]
    },
    pickingMethods: {
      pickObject: [
        {
          parameters: {
            x: 60,
            y: 160
          },
          results: {
            count: 1
          }
        },
        {
          parameters: {
            x: 10,
            y: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickObjects: [
        {
          parameters: {
            x: 300,
            y: 300,
            width: 100,
            height: 100
          },
          results: {
            count: 3
          }
        },
        {
          parameters: {
            x: 10,
            y: 10,
            width: 10,
            height: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickMultipleObjects: [
        {
          parameters: {
            x: 250,
            y: 273
          },
          results: {
            count: 1
          }
        },
        {
          parameters: {
            x: 10,
            y: 10
          },
          results: {
            count: 0
          }
        }
      ]
    }
  },
  {
    id: 'pathLayer',
    props: {
      layers: [
        new PathLayer({
          data: DATA.zigzag,
          getPath: f => f.path,
          getWidth: 10,
          widthMinPixels: 1,
          pickable: true
        })
      ]
    },
    pickingMethods: {
      pickObject: [
        {
          parameters: {
            x: 260,
            y: 300
          },
          results: {
            count: 1
          }
        },
        {
          parameters: {
            x: 10,
            y: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickObjects: [
        {
          parameters: {
            x: 0,
            y: 0,
            width: 400,
            height: 400
          },
          results: {
            count: 3
          }
        },
        {
          parameters: {
            x: 10,
            y: 10,
            width: 10,
            height: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickMultipleObjects: [
        {
          parameters: {
            x: 260,
            y: 300
          },
          results: {
            count: 1
          }
        },
        {
          parameters: {
            x: 10,
            y: 10
          },
          results: {
            count: 0
          }
        }
      ]
    }
  },
  {
    id: 'geojsonLayer',
    props: {
      layers: [
        new GeoJsonLayer({
          data: DATA.geojson,
          getPointRadius: 100,
          getLineWidth: 20,
          getElevation: 500,
          lineWidthMinPixels: 1,
          pickable: true
        })
      ]
    },
    pickingMethods: {
      pickObject: [
        {
          parameters: {
            x: 260,
            y: 300
          },
          results: {
            count: 1
          }
        },
        {
          parameters: {
            x: 10,
            y: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickObjects: [
        {
          parameters: {
            x: 0,
            y: 0,
            width: 400,
            height: 400
          },
          results: {
            count: 8
          }
        },
        {
          parameters: {
            x: 10,
            y: 10,
            width: 10,
            height: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickMultipleObjects: [
        {
          parameters: {
            x: 260,
            y: 300
          },
          results: {
            count: 1
          }
        },
        {
          parameters: {
            x: 10,
            y: 10
          },
          results: {
            count: 0
          }
        }
      ]
    }
  },
  {
    id: 'multiLayers',
    props: {
      layers: [
        new ScatterplotLayer({
          data: DATA.points,
          getPosition: d => d.COORDINATES,
          getRadius: d => d.SPACES,
          pickable: true,
          radiusScale: 30,
          radiusMinPixels: 1,
          radiusMaxPixels: 30
        }),
        new PolygonLayer({
          data: DATA.polygons,
          getPolygon: f => f,
          pickable: true
        }),
        new PathLayer({
          data: DATA.zigzag,
          getPath: f => f.path,
          getWidth: 10,
          widthMinPixels: 1,
          pickable: true
        })
      ]
    },
    pickingMethods: {
      pickObject: [
        {
          parameters: {
            x: 260,
            y: 300
          },
          results: {
            count: 1
          }
        },
        {
          parameters: {
            x: 10,
            y: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickObjects: [
        {
          parameters: {
            x: 0,
            y: 0,
            width: 400,
            height: 400
          },
          results: {
            count: 33
          }
        },
        {
          parameters: {
            x: 10,
            y: 10,
            width: 10,
            height: 10
          },
          results: {
            count: 0
          }
        }
      ],
      pickMultipleObjects: [
        {
          parameters: {
            x: 260,
            y: 300
          },
          results: {
            count: 2
          }
        },
        {
          parameters: {
            x: 10,
            y: 10
          },
          results: {
            count: 0
          }
        }
      ]
    }
  },
  {
    id: 'multiLayers with filter',
    props: {
      layers: [
        new ScatterplotLayer({
          data: DATA.points,
          getPosition: d => d.COORDINATES,
          getRadius: d => d.SPACES,
          pickable: true,
          radiusScale: 30,
          radiusMinPixels: 1,
          radiusMaxPixels: 30
        }),
        new PolygonLayer({
          data: DATA.polygons,
          getPolygon: f => f,
          pickable: true
        }),
        new PathLayer({
          data: DATA.zigzag,
          getPath: f => f.path,
          getWidth: 10,
          widthMinPixels: 1,
          pickable: true
        })
      ],
      layerFilter: ({layer}) => layer.id === 'PathLayer'
    },
    pickingMethods: {
      pickMultipleObjects: [
        {
          parameters: {
            x: 260,
            y: 300
          },
          results: {
            count: 1
          }
        }
      ]
    }
  },
  {
    id: 'Gridlayer - cpu',
    props: {
      layers: [
        new GridLayer({
          data: DATA.points,
          getPosition: d => d.COORDINATES,
          pickable: true,
          cellSize: 400,
          gpuAggregation: false,
          extruded: true
        })
      ]
    },
    pickingMethods: GRID_LAYER_PICK_METHODS
  },
  {
    id: 'Gridlayer - gpu',
    props: {
      layers: [
        new GridLayer({
          data: DATA.points,
          getPosition: d => d.COORDINATES,
          pickable: true,
          cellSize: 400,
          gpuAggregation: true,
          extruded: true,
          fp64: true
        })
      ]
    },
    pickingMethods: GRID_LAYER_PICK_METHODS
  }
];

test(`pickingTest`, async () => {
  const deck = new Deck(DECK_PROPS);

  for (const testCase of TEST_CASES) {
    await updateDeckProps(deck, testCase.props);
    const pickingMethods = testCase.pickingMethods;

    let pickInfos;
    for (const pickingMethod in pickingMethods) {
      for (const pickingCase of pickingMethods[pickingMethod]) {
        pickInfos = deck[pickingMethod](pickingCase.parameters);
        if (!Array.isArray(pickInfos)) {
          pickInfos = pickInfos ? [pickInfos] : [];
        }
        let count = pickInfos.length;
        // @ts-expect-error
        if (deck.device.info.gpu === 'apple') {
          count = count === 32 ? 33 : pickInfos.length;
        }
        expect(
          count,
          `${testCase.id}: ${pickingMethod} should find expected number of objects`
        ).toBe(pickingCase.results.count);

        if (pickInfos.length > 1) {
          expect(
            new Set(pickInfos.map(x => x.object ?? x.index)).size,
            'Returned distinct picked objects'
          ).toBe(pickInfos.length);
        }

        if (pickingCase.results.cellCounts) {
          const cellCounts = pickInfos.map(x => x.object.count);
          expect(cellCounts, 'Aggregation count for individual cells should match').toEqual(
            pickingCase.results.cellCounts
          );
        }
      }
    }
  }
  deck.finalize();
});

test('pickingTest#unproject3D', async () => {
  const deck = new Deck(DECK_PROPS);

  await updateDeckProps(deck, {
    layers: [
      new ColumnLayer({
        data: [VIEW_STATE],
        getPosition: d => [d.longitude, d.latitude],
        radius: 100,
        extruded: true,
        getElevation: 1000,
        getFillColor: [255, 0, 0],
        pickable: true
      })
    ]
  });

  let pickInfo = deck.pickObject({x: 250, y: 275, unproject3D: true});
  expect(pickInfo?.object, 'object is picked').toBe(VIEW_STATE);
  console.log(`pickInfo.coordinate: ${pickInfo?.coordinate}`);
  expect(
    equals(pickInfo?.coordinate, [VIEW_STATE.longitude, VIEW_STATE.latitude, 1000], 0.0001),
    'unprojects to 3D coordinate'
  ).toBeTruthy();

  deck.finalize();
});

test.each(['removing terrain', 'removing extension', 'hiding terrain'])(
  'pickingTest#unproject3D uses layer depth after %s',
  async change => {
    const deck = new Deck(DECK_PROPS);
    const terrain = new PolygonLayer({
      id: 'terrain-depth',
      data: [VIEW_STATE],
      getPolygon: ({longitude, latitude}) => [
        [longitude - 0.02, latitude - 0.02, 0],
        [longitude + 0.02, latitude - 0.02, 0],
        [longitude + 0.02, latitude + 0.02, 0],
        [longitude - 0.02, latitude + 0.02, 0]
      ],
      operation: 'terrain+draw'
    });
    const overlay = new ColumnLayer({
      id: 'above-terrain',
      data: [VIEW_STATE],
      getPosition: d => [d.longitude, d.latitude],
      radius: 100,
      extruded: true,
      getElevation: 1000,
      pickable: true,
      extensions: [new TerrainExtension()],
      terrainDrawMode: 'drape'
    });
    try {
      await updateDeckProps(deck, {layers: [terrain, overlay]});
      await updateDeckProps(deck, {
        layers: {
          'removing terrain': [overlay],
          'removing extension': [terrain, overlay.clone({extensions: []})],
          'hiding terrain': [terrain.clone({visible: false}), overlay]
        }[change]
      });
      const depthLayers = vi.spyOn(deck.deckPicker, '_getDepthLayers');
      const pick = deck.pickObject({x: 250, y: 275, unproject3D: true});
      expect(pick?.layer?.id).toBe(overlay.id);
      expect(depthLayers.mock.results[0].value.map(layer => layer.id)).toEqual([overlay.id]);
      expect(pick?.coordinate?.[2]).toBeCloseTo(1000, 0);
    } finally {
      const gl = deck.getCanvas()?.getContext('webgl2');
      deck.finalize();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
);

test.each([true, false])(
  'pickingTest#terrain and flat canvases keep independent depth with terrain first=%s',
  async terrainFirst => {
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    const canvases = ['surface', 'flat'].map(id => {
      const canvas = document.createElement('canvas');
      canvas.id = id;
      canvas.width = canvas.height = 128;
      parent.appendChild(canvas);
      return canvas;
    });
    const terrain = new SolidPolygonLayer({
      id: 'surface-layer',
      pickable: true,
      operation: 'terrain+draw',
      data: [
        [
          [-0.02, -0.02, 400],
          [0.02, -0.02, 400],
          [0.02, 0.02, 400],
          [-0.02, 0.02, 400]
        ]
      ],
      getPolygon: polygon => polygon
    });
    const overlay = new ColumnLayer({
      id: 'overlay',
      data: [[0, 0]],
      getPosition: position => position,
      getElevation: 1000,
      radius: 125,
      pickable: true,
      extensions: [new TerrainExtension()],
      terrainDrawMode: 'drape'
    });
    const points = new ScatterplotLayer({
      id: 'offset',
      pickable: true,
      data: [[0.005, 0]],
      getPosition: position => position,
      getRadius: 50,
      extensions: [new TerrainExtension()]
    });
    const deck = new Deck({
      parent,
      deviceProps: {type: 'webgl'},
      width: 128,
      height: 128,
      useDevicePixels: false,
      _canvases: terrainFirst ? canvases : canvases.reverse(),
      views: canvases.map(canvas => new MapView({id: canvas.id, canvasId: canvas.id})),
      initialViewState: {longitude: 0, latitude: 0, zoom: 12},
      layers: [terrain, overlay, points],
      layerFilter: ({layer, viewport}) => layer.id !== terrain.id || viewport.id === 'surface'
    });
    try {
      await vi.waitFor(() => expect(overlay.internalState).toBeTruthy());
      deck.redraw('check both canvases');
      const effect = deck.effectManager.getEffects().find(effect => effect.id === 'terrain-effect');
      const heightMap = effect.heightMap.getRenderFramebuffer();
      expect(heightMap).toBeTruthy();
      const cover = effect.terrainCovers.get(terrain.id);
      expect(cover).toBeTruthy();
      for (const canvasId of ['surface', 'flat', 'surface']) {
        const pick = deck.pickObject({x: 64, y: 64, canvasId, unproject3D: true});
        expect(pick?.layer?.id, canvasId).toBe(overlay.id);
        expect(pick?.coordinate?.[2], canvasId).toBeCloseTo(canvasId === 'surface' ? 400 : 1000, 0);
        const [x, y] = deck.getViewports({canvasId})[0].project([0.005, 0]);
        const offsetPick = deck.pickObject({
          x,
          y,
          canvasId,
          layerIds: [points.id],
          unproject3D: true
        });
        expect(offsetPick?.layer?.id, canvasId).toBe(points.id);
        expect(offsetPick?.coordinate?.[2], canvasId).toBeCloseTo(
          canvasId === 'surface' ? 400 : 0,
          0
        );
      }
      // Each color read can still be pending when the next canvas draws.
      const pending = canvases.flatMap(canvas => {
        const canvasId = canvas.id;
        const [x, y] = deck.getViewports({canvasId})[0].project([0.005, 0]);
        return [
          deck.pickObjectAsync({x: 64, y: 64, canvasId, unproject3D: true}),
          deck.pickObjectAsync({x, y, canvasId, layerIds: [points.id], unproject3D: true})
        ];
      });
      deck.redraw('draw while depth queries are pending');
      const hits = await Promise.all(pending);
      for (const [index, canvas] of canvases.entries()) {
        expect(hits[index * 2]?.coordinate?.[2], canvas.id).toBeCloseTo(
          canvas.id === 'surface' ? 400 : 1000,
          0
        );
        expect(hits[index * 2 + 1]?.coordinate?.[2], canvas.id).toBeCloseTo(
          canvas.id === 'surface' ? 400 : 0,
          0
        );
      }
      deck.setProps({viewState: {longitude: 0, latitude: 0, zoom: 12, pitch: 45}});
      // A hover pick may run against a rebuilt viewport before its first redraw.
      const viewport = deck.getViewports({canvasId: 'surface'})[0];
      const [x, y] = viewport.project([0.005, 0, 400]);
      const tiltedPick = await deck.pickObjectAsync({
        x,
        y,
        canvasId: 'surface',
        layerIds: [points.id]
      });
      expect(tiltedPick?.layer?.id).toBe(points.id);
      deck.redraw('check target reuse');
      expect(effect.heightMap.getRenderFramebuffer()).toBe(heightMap);
      expect(effect.terrainCovers.get(terrain.id)).toBe(cover);
    } finally {
      deck.finalize();
      parent.remove();
    }
  }
);

test('pickingTest#mask layers', async () => {
  // At zoom 0 with a 500x550 canvas, world [x, 0] draws at screen [250 + x, 275]
  const deck = new Deck({
    ...DECK_PROPS,
    views: new OrthographicView(),
    viewState: {target: [0, 0, 0], zoom: 0}
  });
  const logError = vi.spyOn(log, 'error');
  const square = [
    [-150, -50],
    [-50, -50],
    [-50, 50],
    [-150, 50]
  ];
  // Each mask layer covers world x from -150 to -50 along the x axis
  const maskLayers = [
    new SolidPolygonLayer({
      id: 'polygon-mask',
      operation: 'mask',
      pickable: true,
      data: [square],
      getPolygon: d => d
    }),
    new ScatterplotLayer({
      id: 'scatterplot-mask',
      operation: 'mask',
      pickable: false,
      data: [[-100, 0]],
      getPosition: d => d,
      getRadius: 50
    })
  ];

  for (const maskLayer of maskLayers) {
    await new Promise<void>(resolve => {
      deck.setProps({
        onAfterRender: () => {
          // @ts-expect-error private member
          if (!deck.layerManager.needsUpdate()) {
            resolve();
          }
        },
        layers: [
          new ScatterplotLayer({
            id: 'under-mask',
            data: [[-70, 0]],
            getPosition: d => d,
            getRadius: 10,
            pickable: true
          }),
          maskLayer,
          new ScatterplotLayer({
            id: 'masked',
            data: [
              [-120, 0],
              [100, 0]
            ],
            getPosition: d => d,
            getRadius: 10,
            pickable: true,
            extensions: [new MaskExtension()],
            maskId: maskLayer.id,
            maskInverted: true
          })
        ]
      });
    });
    const name = maskLayer.id;

    expect(deck.pickObject({x: 155, y: 275}), `${name}: mask area picks nothing`).toBeNull();
    expect(
      deck.pickObject({x: 180, y: 275})?.layer?.id,
      `${name}: mask layer does not cover a pickable layer drawn before it`
    ).toBe('under-mask');
    expect(
      deck.pickObject({x: 350, y: 275})?.layer?.id,
      `${name}: object outside the mask is picked`
    ).toBe('masked');
    if (maskLayer instanceof SolidPolygonLayer) {
      // ScatterplotLayer bounds do not include the radius, so only the polygon mask covers [-120, 0]
      expect(
        deck.pickObject({x: 130, y: 275}),
        `${name}: object hidden by the mask is not picked`
      ).toBeNull();
    }
    expect(logError, `${name}: picking buffer decodes without errors`).not.toHaveBeenCalled();
  }

  logError.mockRestore();
  deck.finalize();
});

test('pickingTest#pickObjects returns the picking color', async () => {
  const deck = new Deck(DECK_PROPS);
  const {longitude, latitude} = VIEW_STATE;
  // The polygon is out of view. The point is feature 1, but object 0 of the points sublayer.
  const data = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 0]
            ]
          ]
        }
      },
      {
        type: 'Feature',
        properties: {},
        geometry: {type: 'Point', coordinates: [longitude, latitude]}
      }
    ]
  };
  await updateDeckProps(deck, {
    layers: [new GeoJsonLayer({id: 'geojson', data, pointRadiusMinPixels: 10, pickable: true})]
  });

  const pickInfos = deck.pickObjects({x: 0, y: 0, width: 500, height: 550});
  expect(pickInfos.length, 'picks the point').toBe(1);
  const [info] = pickInfos;
  expect(info.index, 'index is the feature index').toBe(1);
  expect(info.color, 'returns the picking color').toBeInstanceOf(Uint8Array);
  expect(
    info.sourceLayer!.decodePickingColor(info.color!),
    'color decodes to the sublayer index'
  ).toBe(0);
  expect(deck.pickObject({x: 250, y: 275})?.color, 'matches pickObject').toEqual(info.color);

  deck.finalize();
});

function updateDeckProps(deck: Deck, props: DeckProps): Promise<void> {
  return new Promise(resolve => {
    deck.setProps({
      ...DECK_PROPS,
      ...props,
      onAfterRender: () => {
        // @ts-expect-error private member
        if (!deck.layerManager.needsUpdate()) {
          resolve();
        }
      }
    });
  });
}
