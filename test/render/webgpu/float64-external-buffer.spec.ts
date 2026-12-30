// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// An external Buffer on a double-precision attribute supplies float32 high parts, and its low part
// is zero. luma.gl binds the zero on WebGPU, which has no constant vertex attributes.

import {test, expect, beforeAll, afterEach, afterAll, describe} from 'vitest';
import {Deck, OrthographicView} from '@deck.gl/core';
import type {Layer} from '@deck.gl/core';
import {ArcLayer, ScatterplotLayer} from '@deck.gl/layers';
import {Buffer} from '@luma.gl/core';
import type {Device} from '@luma.gl/core';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {Geometry, Model} from '@luma.gl/engine';
import {isRenderTestDeviceEnabled} from '../render-test-suite';

const SIZE = 200;
const RADIUS = 10;
const RED = [255, 0, 0, 255] as const;
/** Screen offset from the view center, in pixels. Cartesian positions always add the low part. */
const POINTS = [
  [-60, -40, 0],
  [60, -40, 0],
  [-60, 40, 0],
  [60, 40, 0]
];

const packed = (row: number[]) => row;
/** Data after each position that moves the point if it is read as the low part. */
const interleaved = (row: number[]) => [...row, 25, 25, 25];

/** Custom layers commonly create a luma.gl Model instead of deck.gl's vector model. */
class PlainModelScatterplotLayer extends ScatterplotLayer {
  static layerName = 'PlainModelScatterplotLayer';

  protected _getModel() {
    return new Model(this.context.device, {
      ...this.getShaders(),
      id: this.props.id,
      bufferLayout: this.getAttributeManager()!.getBufferLayouts(),
      geometry: new Geometry({
        topology: 'triangle-strip',
        attributes: {
          positions: {size: 3, value: new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0])}
        }
      }),
      isInstanced: true
    });
  }
}

describe.runIf(isRenderTestDeviceEnabled('webgpu'))('float64 external Buffer on WebGPU', () => {
  let deck: Deck<any>;
  let device: Device;
  let container: HTMLDivElement;
  let errors: string[] = [];
  const buffers: Buffer[] = [];

  beforeAll(async () => {
    container = document.createElement('div');
    container.style.cssText = `position:absolute;left:0;top:0;width:${SIZE}px;height:${SIZE}px`;
    document.body.appendChild(container);
    const onError = (error: Error) => {
      errors.push(error.message);
      return true;
    };
    await new Promise<void>((resolve, reject) => {
      deck = new Deck({
        parent: container,
        width: SIZE,
        height: SIZE,
        useDevicePixels: false,
        views: new OrthographicView(),
        viewState: {target: [0, 0, 0], zoom: 0},
        layers: [],
        deviceProps: {type: 'webgpu', adapters: [webgpuAdapter], onError},
        onError: error => {
          onError(error);
          reject(error);
        },
        onDeviceInitialized: initializedDevice => {
          device = initializedDevice;
        },
        onLoad: resolve
      });
    });
    expect(device.type).toBe('webgpu');
  });

  afterEach(async () => {
    await render([]);
    for (const buffer of buffers) buffer.destroy();
    buffers.length = 0;
  });

  afterAll(() => {
    deck?.finalize();
    container?.remove();
  });

  function createBuffer(getRow: (row: number[]) => number[], points = POINTS): Buffer {
    const buffer = device.createBuffer({
      usage: Buffer.VERTEX | Buffer.COPY_DST,
      data: new Float32Array(points.flatMap(getRow))
    });
    buffers.push(buffer);
    return buffer;
  }

  /** Draws one frame and returns its pixels after every WebGPU validation error is reported. */
  async function render(layers: Layer[]): Promise<ImageData> {
    const gpuDevice = device.handle as GPUDevice;
    await gpuDevice.queue.onSubmittedWorkDone();
    errors = [];
    gpuDevice.pushErrorScope('validation');
    deck.setProps({layers});
    // @ts-expect-error accessing protected layerManager
    deck.layerManager.updateLayers();
    deck.redraw('test');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const context = canvas.getContext('2d', {willReadFrequently: true})!;
    // Read the canvas in the same task as the draw, before the browser presents it.
    context.drawImage(deck.getCanvas()!, 0, 0, SIZE, SIZE);
    const pixels = context.getImageData(0, 0, SIZE, SIZE);
    await gpuDevice.queue.onSubmittedWorkDone();
    const scopeError = await gpuDevice.popErrorScope();
    if (scopeError) errors.push(scopeError.message);
    return pixels;
  }

  function isRed(pixels: ImageData, x: number, y: number): boolean {
    const i = (Math.round(y) * SIZE + Math.round(x)) * 4;
    return pixels.data[i] > 200 && pixels.data[i + 1] < 50 && pixels.data[i + 3] > 200;
  }

  /** Checks that the frame contains one circle per point and nothing else. */
  function expectPoints(pixels: ImageData, points = POINTS) {
    expect(errors).toEqual([]);
    const viewport = deck.getViewports()[0];
    for (const point of points) {
      const [x, y] = viewport.project(point);
      expect(isRed(pixels, x, y), `circle at ${point}`).toBe(true);
    }
    let count = 0;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) if (isRed(pixels, x, y)) count++;
    }
    const expected = points.length * Math.PI * RADIUS ** 2;
    expect(count / expected, 'filled area').toBeGreaterThan(0.85);
    expect(count / expected, 'filled area').toBeLessThan(1.15);
  }

  describe.each([
    ['deck.gl model', ScatterplotLayer],
    ['luma.gl Model', PlainModelScatterplotLayer]
  ])('%s', (_, LayerType) => {
    const makeLayer = (getPosition: unknown, props = {}) =>
      new LayerType({
        id: 'points',
        coordinateSystem: 'cartesian',
        data: {length: 4, attributes: {getPosition}} as any,
        radiusUnits: 'pixels',
        getRadius: RADIUS,
        getFillColor: RED,
        ...props
      });

    test('packed float32x3 rows', async () => {
      expectPoints(await render([makeLayer({buffer: createBuffer(packed), stride: 12})]));
    });

    test('interleaved rows do not supply the low part', async () => {
      expectPoints(await render([makeLayer({buffer: createBuffer(interleaved), stride: 24})]));
    });

    test('a Float32Array value does not change how the Buffer is read', async () => {
      const buffer = createBuffer(interleaved);
      const value = new Float32Array(POINTS.flatMap(interleaved));
      expectPoints(await render([makeLayer({buffer, value, stride: 24})]));
    });

    test('external Buffer to array and back', async () => {
      const shifted = POINTS.map(([x, y, z]) => [x + 20, y, z]);
      const buffer = createBuffer(interleaved);
      /** Stride of the buffer that supplies the low part: zero for the constant */
      const getLowStride = () => {
        // @ts-expect-error accessing protected layerManager
        const model = deck.layerManager.getLayers()[0].state.model as Model;
        const layouts = model.bufferLayout.filter(layout =>
          layout.attributes?.some(({attribute}) => attribute === 'instancePositions64Low')
        );
        expect(layouts).toHaveLength(1);
        return layouts[0].byteStride;
      };
      const external = () => makeLayer({buffer, stride: 24});

      expectPoints(await render([external()]));
      expect(getLowStride()).toBe(0);
      expectPoints(await render([makeLayer(new Float64Array(shifted.flat()))]), shifted);
      expect(getLowStride(), 'array supplies its own low part').toBe(24);
      expectPoints(await render([external()]));
      expect(getLowStride()).toBe(0);
      expectPoints(await render([makeLayer(new Float32Array(shifted.flat()))]), shifted);
      expectPoints(await render([external()]));
      const accessorLayer = makeLayer(undefined, {data: shifted, getPosition: d => d});
      expectPoints(await render([accessorLayer]), shifted);
      expectPoints(await render([external()]));
      const constantLayer = makeLayer(undefined, {data: [0], getPosition: [10, 10, 0]});
      expectPoints(await render([constantLayer]), [[10, 10, 0]]);
    });

    test('a new model binds an unchanged external Buffer', async () => {
      const buffer = createBuffer(packed);
      const getPosition = {buffer, stride: 12};
      expectPoints(await render([makeLayer(getPosition)]));
      // Update another attribute while the position Buffer stays the same
      expectPoints(
        await render([
          makeLayer(getPosition, {getRadius: () => RADIUS, updateTriggers: {getRadius: 1}})
        ])
      );
    });
  });

  test('two external endpoints share one zero binding', async () => {
    const targets = POINTS.map(([x, y, z]) => [x + 30, y, z]);
    const source = {buffer: createBuffer(interleaved), stride: 24};
    const target = {buffer: createBuffer(interleaved, targets), stride: 24};
    const sourceArray = new Float64Array(POINTS.flat());
    const targetArray = new Float64Array(targets.flat());
    for (const [getSourcePosition, getTargetPosition] of [
      [source, target],
      [source, targetArray],
      [sourceArray, targetArray],
      [sourceArray, target],
      [source, target]
    ]) {
      const layer = new ArcLayer({
        id: 'arcs',
        coordinateSystem: 'cartesian',
        data: {length: 4, attributes: {getSourcePosition, getTargetPosition}} as any,
        getSourceColor: RED,
        getTargetColor: RED,
        getHeight: 0,
        getWidth: 8
      });
      const pixels = await render([layer]);
      expect(errors).toEqual([]);
      for (const [x, y, z] of POINTS) {
        const [px, py] = deck.getViewports()[0].project([x + 15, y, z]);
        expect(isRed(pixels, px, py), `arc at ${x}, ${y}`).toBe(true);
        const [lowX, lowY] = deck.getViewports()[0].project([x + 40, y + 25, z]);
        expect(isRed(pixels, lowX, lowY), 'no displaced arc').toBe(false);
      }
      if (getSourcePosition === source && getTargetPosition === target) {
        const zeroLayouts = (layer.state.model as Model).bufferLayout.filter(layout =>
          layout.attributes?.some(({attribute}) => attribute.endsWith('64Low'))
        );
        expect(zeroLayouts).toHaveLength(1);
        expect(zeroLayouts[0].byteStride).toBe(0);
      }
    }
  });
});
