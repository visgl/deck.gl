// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {CompositeLayer, Deck, OrthographicView, type Layer} from '@deck.gl/core';
import {GeoJsonLayer, IconLayer} from '@deck.gl/layers';
import {device} from '@deck.gl/test-utils/vitest';
import type {Device} from '@luma.gl/core';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {expect, test} from 'vitest';
import {testPickingLayer} from './test-picking-layer';

/** Screen positions, relative to the center, of the icons that the tests draw. */
const ICON_X = [-48, -16, 16, 48];

/** A single white pixel, so that icons are solid squares. */
const createIconProps = (testDevice: Device) => ({
  iconAtlas: testDevice.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    data: new Uint8Array([255, 255, 255, 255])
  }),
  iconMapping: {square: {x: 0, y: 0, width: 1, height: 1, mask: true}}
});

/** Draws one icon for each position in a data row. */
class IconGroupLayer extends CompositeLayer<{
  data: number[][];
  iconProps: ReturnType<typeof createIconProps>;
}> {
  static layerName = 'IconGroupLayer';

  /** Creates one icon per position, each linked to its data row. */
  renderLayers() {
    const {data, iconProps} = this.props;
    return new IconLayer(
      this.getSubLayerProps({
        id: 'icons',
        data: data.flatMap((row, index) =>
          row.map(x => this.getSubLayerRow({position: [x, 0]}, row, index))
        ),
        ...iconProps,
        getPosition: d => d.position,
        getIcon: () => 'square',
        getSize: 12,
        getColor: [0, 0, 255]
      })
    );
  }
}

/** Creates a deck, and a function that renders a layer and returns which icons are highlighted. */
function createTestDeck(testDevice: Device) {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const errors: Error[] = [];
  let highlighted: number[] = [];
  const deck = new Deck({
    parent,
    device: testDevice,
    width: 128,
    height: 128,
    useDevicePixels: false,
    views: new OrthographicView(),
    initialViewState: {target: [0, 0, 0], zoom: 0},
    onError: error => errors.push(error),
    onAfterRender: () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const context = canvas.getContext('2d')!;
      context.drawImage(deck.getCanvas()!, 0, 0);
      highlighted = ICON_X.filter(x => {
        const [red, , blue] = context.getImageData(64 + x, 64, 1, 1).data;
        return red > 200 && blue < 60;
      });
    }
  });
  return {
    deck,
    async expectHighlighted(layer: Layer, expected: number[]) {
      deck.setProps({layers: [layer]});
      await expect.poll(() => layer.isLoaded).toBe(true);
      await expect.poll(() => highlighted).toEqual(expected);
      expect(errors).toEqual([]);
    },
    finalize() {
      deck.finalize();
      parent.remove();
    }
  };
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`IconLayer uses the source rows of a composite layer on ${backend}`, async ({skip}) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) return skip();

    const iconProps = createIconProps(testDevice);
    const {deck, expectHighlighted, finalize} = createTestDeck(testDevice);
    const createLayer = (data: number[][], highlightedObjectIndex: number | null = null) =>
      new IconGroupLayer({
        id: 'groups',
        data,
        iconProps,
        pickable: true,
        highlightColor: [255, 0, 0, 255],
        highlightedObjectIndex
      });
    const data = [
      [-48, -16],
      [16, 48]
    ];

    try {
      await expectHighlighted(createLayer(data, 0), [-48, -16]);
      await expectHighlighted(createLayer(data, 1), [16, 48]);

      // Rows that arrive after the layer is created
      await expectHighlighted(createLayer([], 1), []);
      await expectHighlighted(createLayer(data, 1), [16, 48]);

      for (const [index, row] of data.entries()) {
        for (const x of row) {
          const info = await deck.pickObjectAsync({x: 64 + x, y: 64});
          expect(info?.index, `row is picked at ${x}`).toBe(index);
          expect(info?.object, `row object is picked at ${x}`).toBe(row);
        }
      }

      // Overlapping icons of the same row are one object
      await expectHighlighted(
        createLayer([
          [0, 0],
          [0, 0]
        ]),
        []
      );
      // Multi-depth picking reads pixels synchronously, which WebGPU does not support
      if (backend === 'webgl') {
        const infos = deck.pickMultipleObjects({x: 64, y: 64});
        expect(infos.map(info => info.index).sort(), 'each row is picked once').toEqual([0, 1]);
      }
    } finally {
      finalize();
      iconProps.iconAtlas.destroy();
    }
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`IconLayer updates picking when rowIndexes change on ${backend}`, async ({skip}) => {
    const testDevice = backend === 'webgpu' ? await getWebGPUTestDevice('core') : device;
    if (!testDevice) return skip();

    const iconProps = createIconProps(testDevice);
    const {deck, expectHighlighted, finalize} = createTestDeck(testDevice);

    /** Renders two icons and returns the index that is picked at each. */
    const pick = async (rowIndexes?: number[]) => {
      const points = [{position: [-16, 0]}, {position: [16, 0]}];
      const layer = new IconLayer({
        id: 'icons',
        data: rowIndexes
          ? Object.assign(points, {attributes: {rowIndexes: new Uint32Array(rowIndexes)}})
          : points,
        ...iconProps,
        pickable: true,
        getIcon: () => 'square',
        getSize: 12,
        getColor: [0, 0, 255]
      });
      await expectHighlighted(layer, []);
      await expect.poll(() => layer.getModels()[0]?.pipeline.linkStatus).toBe('success');
      const left = await deck.pickObjectAsync({x: 48, y: 64});
      const right = await deck.pickObjectAsync({x: 80, y: 64});
      return {indexes: [left?.index, right?.index], model: layer.getModels()[0]};
    };

    try {
      expect((await pick()).indexes).toEqual([0, 1]);
      const added = await pick([5, 7]);
      expect(added.indexes).toEqual([5, 7]);
      const replaced = await pick([8, 6]);
      expect(replaced.indexes).toEqual([8, 6]);
      expect(replaced.model === added.model, 'new values keep the model').toBe(true);
      expect((await pick()).indexes).toEqual([0, 1]);
    } finally {
      finalize();
      iconProps.iconAtlas.destroy();
    }
  });
}

/** The points data array of this collection does not line up with the feature indices. */
const FEATURES = [
  {
    type: 'LineString',
    coordinates: [
      [-60, 40],
      [60, 40]
    ]
  },
  {
    type: 'MultiPoint',
    coordinates: [
      [-48, 0],
      [-16, 0]
    ]
  },
  {type: 'Point', coordinates: [16, 0]}
].map(geometry => ({type: 'Feature', properties: {}, geometry}));

test('GeoJsonLayer highlights icons by feature index', async () => {
  const iconProps = createIconProps(device);
  const {expectHighlighted, finalize} = createTestDeck(device);
  const createLayer = (highlightedObjectIndex: number) =>
    new GeoJsonLayer({
      id: 'geojson',
      data: FEATURES as any,
      pointType: 'icon',
      ...iconProps,
      getIcon: () => 'square',
      getIconSize: 12,
      getIconColor: [0, 0, 255],
      highlightColor: [255, 0, 0, 255],
      highlightedObjectIndex
    });

  try {
    await expectHighlighted(createLayer(0), []);
    await expectHighlighted(createLayer(1), [-48, -16]);
    await expectHighlighted(createLayer(2), [16]);
  } finally {
    finalize();
    iconProps.iconAtlas.destroy();
  }
});

/** Renders a GeoJsonLayer as a sub layer. */
class ParentLayer extends CompositeLayer<{geojsonProps: any}> {
  static layerName = 'ParentLayer';

  /** Creates the GeoJsonLayer with the picking props of this layer. */
  renderLayers() {
    return new GeoJsonLayer(this.props.geojsonProps, this.getSubLayerProps({id: 'geojson'}));
  }
}

for (const nested of [false, true]) {
  const suffix = nested ? ' in a composite layer' : '';
  test(`GeoJsonLayer highlights the same feature in circles and icons${suffix}`, async () => {
    const iconProps = createIconProps(device);
    const geojsonProps = {
      id: 'geojson',
      data: FEATURES,
      pointType: 'circle+icon',
      ...iconProps,
      getIcon: () => 'square',
      pickable: true,
      autoHighlight: true
    } as any;
    const layer = nested
      ? new ParentLayer({id: 'parent', geojsonProps, pickable: true, autoHighlight: true})
      : new GeoJsonLayer(geojsonProps);
    const id = nested ? 'parent-geojson' : 'geojson';

    // Circles are the rows [feature 1, feature 1, feature 2]. Icons use the feature index.
    const cases = [
      {picked: 'circle', color: 3, circle: 3, icon: 3},
      {picked: 'circle', color: 2, circle: 2, icon: 2},
      {picked: 'circle', color: 1, circle: 1, icon: 2},
      {picked: 'icon', color: 2, circle: 1, icon: 2}
    ];
    await testPickingLayer({
      layer,
      testCases: cases.map(({picked, color, ...expected}) => ({
        pickedColor: new Uint8Array([color, 0, 0, 0]),
        pickedLayerId: `${id}-points-${picked}`,
        mode: 'hover',
        onAfterUpdate: ({subLayers}) => {
          const geojsonSubLayers = nested ? subLayers[0].getSubLayers() : subLayers;
          for (const type in expected) {
            const subLayer = geojsonSubLayers.find(l => l.id === `${id}-points-${type}`);
            const {picking} = subLayer.getModels()[0].shaderInputs.getUniformValues();
            expect(picking.isHighlightActive, type).toBe(true);
            expect(picking.highlightedObjectColor, type).toEqual([expected[type], 0, 0]);
          }
        }
      }))
    });
    iconProps.iconAtlas.destroy();
  });
}
