// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe, expect, test} from 'vitest';
import {luma} from '@luma.gl/core';
import {GPUVector} from '@luma.gl/graph/api';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {runRenderTestSuite, isRenderTestDeviceEnabled} from '../render-test-suite';
import {createContainer, createTestDevice, type TestCase} from '../deck-test-utils';
import {expandViewMatrix} from '../view-presets';
import {measureWebGPUEdges, STROKE_COLOR} from '../webgpu-antialiasing-test-utils';

import {Deck, GlobeView, MapView, OrthographicView} from '@deck.gl/core';
import {ArcLayer} from '@deck.gl/layers';

import * as dataSamples from 'deck.gl-test/data';

const testCases = [
  // The globe variant guards the strip winding: GlobeView draws with cullMode: 'back', and a
  // clockwise (back-facing) quad would be culled entirely
  // Golden: San Francisco routes as arcs from green at the source to blue at the target, pitched
  // 20°, the same picture on the map and on the globe
  ...expandViewMatrix(
    {
      name: 'arc-lnglat',
      viewState: {
        latitude: 37.76,
        longitude: -122.45,
        zoom: 11.5,
        pitch: 20,
        bearing: 0
      },
      layers: [
        new ArcLayer({
          id: 'arc-lnglat',
          data: dataSamples.routes,
          opacity: 0.8,
          getWidth: 2,
          getSourcePosition: d => d.START,
          getTargetPosition: d => d.END,
          getSourceColor: [64, 255, 0],
          getTargetColor: [0, 128, 200]
        })
      ],
      goldenImage: './test/render/golden-images/arc-lnglat.png',
      overrides: {
        globe: {
          imageDiffOptions: {threshold: 0.985}
        }
      }
    },
    ['map', 'globe']
  ),
  {
    name: 'arc-lnglat-wrap-longitude',
    viewState: {
      latitude: 37.76,
      longitude: -122.45,
      zoom: 11.5,
      pitch: 20,
      bearing: 0
    },
    layers: [
      new ArcLayer({
        id: 'arc-lnglat',
        data: dataSamples.routes,
        opacity: 0.8,
        getWidth: 2,
        wrapLongitude: true,
        getSourcePosition: d => d.START,
        getTargetPosition: d => d.END,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/arc-lnglat.png'
  },
  {
    name: 'arc-lnglat-wrap-longitude-high-zoom',
    viewState: {
      latitude: 37.76,
      longitude: -122.45,
      zoom: 13,
      pitch: 20,
      bearing: 0
    },
    layers: [
      new ArcLayer({
        id: 'arc-lnglat',
        data: dataSamples.routes,
        opacity: 0.8,
        getWidth: 2,
        wrapLongitude: true,
        getSourcePosition: d => d.START,
        getTargetPosition: d => d.END,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/arc-lnglat-high-zoom.png'
  },
  {
    name: 'arc-lnglat-3d',
    viewState: {
      latitude: 37.788,
      longitude: -122.45,
      zoom: 13,
      pitch: 60,
      bearing: 0
    },
    layers: [
      new ArcLayer({
        id: 'arc-lnglat-3d',
        data: [
          {source: [-122.46, 37.77, -150], target: [-122.44, 37.77, 450], height: 0.5},
          {source: [-122.46, 37.77, -150], target: [-122.44, 37.77, 450], height: 1},
          {source: [-122.46, 37.77, -150], target: [-122.44, 37.77, 450], height: 2},
          {source: [-122.46, 37.78, 600], target: [-122.44, 37.78, 0], height: 0.5},
          {source: [-122.46, 37.78, 600], target: [-122.44, 37.78, 0], height: 1},
          {source: [-122.46, 37.78, 600], target: [-122.44, 37.78, 0], height: 2}
        ],
        opacity: 0.8,
        getWidth: 4,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getHeight: d => d.height,
        getSourceColor: [255, 255, 0],
        getTargetColor: [255, 0, 0]
      })
    ],
    goldenImage: './test/render/golden-images/arc-lnglat-3d.png'
  },
  {
    name: 'arc-shortest-path',
    viewState: {
      latitude: 0,
      longitude: 0,
      zoom: 0,
      pitch: 20,
      bearing: 0,
      repeat: true
    },
    layers: [
      new ArcLayer({
        id: 'arc-shortest-path',
        data: dataSamples.greatCircles,
        wrapLongitude: true,
        getWidth: 5,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/arc-shortest-path.png'
  },
  {
    name: 'arc-shortest-path-high-zoom',
    viewState: {
      latitude: 0,
      longitude: -179.99,
      zoom: 13,
      pitch: 20,
      bearing: 0,
      repeat: true
    },
    layers: [
      new ArcLayer({
        id: 'arc-shortest-path-high-zoom',
        data: [
          {source: [179.8, 0.1], target: [-179.8, -0.1]},
          {source: [-179.8, 0.1], target: [179.8, -0.1]}
        ],
        wrapLongitude: true,
        getWidth: 5,
        getHeight: 0,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/arc-shortest-path-high-zoom.png'
  },
  {
    name: 'arc-shortest-path-high-zoom-2',
    viewState: {
      latitude: 0,
      longitude: 179.99,
      zoom: 13,
      pitch: 20,
      bearing: 0,
      repeat: true
    },
    layers: [
      new ArcLayer({
        id: 'arc-shortest-path-high-zoom',
        data: [
          {source: [179.8, 0.1], target: [-179.8, -0.1]},
          {source: [-179.8, 0.1], target: [179.8, -0.1]}
        ],
        wrapLongitude: true,
        getWidth: 5,
        getHeight: 0,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/arc-shortest-path-high-zoom-2.png'
  },
  {
    name: 'great-circle',
    viewState: {
      latitude: 0,
      longitude: 0,
      zoom: 0,
      pitch: 0,
      bearing: 0,
      repeat: true
    },
    layers: [
      new ArcLayer({
        id: 'great-circle',
        data: dataSamples.greatCircles,
        getWidth: 5,
        getHeight: 0,
        greatCircle: true,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/great-circle.png'
  },
  {
    name: 'great-circle-modified-segments',
    viewState: {
      latitude: 0,
      longitude: 0,
      zoom: 0,
      pitch: 0,
      bearing: 0
    },
    layers: [
      new ArcLayer({
        id: 'great-circle-modified-segments',
        data: [{source: [64, 17], target: [-112, 7]}],
        getWidth: 5,
        getHeight: 0,
        greatCircle: true,
        numSegments: 150,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/great-circle-modified-segments.png'
  },
  {
    // A 3.5 m great-circle arc, shorter than 32-bit longitudes can resolve; drawn wide so that a
    // missing arc fails the 99% match threshold
    // Golden: a thick horizontal bar through the center, green on the left fading to blue on the right
    name: 'great-circle-short',
    viewState: {
      latitude: 37.773456,
      longitude: -122.444301,
      zoom: 22,
      pitch: 0,
      bearing: 0
    },
    layers: [
      new ArcLayer({
        id: 'great-circle-short',
        data: [{source: [-122.444321, 37.773456], target: [-122.444281, 37.773456]}],
        getWidth: 50,
        getHeight: 0,
        greatCircle: true,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/great-circle-short.png'
  },
  {
    // The same 3.5 m arc across the antimeridian, viewed at longitude 180. The target half is drawn
    // past -180, off screen, as for longer arcs.
    // Golden: a thick horizontal bar from left of center to the center, green fading to teal
    name: 'great-circle-short-antimeridian',
    viewState: {
      latitude: 0,
      longitude: 180,
      zoom: 22,
      pitch: 0,
      bearing: 0
    },
    layers: [
      new ArcLayer({
        id: 'great-circle-short-antimeridian',
        data: [{source: [179.999984, 0], target: [-179.999984, 0]}],
        getWidth: 50,
        getHeight: 0,
        greatCircle: true,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    // A split at the wrong crossing leaves a gap that still scores above 99%
    imageDiffOptions: {threshold: 0.998},
    goldenImage: './test/render/golden-images/great-circle-short-antimeridian.png'
  },
  {
    // A 0.22 m arc across the antimeridian, shorter than one 32-bit step at longitude 180
    // Golden: a tall bar from left of center to the center, the source half, green fading to teal
    name: 'great-circle-short-antimeridian-submeter',
    viewState: {latitude: 0, longitude: 180, zoom: 25},
    layers: [
      new ArcLayer({
        id: 'great-circle-short-antimeridian-submeter',
        data: [{source: [179.999999, 0], target: [-179.999999, 0]}],
        getWidth: 300,
        getHeight: 0,
        greatCircle: true,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    // A split at the wrong crossing leaves a gap that still scores above 99%
    imageDiffOptions: {threshold: 0.998},
    goldenImage: './test/render/golden-images/great-circle-short-antimeridian-submeter.png'
  },
  {
    // A 7 m arc across the antimeridian, viewed from the target side
    // Golden: a thick horizontal bar from left of center to right of center, cut off on the left
    // at the antimeridian, light green fading to blue
    name: 'great-circle-short-antimeridian-target-side',
    viewState: {latitude: 0, longitude: -179.99997, zoom: 22},
    layers: [
      new ArcLayer({
        id: 'great-circle-short-antimeridian-target-side',
        data: [{source: [179.999984, 0], target: [-179.999952, 0]}],
        getWidth: 50,
        getHeight: 0,
        greatCircle: true,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    // A split at the wrong crossing leaves a gap that still scores above 99%
    imageDiffOptions: {threshold: 0.998},
    goldenImage: './test/render/golden-images/great-circle-short-antimeridian-target-side.png'
  },
  {
    // A 1.1 m arc that ends next to the antimeridian, from a source whose 32-bit longitude is 180
    // Golden: a wide horizontal bar through the center, green on the right fading to blue on the left
    name: 'great-circle-short-antimeridian-source',
    viewState: {latitude: 0, longitude: 179.999995, zoom: 22},
    layers: [
      new ArcLayer({
        id: 'great-circle-short-antimeridian-source',
        data: [{source: [179.9999999, 0], target: [179.99999, 0]}],
        getWidth: 200,
        getHeight: 0,
        greatCircle: true,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/great-circle-short-antimeridian-source.png'
  },
  {
    // A 190 m arc near the north pole, whose longitudes differ by 120 degrees
    // Golden: a thick, nearly straight band through the center, green on the left fading to blue on
    // the right, with small notches along its edges as on master
    name: 'great-circle-short-polar',
    views: [new GlobeView()],
    viewState: {latitude: 89.9993, longitude: 60, zoom: 12},
    layers: [
      new ArcLayer({
        id: 'great-circle-short-polar',
        data: [{source: [0, 89.999], target: [120, 89.999]}],
        getWidth: 40,
        getHeight: 0,
        greatCircle: true,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/great-circle-short-polar.png'
  },
  {
    // Raised arcs just below (front) and above (back) the 1e-4 radian short-arc cutoff
    // Golden: two raised arcs of the same shape, one behind the other
    name: 'great-circle-short-cutoff',
    viewState: {
      latitude: 0.001,
      longitude: 0.0029,
      zoom: 15.5,
      pitch: 60,
      bearing: 0
    },
    layers: [
      new ArcLayer({
        id: 'great-circle-short-cutoff',
        data: [
          {source: [0, 0], target: [0.0056723, 0]},
          {source: [0, 0.002], target: [0.0057869, 0.002]}
        ],
        getWidth: 5,
        greatCircle: true,
        getSourcePosition: d => d.source,
        getTargetPosition: d => d.target,
        getSourceColor: [64, 255, 0],
        getTargetColor: [0, 128, 200]
      })
    ],
    goldenImage: './test/render/golden-images/great-circle-short-cutoff.png'
  }
];

// Render without MSAA and include antialiased pixels in the diff. Both settings are required for
// the golden to distinguish shader coverage from the browser's default multisampling.
const ANTIALIASING_GOLDEN_ARCS = Array.from({length: 18}, (_, index) => ({
  sourcePosition: [-170, -210 + index * 24, 0],
  targetPosition: [170, -204 + index * 24, 0]
}));

function createAntialiasingGoldenVariant(antialiasing: boolean): ArcLayer {
  const xOffset = antialiasing ? 200 : -200;
  return new ArcLayer({
    id: `arc-antialiasing-${antialiasing ? 'on' : 'off'}`,
    data: ANTIALIASING_GOLDEN_ARCS.map(({sourcePosition, targetPosition}) => ({
      sourcePosition: [sourcePosition[0] + xOffset, sourcePosition[1], 0],
      targetPosition: [targetPosition[0] + xOffset, targetPosition[1], 0]
    })),
    coordinateSystem: 'cartesian',
    getSourcePosition: data => data.sourcePosition,
    getTargetPosition: data => data.targetPosition,
    getSourceColor: [200, 60, 0],
    getTargetColor: [0, 90, 200],
    getWidth: 2,
    getHeight: 0.2,
    getTilt: 90,
    widthUnits: 'pixels',
    numSegments: 50,
    antialiasing
  });
}

const antialiasingGoldenTestCases: TestCase[] = [
  {
    name: 'arc-antialiasing',
    skip: ['msaa'],
    views: new OrthographicView(),
    viewState: {target: [0, 0, 0], zoom: 0},
    layers: [createAntialiasingGoldenVariant(false), createAntialiasingGoldenVariant(true)],
    imageDiffOptions: {threshold: 0.998, includeAA: true},
    goldenImage: './test/render/golden-images/arc-antialiasing.png'
  }
];

const ANTIALIASING_TEST_WIDTH = 240;
const ANTIALIASING_TEST_HEIGHT = 180;
const ANTIALIASING_MEASURE_ARCS = [0, 1, 2, 3].map(index => ({
  sourcePosition: [-122.49, 37.73 + index * 0.015],
  targetPosition: [-122.41, 37.732 + index * 0.018]
}));

type Coverage = {solid: number; partial: number; levels: number; minimumPartial: number};

async function measureAntialiasingCoverage(antialiasing: boolean): Promise<Coverage> {
  const container = document.createElement('div');
  container.style.cssText =
    `position:absolute;top:0;left:0;width:${ANTIALIASING_TEST_WIDTH}px;` +
    `height:${ANTIALIASING_TEST_HEIGHT}px;`;
  document.body.appendChild(container);

  const device = await luma.createDevice({
    type: 'webgl',
    adapters: [webgl2Adapter],
    webgl: {antialias: false},
    createCanvasContext: {
      container,
      width: ANTIALIASING_TEST_WIDTH,
      height: ANTIALIASING_TEST_HEIGHT,
      useDevicePixels: false,
      autoResize: true
    }
  });

  const deck = new Deck({
    device,
    container,
    width: ANTIALIASING_TEST_WIDTH,
    height: ANTIALIASING_TEST_HEIGHT,
    useDevicePixels: false,
    initialViewState: {longitude: -122.45, latitude: 37.76, zoom: 11}
  });

  const coverage = await new Promise<Coverage>(resolve => {
    deck.setProps({
      layers: [
        new ArcLayer({
          id: 'arc-antialiasing',
          data: ANTIALIASING_MEASURE_ARCS,
          getSourceColor: [20, 20, 20],
          getTargetColor: [20, 20, 20],
          getWidth: 2,
          getHeight: 0.4,
          widthUnits: 'pixels',
          antialiasing
        })
      ],
      onAfterRender: () => {
        const gl = (device as any).gl;
        const pixels = new Uint8Array(ANTIALIASING_TEST_WIDTH * ANTIALIASING_TEST_HEIGHT * 4);
        gl.readPixels(
          0,
          0,
          ANTIALIASING_TEST_WIDTH,
          ANTIALIASING_TEST_HEIGHT,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels
        );
        let solid = 0;
        let partial = 0;
        let minimumPartial = 255;
        const levels = new Set<number>();
        for (let index = 3; index < pixels.length; index += 4) {
          const alpha = pixels[index];
          if (alpha === 255) {
            solid++;
          } else if (alpha > 0) {
            partial++;
            minimumPartial = Math.min(minimumPartial, alpha);
            levels.add(alpha);
          }
        }
        resolve({solid, partial, levels: levels.size, minimumPartial});
      }
    });
  });

  deck.finalize();
  device.destroy();
  container.remove();
  return coverage;
}

describe('ArcLayer render tests', () => {
  describe.each(['webgl', 'webgpu'] as const)('%s', deviceType => {
    runRenderTestSuite([...testCases, ...antialiasingGoldenTestCases] as TestCase[], deviceType);
  });
});

describe.runIf(isRenderTestDeviceEnabled('webgl'))('ArcLayer#antialiasing', () => {
  test('adds analytic coverage where the context provides none', async () => {
    const off = await measureAntialiasingCoverage(false);
    const on = await measureAntialiasingCoverage(true);

    expect(off.solid, 'arcs were drawn').toBeGreaterThan(500);
    expect(off.partial, 'non-MSAA arcs have hard edges by default').toBe(0);
    expect(on.partial, 'analytic antialiasing feathers the arc edges').toBeGreaterThan(300);
    expect(on.levels, 'coverage is continuous').toBeGreaterThan(40);
    expect(on.minimumPartial, 'the full centered coverage ramp is rasterized').toBeLessThan(96);
  }, 60000);
});

describe.runIf(isRenderTestDeviceEnabled('webgpu'))('ArcLayer#antialiasing on WebGPU', () => {
  test('coverage is applied before premultiplication', async () => {
    const {partial, worstOvershoot} = await measureWebGPUEdges(
      [
        new ArcLayer({
          id: 'webgpu-arc-antialiasing',
          data: ANTIALIASING_MEASURE_ARCS,
          getSourceColor: STROKE_COLOR,
          getTargetColor: STROKE_COLOR,
          getWidth: 2,
          getHeight: 0.4,
          antialiasing: true
        })
      ],
      new MapView(),
      {longitude: -122.45, latitude: 37.76, zoom: 11}
    );

    expect(partial, `arcs should be feathered (got ${partial} partial pixels)`).toBeGreaterThan(
      300
    );
    expect(worstOvershoot, 'premultiplied red should track alpha').toBeLessThanOrEqual(2);
  }, 60000);
});

for (const backend of ['webgl', 'webgpu'] as const) {
  test.runIf(isRenderTestDeviceEnabled(backend))(
    `absolute arc rise is independent of span on ${backend}`,
    async () => {
      const parent = createContainer();
      const device = await createTestDevice(backend, parent);
      const source = device.createBuffer({data: new Float32Array([-20, -20, -45, 20])});
      const target = device.createBuffer({data: new Float32Array([20, -20, 45, 20])});
      const layer = new ArcLayer({
        id: 'absolute-rise',
        sourcePositions: new GPUVector({
          type: 'buffer',
          name: 'sources',
          buffer: source,
          format: 'float32x2',
          length: 2
        }),
        targetPositions: new GPUVector({
          type: 'buffer',
          name: 'targets',
          buffer: target,
          format: 'float32x2',
          length: 2
        }),
        getWidth: 4,
        getHeight: 10,
        heightMode: 'absolute',
        getTilt: 90,
        numSegments: 33,
        pickable: true
      });
      const deck = new Deck({
        device,
        parent,
        width: 128,
        height: 128,
        useDevicePixels: false,
        views: new OrthographicView(),
        initialViewState: {target: [0, 0, 0], zoom: 0},
        layers: [layer]
      });
      try {
        await expect.poll(() => layer.state?.columns?.length).toBe(2);
        for (const [index, y] of [-10, 30].entries()) {
          const [pixelX, pixelY] = deck.getViewports()[0].project([0, y, 0]);
          expect((await deck.pickObjectAsync({x: pixelX, y: pixelY}))?.index).toBe(index);
        }
      } finally {
        deck.finalize();
        layer.props.sourcePositions?.destroy();
        layer.props.targetPositions?.destroy();
        source.destroy();
        target.destroy();
        device.destroy();
        parent.remove();
      }
    }
  );
}
