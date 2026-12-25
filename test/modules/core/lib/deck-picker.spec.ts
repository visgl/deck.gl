// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {LayerManager, MapView, OrthographicView} from '@deck.gl/core';
import {PolygonLayer, ScatterplotLayer} from '@deck.gl/layers';
import DeckPicker from '@deck.gl/core/lib/deck-picker';
import {device} from '@deck.gl/test-utils/vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Computation} from '@luma.gl/engine';
import type {CanvasContext} from '@luma.gl/core';

const DEVICE_RECT_TEST_CASES = [
  {
    title: 'at center with radius',
    input: {deviceX: 5, deviceY: 5, deviceRadius: 1, deviceWidth: 10, deviceHeight: 10},
    output: {x: 4, y: 4, width: 3, height: 3}
  },
  {
    title: 'at center without radius',
    input: {deviceX: 5, deviceY: 5, deviceRadius: 0, deviceWidth: 10, deviceHeight: 10},
    output: {x: 5, y: 5, width: 1, height: 1}
  },
  {
    title: 'clipped by bounds',
    input: {deviceX: 0, deviceY: 10, deviceRadius: 1, deviceWidth: 10, deviceHeight: 10},
    output: {x: 0, y: 9, width: 2, height: 1}
  },
  {
    title: 'x out of bounds',
    input: {deviceX: -1, deviceY: 1, deviceRadius: 0, deviceWidth: 1, deviceHeight: 1},
    output: null
  },
  {
    title: 'y out of bounds',
    input: {deviceX: 0, deviceY: 2, deviceRadius: 0, deviceWidth: 1, deviceHeight: 1},
    output: null
  }
];

test('DeckPicker#getPickingRect', () => {
  const deckPicker = new DeckPicker(device);

  for (const testCase of DEVICE_RECT_TEST_CASES) {
    expect(
      deckPicker._getPickingRect(testCase.input),
      `${testCase.title}: returns correct result`
    ).toEqual(testCase.output);
  }
});

test('DeckPicker#_resizeBuffer uses drawing buffer size', () => {
  const deckPicker = new DeckPicker(device);
  const drawingBufferSize: [number, number] = [37, 41];
  const canvasContext = {
    getCSSSize: () => [10, 11],
    getDrawingBufferSize: () => drawingBufferSize
  } as CanvasContext;

  try {
    deckPicker._resizeBuffer(canvasContext);

    expect(deckPicker.pickingFBO?.width, 'pickingFBO width follows drawing buffer').toBe(
      drawingBufferSize[0]
    );
    expect(deckPicker.pickingFBO?.height, 'pickingFBO height follows drawing buffer').toBe(
      drawingBufferSize[1]
    );
    expect(
      deckPicker.depthFBO,
      'depthFBO is generated when float texture is renderable'
    ).toBeTruthy();
    expect(deckPicker.depthFBO?.width, 'depthFBO width follows drawing buffer').toBe(
      drawingBufferSize[0]
    );
    expect(deckPicker.depthFBO?.height, 'depthFBO height follows drawing buffer').toBe(
      drawingBufferSize[1]
    );
  } finally {
    deckPicker.finalize();
  }
});

/* eslint-disable max-statements */
test('DeckPicker#pick empty', () => {
  const deckPicker = new DeckPicker(device);
  const view = new MapView();
  const viewport = view.makeViewport({
    width: 100,
    height: 100,
    viewState: {longitude: 0, latitude: 0, zoom: 1}
  });
  const layerManager = new LayerManager(device, {viewport});
  const drawAndSample = vi.spyOn(deckPicker, '_drawAndSample');

  const opts = {
    layers: [],
    views: [view],
    viewports: [viewport],
    effects: [],
    onViewportActive: layerManager.activateViewport,
    x: 1,
    y: 1
  };

  const layer = new ScatterplotLayer({
    data: [{position: [0, 0]}, {position: [0, 0]}],
    radiusMinPixels: 100,
    pickable: true
  });
  layerManager.setLayers([layer]);

  let output = deckPicker.pickObject(opts);
  expect(output.result, 'No layer is picked').toEqual([]);
  expect(output.emptyInfo.x, 'emptyInfo.x is populated').toBeTruthy();
  expect(output.emptyInfo.coordinate[0], 'emptyInfo.coordinate is populated').toBeTruthy();

  output = deckPicker.pickObjects(opts);
  expect(output, 'No layer is picked').toEqual([]);

  expect(deckPicker.pickingFBO, 'pickingFBO is not generated').toBeFalsy();

  opts.layers = [layer];
  deckPicker.setProps({_pickable: false});
  output = deckPicker.pickObject(opts);
  expect(output.result, 'No layer is picked').toEqual([]);

  expect(deckPicker.pickingFBO, 'pickingFBO is not generated').toBeFalsy();

  deckPicker.setProps({_pickable: true});
  output = deckPicker.pickObject(opts);
  expect(output.result[0].layer, 'Layer is picked').toBe(layer);
  expect(
    drawAndSample,
    'the active canvas context reaches synchronous picking'
  ).toHaveBeenCalledWith(
    expect.objectContaining({canvasContext: device.getDefaultCanvasContext()})
  );

  expect(deckPicker.pickingFBO, 'pickingFBO is generated').toBeTruthy();

  layerManager.finalize();
  deckPicker.finalize();
});

/* eslint-disable max-statements */
test('DeckPicker#pick async empty', async () => {
  const deckPicker = new DeckPicker(device);
  const view = new MapView();
  const viewport = view.makeViewport({
    width: 100,
    height: 100,
    viewState: {longitude: 0, latitude: 0, zoom: 1}
  });
  const layerManager = new LayerManager(device, {viewport});
  const drawAndSampleAsync = vi.spyOn(deckPicker, '_drawAndSampleAsync');

  const opts = {
    layers: [],
    views: [view],
    viewports: [viewport],
    effects: [],
    onViewportActive: layerManager.activateViewport,
    x: 1,
    y: 1
  };

  const layer = new ScatterplotLayer({
    data: [{position: [0, 0]}, {position: [0, 0]}],
    radiusMinPixels: 100,
    pickable: true
  });
  layerManager.setLayers([layer]);

  let output = await deckPicker.pickObjectAsync(opts);
  expect(output.result, 'No layer is picked (async)').toEqual([]);
  expect(output.emptyInfo.x, 'emptyInfo.x is populated (async)').toBeTruthy();

  const outputObjects = await deckPicker.pickObjectsAsync(opts);
  expect(outputObjects, 'No layer is picked (async pickObjects)').toEqual([]);

  opts.layers = [layer];
  deckPicker.setProps({_pickable: true});
  output = await deckPicker.pickObjectAsync(opts);
  expect(output.result[0].layer, 'Layer is picked (async)').toBe(layer);
  expect(
    drawAndSampleAsync,
    'the active canvas context reaches asynchronous picking'
  ).toHaveBeenCalledWith(
    expect.objectContaining({canvasContext: device.getDefaultCanvasContext()})
  );

  expect(deckPicker.pickingFBO, 'pickingFBO is generated (async)').toBeTruthy();

  layerManager.finalize();
  deckPicker.finalize();
});

for (const async of [false, true]) {
  test(`DeckPicker#hover without a viewport clears the last hovered object${async ? ' (async)' : ''}`, async () => {
    const deckPicker = new DeckPicker(device);
    const view = new MapView();
    const viewport = view.makeViewport({
      width: 100,
      height: 100,
      viewState: {longitude: 0, latitude: 0, zoom: 1}
    });
    const layerManager = new LayerManager(device, {viewport});
    const layer = new ScatterplotLayer({
      data: [{position: [0, 0]}],
      radiusMinPixels: 100,
      pickable: true,
      autoHighlight: true
    });
    layerManager.setLayers([layer]);
    const updateAutoHighlight = vi.spyOn(layer, 'updateAutoHighlight');
    const pick = (viewports: (typeof viewport)[]) => {
      const opts = {
        layers: [layer],
        views: [view],
        viewports,
        effects: [],
        onViewportActive: layerManager.activateViewport,
        x: 1,
        y: 1,
        mode: 'hover'
      };
      return async ? deckPicker.pickObjectAsync(opts) : deckPicker.pickObject(opts);
    };

    let output = await pick([viewport]);
    expect(output.result[0].picked, 'the layer is hovered').toBe(true);

    // A pointerleave picks outside every viewport.
    output = await pick([]);
    expect(output.result, 'the left layer gets a leave info').toHaveLength(1);
    expect(output.result[0].layer).toBe(layer);
    expect(output.result[0].picked, 'the leave info is not picked').toBe(false);
    expect(output.result[0].index).toBe(-1);
    expect(updateAutoHighlight, 'the auto highlight is cleared').toHaveBeenLastCalledWith(
      expect.objectContaining({picked: false})
    );
    expect(deckPicker.lastPickedInfo.layerId, 'the hovered object is reset').toBe(null);

    output = await pick([]);
    expect(output.result, 'a second leave sends nothing').toEqual([]);

    layerManager.finalize();
    deckPicker.finalize();
  });
}

test('DeckPicker#async hover pick that finishes after a pointerleave keeps the hover cleared', async () => {
  const deckPicker = new DeckPicker(device);
  const view = new MapView();
  const viewport = view.makeViewport({
    width: 100,
    height: 100,
    viewState: {longitude: 0, latitude: 0, zoom: 1}
  });
  const layerManager = new LayerManager(device, {viewport});
  const layer = new ScatterplotLayer({
    data: [{position: [0, 0]}],
    radiusMinPixels: 100,
    pickable: true,
    autoHighlight: true
  });
  layerManager.setLayers([layer]);
  const updateAutoHighlight = vi.spyOn(layer, 'updateAutoHighlight');
  const getOptions = (viewports: (typeof viewport)[]) => ({
    layers: [layer],
    views: [view],
    viewports,
    effects: [],
    onViewportActive: layerManager.activateViewport,
    x: 1,
    y: 1,
    mode: 'hover'
  });

  // The hover pick waits for its readback while the pointer leaves the canvas.
  const hoverPick = deckPicker.pickObjectAsync(getOptions([viewport]));
  await deckPicker.pickObjectAsync(getOptions([]));
  const staleOutput = await hoverPick;

  expect(staleOutput.result, 'the stale hover pick reports nothing').toEqual([]);
  expect(deckPicker.lastPickedInfo.layerId, 'the hover stays cleared').toBe(null);
  expect(
    updateAutoHighlight,
    'the stale pick does not highlight the layer'
  ).not.toHaveBeenCalledWith(expect.objectContaining({picked: true}));

  layerManager.finalize();
  deckPicker.finalize();
});

test('DeckPicker#hover clears a hovered layer that becomes unpickable', () => {
  const deckPicker = new DeckPicker(device);
  const view = new MapView();
  const viewport = view.makeViewport({
    width: 100,
    height: 100,
    viewState: {longitude: 0, latitude: 0, zoom: 1}
  });
  const layerManager = new LayerManager(device, {viewport});
  const makeLayers = (pickable: boolean) => [
    new ScatterplotLayer({
      id: 'hovered',
      data: [{position: [0, 0]}],
      radiusMinPixels: 100,
      pickable,
      autoHighlight: true
    }),
    // Another pickable layer keeps the normal picking path active.
    new ScatterplotLayer({id: 'other', data: [{position: [90, 60]}], pickable: true})
  ];
  const pick = (layers: ScatterplotLayer[]) =>
    deckPicker.pickObject({
      layers,
      views: [view],
      viewports: [viewport],
      effects: [],
      onViewportActive: layerManager.activateViewport,
      x: 1,
      y: 1,
      mode: 'hover'
    });

  let layers = makeLayers(true);
  layerManager.setLayers(layers);
  expect(pick(layers).result[0].picked, 'the layer is hovered').toBe(true);

  layers = makeLayers(false);
  layerManager.setLayers(layers);
  const updateAutoHighlight = vi.spyOn(layers[0], 'updateAutoHighlight');
  const output = pick(layers);
  expect(output.result.map(info => [info.layer?.id, info.picked])).toEqual([['hovered', false]]);
  expect(updateAutoHighlight, 'the auto highlight is cleared').toHaveBeenCalledWith(
    expect.objectContaining({picked: false})
  );

  layerManager.finalize();
  deckPicker.finalize();
});

/** A square canvas with one device pixel per CSS pixel. */
function makeCanvasContext(size: number): CanvasContext {
  return {
    getCSSSize: () => [size, size],
    getDrawingBufferSize: () => [size, size],
    cssToDeviceRatio: () => 1,
    cssToDevicePixels: ([x, y]: number[], yInvert = true) => ({
      x,
      y: yInvert ? size - 1 - y : y,
      width: 1,
      height: 1
    })
  } as unknown as CanvasContext;
}

test('DeckPicker#pick async on WebGPU uses a top-left framebuffer origin', async ({skip}) => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    skip();
    return;
  }

  const size = 64;
  const canvasContext = makeCanvasContext(size);
  // The view covers the top quarter of the canvas. Its dot is centered at CSS [32, 8].
  const view = new OrthographicView({id: 'top', x: 0, y: 0, width: '100%', height: '25%'});
  const viewport = view.makeViewport({
    width: size,
    height: size,
    viewState: {target: [0, 0, 0], zoom: 0}
  });
  const layer = new ScatterplotLayer({
    id: 'webgpu-picking-origin',
    data: [{position: [0, 0]}],
    getPosition: point => point.position,
    radiusUnits: 'pixels',
    getRadius: 4,
    pickable: true
  });
  const deckPicker = new DeckPicker(webgpuDevice);
  const layerManager = new LayerManager(webgpuDevice, {viewport});

  try {
    layerManager.setLayers([layer]);
    const opts = {
      layers: layerManager.getLayers(),
      views: {[view.id]: view},
      viewports: [viewport],
      effects: [],
      onViewportActive: layerManager.activateViewport,
      canvasContext
    };

    const beginRenderPass = vi.spyOn(webgpuDevice, 'beginRenderPass');
    let output = await deckPicker.pickObjectAsync({...opts, x: 32, y: 8});
    expect(output.result[0]?.layer, 'the dot is picked in the top quarter').toBe(layer);
    expect(
      beginRenderPass.mock.calls[0][0]?.parameters?.scissorRect,
      'the picking scissor rectangle has a top-left origin'
    ).toEqual([32, 8, 1, 1]);
    beginRenderPass.mockRestore();

    output = await deckPicker.pickObjectAsync({...opts, x: 32, y: size - 8});
    expect(output.result, 'nothing is picked in the bottom quarter').toEqual([]);

    // Picking below the dot, the closest dot pixel is above the pick point (larger bottom-left y)
    output = await deckPicker.pickObjectAsync({...opts, x: 32, y: 16, radius: 6});
    expect(output.result[0]?.layer, 'the dot is picked within the radius').toBe(layer);
    expect(
      output.result[0]?.devicePixel?.[1],
      'readback rows are in bottom-to-top order'
    ).toBeGreaterThan(size - 1 - 16);
  } finally {
    layerManager.finalize();
    deckPicker.finalize();
  }
});

test('DeckPicker#large WebGPU regions return visible objects in pixel order', async ({skip}) => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    skip();
    return;
  }

  // An odd width exercises row padding and a partial workgroup at the edge.
  const size = 1025;
  const view = new OrthographicView();
  const viewport = view.makeViewport({width: size, height: size, viewState: {zoom: 0}});
  // Only the last column intersects the first marker.
  const points = [{position: [516.5, -200]}, {position: [0, -100]}, {position: [0, 0]}];
  const markers = new ScatterplotLayer({
    data: points,
    pickable: true,
    antialiasing: false,
    radiusUnits: 'pixels',
    getRadius: 5
  });
  // The square covers the last marker. Its outline and fill have different picking colors.
  const square = {polygon: [-40, -40, -40, 40, 40, 40, 40, -40]};
  const polygon = new PolygonLayer({
    data: [square],
    positionFormat: 'XY',
    pickable: true,
    lineWidthUnits: 'pixels',
    getLineWidth: 4
  });
  const deckPicker = new DeckPicker(webgpuDevice);
  const layerManager = new LayerManager(webgpuDevice, {viewport});
  const dispatch = vi.spyOn(Computation.prototype, 'dispatch');
  try {
    layerManager.setLayers([markers, polygon]);
    const options = {
      layers: layerManager.getLayers(),
      views: {[view.id]: view},
      viewports: [viewport],
      effects: [],
      onViewportActive: layerManager.activateViewport,
      canvasContext: makeCanvasContext(size)
    };
    const region = {...options, x: 0, y: 0, width: size - 1, height: size - 1};
    const [fill, stroke] = polygon.getSubLayers();
    const hits = await deckPicker.pickObjectsAsync(region);
    expect(hits.map(hit => hit.index)).toEqual([0, 1, 0]);
    expect(hits[0].layer).toBe(polygon);
    expect(hits[0].sourceLayer).toBe(stroke);
    expect(hits[0].object).toBe(square);
    expect(hits[1].layer).toBe(markers);
    expect(hits[1].object).toBe(points[1]);
    expect(hits[2].object).toBe(points[0]);

    const limited = await deckPicker.pickObjectsAsync({...region, maxObjects: 2});
    expect(limited.map(hit => hit.object)).toEqual([square, points[1]]);

    // A point pick covering the same pixels still needs their exact locations.
    const point = await deckPicker.pickObjectAsync({...options, x: 508, y: 497, radius: 530});
    expect(point.result[0].sourceLayer).toBe(fill);
    expect(point.result[0].object).toBe(square);
    expect(point.result[0].devicePixel).toEqual([508, 527]);
    expect(dispatch, 'only the two rectangles use compute').toHaveBeenCalledTimes(2);
  } finally {
    dispatch.mockRestore();
    layerManager.finalize();
    deckPicker.finalize();
  }
});
