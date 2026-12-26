// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';

import {
  Deck,
  DirectionalLight,
  GlobeView,
  LightingEffect,
  MapView,
  OrthographicView
} from '@deck.gl/core';
import {ColumnLayer, GridCellLayer} from '@deck.gl/layers';
import {device, testLayer} from '@deck.gl/test-utils/vitest';
import {Buffer, Texture} from '@luma.gl/core';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

function expectUniqueGeometryLayout(layer: ColumnLayer): void {
  const model = layer.state.fillModel!;
  const bufferNames = model.bufferLayout.map(layout => layout.name);
  expect(new Set(bufferNames).size, `${model.id} has unique buffer layouts`).toBe(
    bufferNames.length
  );
  expect(
    bufferNames.filter(name => name === 'geometry'),
    `${model.id} has one geometry buffer layout`
  ).toHaveLength(1);

  const geometryLayout = model.bufferLayout.find(layout => layout.name === 'geometry');
  const attachedGeometryLayout = model._gpuGeometry?.bufferLayout.find(
    layout => layout.name === 'geometry'
  );
  expect(
    geometryLayout?.attributes?.map(attribute => attribute.attribute),
    `${model.id} geometry attributes`
  ).toEqual(['positions', 'normals']);
  expect(attachedGeometryLayout, `${model.id} has an attached geometry buffer layout`).toBeTruthy();
  expect(geometryLayout, `${model.id} layout matches its attached geometry`).toEqual(
    attachedGeometryLayout
  );

  const pipelineBufferNames = model.pipeline.bufferLayout.map(layout => layout.name);
  expect(new Set(pipelineBufferNames).size, `${model.id} pipeline has unique buffer layouts`).toBe(
    pipelineBufferNames.length
  );
  expect(
    pipelineBufferNames.filter(name => name === 'geometry'),
    `${model.id} pipeline has one geometry buffer layout`
  ).toHaveLength(1);
}

// Regression test for #9463 / #10021: with binary data the fill model must
// never acquire the wireframe index buffer, even after a buffer-layout rebuild
// (which happens on binary-data transitions and HMR).
test('ColumnLayer - fill model never acquires wireframe indices', () => {
  testLayer({
    Layer: ColumnLayer,
    testCases: [
      {
        title: 'binary data',
        props: {
          data: {
            length: 3,
            attributes: {
              getPosition: {value: new Float64Array([37, 122, 37.1, 122, 37, 122.8]), size: 2},
              getFillColor: {
                value: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]),
                size: 4
              },
              getElevation: {value: new Float32Array([100, 200, 300]), size: 1}
            }
          },
          radius: 10,
          extruded: true
        },
        onAfterUpdate: ({layer}) => {
          const fillModel = layer.state.fillModel!;
          const wireframeModel = layer.state.wireframeModel!;

          expect(
            wireframeModel.vertexArray.indexBuffer,
            'wireframe model keeps geometry indices'
          ).toBeTruthy();
          expect(
            fillModel.vertexArray.indexBuffer,
            'fill model has no wireframe indices after initial update'
          ).toBeFalsy();

          // Simulate the vertex-array rebuild that caused the original leak
          // (Layer._setModelAttributes -> Model.setBufferLayout when attribute
          // buffer layouts change, e.g. binary-data transitions / HMR).
          fillModel.setBufferLayout(fillModel.bufferLayout);

          expect(
            fillModel.vertexArray.indexBuffer,
            'fill model still has no wireframe indices after buffer-layout rebuild'
          ).toBeFalsy();
        }
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
});

test('ColumnLayer - geometry updates preserve a unique buffer layout', () => {
  testLayer({
    Layer: ColumnLayer,
    testCases: [
      {
        title: 'initial geometry',
        props: {
          data: [{position: [0, 0]}],
          diskResolution: 6,
          extruded: true
        },
        onAfterUpdate: ({layer}) => expectUniqueGeometryLayout(layer)
      },
      {
        title: 'update disk resolution',
        updateProps: {diskResolution: 8},
        onAfterUpdate: ({layer}) => expectUniqueGeometryLayout(layer)
      },
      {
        title: 'update extrusion',
        updateProps: {extruded: false},
        onAfterUpdate: ({layer}) => expectUniqueGeometryLayout(layer)
      },
      {
        title: 'update vertices',
        updateProps: {
          diskResolution: 4,
          vertices: [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1]
          ]
        },
        onAfterUpdate: ({layer}) => expectUniqueGeometryLayout(layer)
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
});

test('GridCellLayer - packed geometry matches the model buffer layout', () => {
  testLayer({
    Layer: GridCellLayer,
    testCases: [
      {
        title: 'cube geometry',
        props: {
          data: [{position: [0, 0]}],
          extruded: true
        },
        onAfterUpdate: ({layer}) => expectUniqueGeometryLayout(layer)
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
});

test('ColumnLayer - cap regenerates extruded geometry and is ignored for flat columns', () => {
  // diskResolution 8 => 9 vertices around the edge
  const FLAT_VERTEX_COUNT = 9 * 3 + 1;
  // capSegs: dome = max(2, round(8 / 4)) = 2, cone = 1
  const DOME_VERTEX_COUNT = 9 * 2 * (1 + 2) + 2 * 2;
  const CONE_VERTEX_COUNT = 9 * 2 * (1 + 1) + 1 * 2;

  testLayer({
    Layer: ColumnLayer,
    testCases: [
      {
        title: 'extruded dome',
        props: {
          data: [{position: [0, 0]}],
          diskResolution: 8,
          extruded: true,
          cap: 'dome'
        },
        onAfterUpdate: ({layer}) => {
          expect(layer.state.fillModel!.vertexCount, 'dome fill vertex count').toBe(
            DOME_VERTEX_COUNT
          );
          expectUniqueGeometryLayout(layer);
        }
      },
      {
        title: 'update cap',
        updateProps: {cap: 'cone'},
        onAfterUpdate: ({layer}) => {
          expect(layer.state.fillModel!.vertexCount, 'cone fill vertex count').toBe(
            CONE_VERTEX_COUNT
          );
        }
      },
      {
        title: 'flat stroked column ignores cap',
        updateProps: {extruded: false, stroked: true},
        onAfterUpdate: ({layer}) => {
          expect(layer.state.fillModel!.vertexCount, 'flat fill vertex count').toBe(
            FLAT_VERTEX_COUNT
          );
          // The stroke drops the flat top: diskResolution + 1 vertices
          expect(layer.state.strokeModel!.vertexCount, 'stroke vertex count').toBe(
            FLAT_VERTEX_COUNT - 9
          );
        }
      }
    ],
    onError: err => expect(err).toBeFalsy()
  });
});

test('ColumnLayer - cap picking with back-face culling on WebGL', async () => {
  // Look down inside the dome's apex band, away from the apex vertex.
  const datum = {position: [0, 0]};
  const deck = new Deck({
    device,
    width: 64,
    height: 64,
    useDevicePixels: false,
    viewState: {longitude: 0.13, latitude: 0, zoom: 3}
  });
  try {
    for (const view of [new GlobeView(), new MapView({parameters: {cullMode: 'back'}})]) {
      for (const cap of ['flat', 'dome', 'cone'] as const) {
        const layer = new ColumnLayer({
          id: `column-${cap}`,
          data: [datum],
          getElevation: 5000,
          radius: 50000,
          // Three dome bands, so the apex band is the third strip.
          diskResolution: 12,
          cap,
          pickable: true
        });
        deck.setProps({views: view, layers: [layer]});
        await expect.poll(() => layer.isLoaded).toBe(true);
        const picked = await deck.pickObjectAsync({x: 32, y: 32});
        expect(picked?.object, `${view.id} ${cap} is visible from above`).toBe(datum);
      }
    }
  } finally {
    deck.finalize();
  }
});

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`ColumnLayer - smooth cap lighting follows each column's slope on ${backend}`, async ({
    skip
  }) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) return skip();

    const size = 64;
    const target = testDevice.createTexture({
      format: 'rgba8unorm',
      width: size,
      height: size,
      usage: Texture.RENDER | Texture.COPY_SRC
    });
    const framebuffer = testDevice.createFramebuffer({
      width: size,
      height: size,
      colorAttachments: [target],
      depthStencilAttachment: 'depth24plus'
    });
    const row = {x: 0, y: size / 2, width: size, height: 1};
    const readback = testDevice.createBuffer({
      byteLength: target.computeMemoryLayout(row).byteLength,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    // At zoom 1, a 12-pixel radius spans 6 common units. The cap heights are 3 and 12.
    const layer = new ColumnLayer({
      data: [
        {position: [-8, 0], height: 4.5},
        {position: [8, 0], height: 18}
      ],
      cap: 'cone',
      radiusUnits: 'pixels',
      radius: 24,
      coverage: 0.5,
      getElevation: d => d.height,
      elevationScale: 2,
      getFillColor: [200, 200, 200],
      material: {ambient: 0, diffuse: 1, specularColor: [0, 0, 0]}
    });
    const deck = new Deck({
      device: testDevice,
      width: size,
      height: size,
      useDevicePixels: false,
      views: new OrthographicView(),
      initialViewState: {target: [0, 0, 50], zoom: 1},
      effects: [new LightingEffect({overhead: new DirectionalLight()})],
      layers: [layer],
      _framebuffer: framebuffer
    });
    try {
      await expect.poll(() => deck.isInitialized && layer.isLoaded).toBe(true);
      await expect
        .poll(() => layer.getModels().every(model => model.pipeline.linkStatus === 'success'))
        .toBe(true);
      deck.redraw('read cone lighting');
      target.readBuffer(row, readback);
      const pixels = new Uint8Array(await readback.readAsync());
      // A vertical light scales the diffuse color by the normal's z component.
      for (const [x, slope] of [
        [16, 0.5],
        [48, 2]
      ]) {
        const expected = 200 / Math.hypot(1, slope);
        expect(Math.abs(pixels[x * 4] - expected)).toBeLessThanOrEqual(1);
      }
    } finally {
      deck.finalize();
      readback.destroy();
      framebuffer.destroy();
      target.destroy();
    }
  });
}

test('ColumnLayer updates normalized fill and line colors through Deck context', () => {
  const getLineColor = () => [1, 0.5, 0, 0] as const;
  testLayer({
    Layer: ColumnLayer,
    onError: error => {
      throw error;
    },
    testCases: [
      {props: {data: [{position: [0, 0]}], getLineColor}},
      {
        onBeforeUpdate: ({layer}) => {
          layer.context.layerManager.setProps({normalizedColors: true});
        },
        onAfterUpdate: ({layer}) => {
          const attributes = layer.getAttributeManager()!.attributes;
          expect(Array.from(attributes.instanceFillColors.value!)).toEqual([0, 0, 0, 1]);
          expect(Array.from(attributes.instanceLineColors.value!.slice(0, 4))).toEqual([
            255, 128, 0, 0
          ]);
        }
      }
    ]
  });
});
