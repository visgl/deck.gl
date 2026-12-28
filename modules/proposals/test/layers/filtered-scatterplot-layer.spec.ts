// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Deck, OrthographicView, type Layer} from '@deck.gl/core';
import {FilteredScatterplotLayer} from '@deck.gl/proposals/layers';
import {Buffer, Texture, type Device} from '@luma.gl/core';
import type {Model} from '@luma.gl/engine';
import {DrawCommandBuffer, GPUCommandGraph} from '@luma.gl/graph/api';
import {GPUCrossfilter} from '@luma.gl/graph/gpu-crossfilter';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {expect, it} from 'vitest';
import {vi, type MockInstance} from 'vitest';

const TEST_VIEWPORT_SIZE = 64;
const TEST_TIMEOUT_MILLISECONDS = 10_000;
const ROW_PIXELS = [
  [16, 16],
  [48, 16],
  [16, 48],
  [48, 48]
];
type TestDeck = Deck<OrthographicView>;

it('FilteredScatterplotLayer links and submits a caller-owned indirect draw', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    void 0;
    void 0;
    return;
  }

  const positions = device.createBuffer({
    id: 'luspatial-browser-test-positions',
    data: new Float32Array([-0.25, -0.25, 0.25, 0.25]),
    usage: Buffer.STORAGE | Buffer.COPY_DST
  });
  const pointIds = device.createBuffer({
    id: 'luspatial-browser-test-point-ids',
    data: new Uint32Array([0, 1]),
    usage: Buffer.STORAGE | Buffer.COPY_DST
  });
  const drawCommands = new DrawCommandBuffer(device, {
    id: 'luspatial-browser-test-draw-commands',
    type: 'draw',
    commands: [{vertexCount: 6, instanceCount: 2}]
  });
  let layerError: Error | null = null;
  let deckError: Error | null = null;
  const layer = new FilteredScatterplotLayer({
    id: 'luspatial-browser-test-layer',
    data: [],
    positions,
    pointIds,
    drawCommands,
    pickable: true,
    onError: error => {
      layerError = error;
      return true;
    }
  });
  const parent = document.createElement('div');
  parent.style.width = `${TEST_VIEWPORT_SIZE}px`;
  parent.style.height = `${TEST_VIEWPORT_SIZE}px`;
  document.body.append(parent);
  let deck: TestDeck | null = null;

  try {
    deck = createTestDeck(device, parent, layer, error => {
      deckError = error;
    });
    await waitForDeckInitialization(deck, () => layerError ?? deckError);
    const model = await waitForLayerModel(layer, () => layerError ?? deckError);
    await waitForPipeline(model);

    const drawSpy = vi.spyOn(model, 'drawCommand');
    deck.redraw('luSpatial browser smoke');
    await waitForIndirectDraw(drawSpy, () => layerError ?? deckError);

    expect(model.pipeline.linkStatus, 'the real WebGPU pipeline linked').toBe('success');
    expect(layerError, 'the layer reported no error').toBe(null);
    expect(deckError, 'Deck reported no rendering error').toBe(null);
    expect(
      Boolean(drawSpy.mock.calls.length > 0),
      'the real indirect draw command was submitted'
    ).toBe(true);

    deck.finalize();
    deck = null;
    expect(Boolean(positions.destroyed), 'the caller-owned position buffer remains alive').toBe(
      false
    );
    expect(Boolean(pointIds.destroyed), 'the caller-owned point-ID buffer remains alive').toBe(
      false
    );
    expect(
      Boolean(drawCommands.buffer.destroyed),
      'the caller-owned command buffer remains alive'
    ).toBe(false);
  } finally {
    deck?.finalize();
    parent.remove();
    drawCommands.destroy();
    positions.destroy();
    pointIds.destroy();
  }

  void 0;
});

it('FilteredScatterplotLayer draws and picks the rows a GPU filter selects', async context => {
  const device = await getWebGPUTestDevice();
  if (!device) return context.skip();

  const createStorage = (data: Float32Array | Uint32Array | Uint8Array) =>
    device.createBuffer({data, usage: Buffer.STORAGE | Buffer.COPY_DST});
  // One row per quadrant, centered on ROW_PIXELS.
  const positions = createStorage(new Float32Array([-16, -16, 16, -16, -16, 16, 16, 16]));
  const colors = createStorage(
    new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 0, 255])
  );
  const radii = createStorage(new Float32Array([4, 6, 9, 12]));
  const values = createStorage(new Float32Array([10, 20, 30, 40]));
  const pointIds = createStorage(new Uint32Array(4));
  const drawCommands = new DrawCommandBuffer(device, {
    type: 'draw',
    commands: [{vertexCount: 6, instanceCount: 0}]
  });

  const graph = new GPUCommandGraph(device, {id: 'filtered-scatterplot-test'});
  const importColumn = <FormatT extends 'float32' | 'uint32'>(
    id: string,
    buffer: Buffer,
    format: FormatT
  ) =>
    graph.createDataView(
      graph.importBuffer({id, byteLength: buffer.byteLength, usage: buffer.usage}, buffer),
      {format, length: 4}
    );
  const crossfilter = new GPUCrossfilter(graph, {
    dimensions: [{id: 'value', kind: 'range', input: importColumn('values', values, 'float32')}],
    views: [
      {
        id: 'points',
        kind: 'visibility',
        output: importColumn('point-ids', pointIds, 'uint32'),
        count: drawCommands.importToGraph(graph).getCommand(0).instanceCount
      }
    ]
  });
  crossfilter.addToGraph();
  const compiledGraph = graph.compile();
  const selectRange = (range: [number, number]) => {
    crossfilter.setRange('value', range);
    const commandEncoder = device.createCommandEncoder();
    compiledGraph.encode(commandEncoder, {parameters: undefined});
    device.submit(commandEncoder.finish());
  };

  const target = device.createTexture({
    width: TEST_VIEWPORT_SIZE,
    height: TEST_VIEWPORT_SIZE,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({
    width: TEST_VIEWPORT_SIZE,
    height: TEST_VIEWPORT_SIZE,
    colorAttachments: [target],
    depthStencilAttachment: 'depth24plus'
  });
  const parent = document.createElement('div');
  document.body.append(parent);
  let renderError: Error | null = null;
  const layerProps = {
    id: 'gpu-selected-points',
    positions,
    pointIds,
    drawCommands,
    color: [255, 0, 255, 255] as [number, number, number, number],
    radiusPixels: 4,
    pickable: true
  };
  const layer = new FilteredScatterplotLayer({...layerProps, colors, radii});
  const deck = new Deck({
    parent,
    device,
    width: TEST_VIEWPORT_SIZE,
    height: TEST_VIEWPORT_SIZE,
    useDevicePixels: false,
    _framebuffer: framebuffer,
    views: new OrthographicView({id: 'main', flipY: true}),
    initialViewState: {target: [0, 0], zoom: 0},
    layers: [layer],
    onError: error => {
      renderError = error;
    }
  });
  const renderRows = async () => {
    deck.redraw('test');
    device.submit();
    const pixels = await readPixels(device, target);
    throwIfError(renderError);
    return ROW_PIXELS.map(([x, y]) => {
      const offset = 4 * (y * TEST_VIEWPORT_SIZE + x);
      return {
        color: Array.from(pixels.subarray(offset, offset + 3), value => (value > 128 ? 255 : 0)),
        width: countLitPixels(pixels, x, y)
      };
    });
  };
  const pickRows = async () => {
    const rows: (number | null)[] = [];
    for (const [x, y] of ROW_PIXELS) {
      rows.push((await deck.pickObjectAsync({x, y}))?.index ?? null);
    }
    return rows;
  };
  const blank = {color: [0, 0, 0], width: 0};

  try {
    await waitForDeckInitialization(deck, () => renderError);
    await waitForPipeline(await waitForLayerModel(layer, () => renderError));

    // The selected row is always instance 0, so these fail if anything reads the instance index.
    selectRange([15, 25]);
    expect(await renderRows()).toMatchObject([blank, {color: [0, 255, 0]}, blank, blank]);
    expect(await pickRows()).toEqual([null, 1, null, null]);
    selectRange([35, 45]);
    expect(await renderRows()).toMatchObject([blank, blank, blank, {color: [255, 255, 0]}]);
    expect(await pickRows()).toEqual([null, null, null, 3]);

    selectRange([15, 45]);
    const [first, small, medium, large] = await renderRows();
    expect(first).toEqual(blank);
    expect([small.color, medium.color, large.color]).toEqual([
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0]
    ]);
    // Coverage fades towards the edge, so compare sizes instead of exact diameters.
    expect(medium.width).toBeGreaterThan(small.width);
    expect(large.width).toBeGreaterThan(medium.width);
    expect(large.width).toBeLessThanOrEqual(24);

    const infos = await deck.pickObjectsAsync({
      x: 0,
      y: 0,
      width: TEST_VIEWPORT_SIZE,
      height: TEST_VIEWPORT_SIZE
    });
    expect(infos.map(info => info.index).sort()).toEqual([1, 2, 3]);

    // An unprojected pick reads depth from the same fragment shader. The points lie at z = 0.
    const [x, y] = ROW_PIXELS[3];
    const unprojected = await deck.pickObjectAsync({x, y, unproject3D: true});
    expect(unprojected?.index).toBe(3);
    expect(unprojected?.coordinate?.[2]).toBeCloseTo(0);

    // Omitted columns fall back to the constant props without a new model.
    const model = layer.getModels()[0];
    const constantLayer = new FilteredScatterplotLayer(layerProps);
    deck.setProps({layers: [constantLayer]});
    expect(await waitForLayerModel(constantLayer, () => renderError)).toBe(model);
    const constantRows = await renderRows();
    expect(constantRows.map(row => row.color)).toEqual([
      [0, 0, 0],
      [255, 0, 255],
      [255, 0, 255],
      [255, 0, 255]
    ]);
    expect(new Set(constantRows.slice(1).map(row => row.width)).size).toBe(1);

    selectRange([100, 200]);
    expect(await renderRows()).toEqual([blank, blank, blank, blank]);
    expect(await pickRows()).toEqual([null, null, null, null]);
  } finally {
    deck.finalize();
    parent.remove();
    compiledGraph.destroy();
    crossfilter.destroy();
    framebuffer.destroy();
    target.destroy();
    drawCommands.destroy();
    for (const buffer of [positions, colors, radii, values, pointIds]) buffer.destroy();
  }
});

/** Counts the lit pixels on the scanline through a row's center, within its quadrant. */
function countLitPixels(pixels: Uint8Array, centerX: number, y: number): number {
  const radius = TEST_VIEWPORT_SIZE / 4;
  let count = 0;
  for (let x = centerX - radius; x < centerX + radius; x++) {
    const offset = 4 * (y * TEST_VIEWPORT_SIZE + x);
    if (pixels[offset] + pixels[offset + 1] + pixels[offset + 2] > 0) count++;
  }
  return count;
}

async function readPixels(device: Device, texture: Texture): Promise<Uint8Array> {
  const size = {width: TEST_VIEWPORT_SIZE, height: TEST_VIEWPORT_SIZE};
  const layout = texture.computeMemoryLayout(size);
  const buffer = device.createBuffer({
    byteLength: layout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer(size, buffer);
    const bytes = await buffer.readAsync();
    const rowByteLength = TEST_VIEWPORT_SIZE * 4;
    const pixels = new Uint8Array(rowByteLength * TEST_VIEWPORT_SIZE);
    for (let y = 0; y < TEST_VIEWPORT_SIZE; y++) {
      const start = y * layout.bytesPerRow;
      pixels.set(bytes.subarray(start, start + rowByteLength), y * rowByteLength);
    }
    return pixels;
  } finally {
    buffer.destroy();
  }
}

function createTestDeck(
  device: Device,
  parent: HTMLDivElement,
  layer: Layer,
  onError: (error: Error) => void
): TestDeck {
  return new Deck({
    parent,
    device,
    width: TEST_VIEWPORT_SIZE,
    height: TEST_VIEWPORT_SIZE,
    views: new OrthographicView({id: 'main'}),
    initialViewState: {target: [0, 0], zoom: 0},
    layers: [layer],
    onError
  });
}

async function waitForDeckInitialization(
  deck: TestDeck,
  getError: () => Error | null
): Promise<void> {
  const timeout = Date.now() + TEST_TIMEOUT_MILLISECONDS;
  while (Date.now() < timeout && !deck.isInitialized) {
    throwIfError(getError());
    await nextFrame();
  }
  throwIfError(getError());
  if (!deck.isInitialized) {
    throw new Error('Deck did not initialize');
  }
}

async function waitForLayerModel(layer: Layer, getError: () => Error | null): Promise<Model> {
  const timeout = Date.now() + TEST_TIMEOUT_MILLISECONDS;
  while (Date.now() < timeout) {
    const model = (layer.state as {model?: Model} | undefined)?.model;
    if (model) {
      return model;
    }
    throwIfError(getError());
    await nextFrame();
  }
  throwIfError(getError());
  throw new Error(`${layer.id} did not create a draw model`);
}

async function waitForPipeline(model: Model): Promise<void> {
  const timeout = Date.now() + TEST_TIMEOUT_MILLISECONDS;
  while (Date.now() < timeout && model.pipeline.linkStatus === 'pending') {
    await nextFrame();
  }
  if (model.pipeline.linkStatus !== 'success') {
    const vertexMessages = await model.pipeline.vs.getCompilationInfo();
    const fragmentMessages = await model.pipeline.fs?.getCompilationInfo();
    throw new Error(
      `${model.id} pipeline did not link successfully: ${JSON.stringify({vertexMessages, fragmentMessages})}`
    );
  }
}

async function waitForIndirectDraw(
  drawSpy: MockInstance<Model['drawCommand']>,
  getError: () => Error | null
): Promise<void> {
  const timeout = Date.now() + TEST_TIMEOUT_MILLISECONDS;
  while (Date.now() < timeout && drawSpy.mock.calls.length === 0) {
    throwIfError(getError());
    await nextFrame();
  }
  throwIfError(getError());
  if (drawSpy.mock.calls.length === 0) {
    throw new Error('FilteredScatterplotLayer did not submit its indirect draw');
  }
}

function throwIfError(error: Error | null): void {
  if (error) {
    throw error;
  }
}

function nextFrame(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => resolve()));
}
