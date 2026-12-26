// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {Tile3DLayer} from '@deck.gl/geo-layers';
import {DynamicTexture} from '@luma.gl/graph/api';
import {ScenegraphLayer, SimpleMeshLayer} from '@deck.gl/mesh-layers';
import {NullDevice} from '@luma.gl/core/test-utils';
import {
  MESH_COLUMN_DEFINITIONS,
  prepareMeshColumnTransforms
} from '../../../modules/mesh-layers/src/utils/mesh-columns';
import {GroupNode, ModelNode} from '@luma.gl/engine';
import {type LayerContext, Viewport, _LayerColumns as LayerColumns} from '@deck.gl/core';
import {Field, FixedSizeList, Float32, vectorFromArray} from 'apache-arrow';

test('first draw waits for columns even with an explicit instance count', () => {
  const onFirstDraw = vi.fn();
  const layer = new ScenegraphLayer({numInstances: 2, onFirstDraw});
  layer.state = {scenegraph: new GroupNode([]), columns: {loading: true, length: 0}} as never;
  layer.draw({context: {}});
  expect(onFirstDraw).not.toHaveBeenCalled();
});

test('an empty prepared column completes the first-draw lifecycle', () => {
  const onFirstDraw = vi.fn();
  const layer = new ScenegraphLayer({onFirstDraw});
  layer.state = {scenegraph: new GroupNode([]), columns: {loading: false, length: 0}} as never;
  layer.context = {viewport: new Viewport()} as LayerContext;
  layer.draw({context: {}});
  expect(onFirstDraw).toHaveBeenCalledOnce();
});

/** A model that reports each draw result in turn, as luma does while resources load */
function makeModelNode(drawResults: boolean[], laterResult = true, isErrored = false) {
  const model = {
    pipeline: {isErrored},
    vertexArray: {getDrawValidationError: () => null},
    bindings: {},
    setInstanceCount: vi.fn(),
    shaderInputs: {setProps: vi.fn()},
    draw: vi.fn(() => drawResults.shift() ?? laterResult),
    destroy: vi.fn(),
    // The test owns the model, so the node does not adopt it
    owner: null
  };
  return new ModelNode({model} as never);
}

test('first draw waits until every model has drawn', () => {
  const onFirstDraw = vi.fn();
  const layer = new ScenegraphLayer({numInstances: 1, onFirstDraw});
  layer.state = {
    scenegraph: new GroupNode([makeModelNode([true, true]), makeModelNode([false, true])])
  } as never;
  layer.context = {viewport: new Viewport()} as LayerContext;
  const setNeedsRedraw = vi.spyOn(layer, 'setNeedsRedraw').mockImplementation(() => {});

  layer.draw({context: {}});
  expect(onFirstDraw, 'a model skipped its draw').not.toHaveBeenCalled();
  expect(setNeedsRedraw, 'checks again next frame').toHaveBeenCalled();

  layer.draw({context: {}});
  layer.draw({context: {}});
  expect(onFirstDraw, 'signals once when every model drew').toHaveBeenCalledOnce();
});

test('first draw waits until columns have drawn', () => {
  const onFirstDraw = vi.fn();
  const layer = new ScenegraphLayer({numInstances: 1, onFirstDraw});
  const draw = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  layer.state = {
    scenegraph: new GroupNode([makeModelNode([])]),
    columns: {loading: false, length: 1, draw}
  } as never;
  layer.context = {viewport: new Viewport()} as LayerContext;
  vi.spyOn(layer, 'setNeedsRedraw').mockImplementation(() => {});

  layer.draw({context: {}});
  expect(onFirstDraw).not.toHaveBeenCalled();
  layer.draw({context: {}});
  expect(onFirstDraw).toHaveBeenCalledOnce();
});

test('a slow child keeps its fallback eligible until the model draws', async () => {
  const device = new NullDevice({});
  const texture = new DynamicTexture(device, {
    width: 1,
    height: 1,
    data: Promise.resolve(new Uint8Array([0, 0, 0, 255]))
  });
  vi.useFakeTimers();
  try {
    const tiles = new Tile3DLayer();
    const child = {id: 'child', content: {}, tileDrawn: false};
    // @ts-expect-error Call the private factory to exercise the real tile callback.
    const layer = tiles._make3DModelLayer(child);
    const node = makeModelNode([], false);
    node.model.bindings = {texture};
    vi.mocked(node.model.draw).mockImplementation(() => texture.isReady);
    layer.state = {scenegraph: new GroupNode([node])} as never;
    layer.context = {viewport: new Viewport()} as LayerContext;
    const setNeedsRedraw = vi.spyOn(layer, 'setNeedsRedraw');

    for (let pass = 0; pass < 100; pass++) layer.draw({context: {}});
    // A background tab can resume long before a texture finishes loading.
    vi.advanceTimersByTime(60000);
    layer.draw({context: {}});
    expect(child.tileDrawn).toBe(false);
    expect(setNeedsRedraw).toHaveBeenCalledTimes(101);

    await texture.ready;
    layer.draw({context: {}});
    expect(child.tileDrawn).toBe(true);
    expect(setNeedsRedraw).toHaveBeenCalledTimes(101);
  } finally {
    vi.useRealTimers();
    texture.destroy();
    device.destroy();
  }
});

test('first draw stops retrying a failed texture but waits for other models', async () => {
  const device = new NullDevice({});
  const texture = new DynamicTexture(device, {data: Promise.reject(new Error('load failed'))});
  try {
    const onFirstDraw = vi.fn();
    const layer = new ScenegraphLayer({numInstances: 1, onFirstDraw});
    const node = makeModelNode([], false);
    node.model.bindings = {texture};
    layer.state = {
      scenegraph: new GroupNode([node, makeModelNode([false, false, true])])
    } as never;
    layer.context = {viewport: new Viewport()} as LayerContext;
    const setNeedsRedraw = vi.spyOn(layer, 'setNeedsRedraw');

    layer.draw({context: {}});
    expect(onFirstDraw).not.toHaveBeenCalled();
    await expect(texture.ready).rejects.toThrow('load failed');
    layer.draw({context: {}});
    expect(onFirstDraw).not.toHaveBeenCalled();
    setNeedsRedraw.mockClear();
    layer.draw({context: {}});
    expect(onFirstDraw).toHaveBeenCalledOnce();
    expect(setNeedsRedraw).not.toHaveBeenCalled();
  } finally {
    texture.destroy();
    device.destroy();
  }
});

test('first draw stops retrying a vertex validation error', () => {
  const onFirstDraw = vi.fn();
  const layer = new ScenegraphLayer({numInstances: 1, onFirstDraw});
  const node = makeModelNode([], false);
  node.model.vertexArray.getDrawValidationError = () => 'invalid binding';
  layer.state = {scenegraph: new GroupNode([node])} as never;
  layer.context = {viewport: new Viewport()} as LayerContext;
  const setNeedsRedraw = vi.spyOn(layer, 'setNeedsRedraw');

  layer.draw({context: {}});
  expect(onFirstDraw).toHaveBeenCalledOnce();
  expect(setNeedsRedraw).not.toHaveBeenCalled();
});

test('first draw does not wait for a model whose shaders failed', () => {
  const onFirstDraw = vi.fn();
  const layer = new ScenegraphLayer({numInstances: 1, onFirstDraw});
  layer.state = {
    scenegraph: new GroupNode([makeModelNode([], false, true)])
  } as never;
  layer.context = {viewport: new Viewport()} as LayerContext;
  vi.spyOn(layer, 'setNeedsRedraw').mockImplementation(() => {});

  layer.draw({context: {}});
  expect(onFirstDraw).toHaveBeenCalledOnce();
});

for (const functional of [false, true]) {
  test('complete matrices ignore other transform accessors (function=' + functional + ')', () => {
    const device = new NullDevice({});
    const matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const ignored = vi.fn(() => {
      throw new Error('ignored accessor evaluated');
    });
    const resources: {destroy(): void}[] = [];
    try {
      const bindings = prepareMeshColumnTransforms(
        device,
        {
          data: [],
          getTransformMatrix: functional ? () => matrix : matrix,
          getScale: ignored,
          getOrientation: ignored,
          getTranslation: ignored
        },
        {at: () => undefined},
        2,
        resource => resources.push(resource)
      );
      expect(Object.keys(bindings)).toHaveLength(4);
      expect(ignored).not.toHaveBeenCalled();
    } finally {
      resources.forEach(resource => resource.destroy());
      device.destroy();
    }
  });
}

test('Mesh Arrow fallbacks preserve byte defaults and toggle authored colors', async () => {
  const device = new NullDevice({});
  try {
    const positions = vectorFromArray(
      [[0, 0, 0]],
      new FixedSizeList(3, new Field('x', new Float32()))
    );
    for (const Layer of [SimpleMeshLayer, ScenegraphLayer]) {
      const defaults = new Layer().props;
      const defaultColor = defaults.getColor as readonly number[];
      const columns = new LayerColumns(
        device,
        {
          positions: MESH_COLUMN_DEFINITIONS.positions,
          colors: {...MESH_COLUMN_DEFINITIONS.colors, defaultColor}
        },
        'Mesh'
      );
      try {
        const props = new Layer({getPosition: positions}).props;
        const readColor = () => Array.from((columns as any).prepared.columns.instanceColors.value);
        const failed = (error: Error) => {
          throw error;
        };
        await columns.update(props, () => {}, failed, undefined, undefined, true, true);
        expect(readColor()).toEqual(Array.from(defaultColor));
        const authored = new Layer({getPosition: positions, getColor: [1, 0.5, 0, 0]}).props;
        let oldProps = props;
        for (const normalizedColors of [true, false, true]) {
          await columns.updateIfNeeded(
            {props: authored, oldProps, changeFlags: {}},
            {normalizedColors, dataLoading: false, changed: () => {}, failed}
          );
          expect(readColor()).toEqual(normalizedColors ? [255, 128, 0, 0] : [1, 0, 0, 0]);
          oldProps = authored as typeof props;
        }
      } finally {
        columns.destroy();
      }
    }
  } finally {
    device.destroy();
  }
});
