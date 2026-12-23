// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* eslint-disable max-statements */
import AttributeTransitionManager from '@deck.gl/core/lib/attribute/attribute-transition-manager';
import Attribute from '@deck.gl/core/lib/attribute/attribute';
import {Deck, OrthographicView, log} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {test, expect, vi} from 'vitest';
import {luma, Buffer, Texture} from '@luma.gl/core';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {Timeline} from '@luma.gl/engine';
import {device, testLayer} from '@deck.gl/test-utils/vitest';
const webglTest = device.type === 'webgl' ? test : test.skip;

const TEST_ATTRIBUTES = (function () {
  const indices = new Attribute(device, {
    id: 'indices',
    isIndexed: true,
    size: 1,
    update: () => {}
  });
  indices.setData({value: new Float32Array([0, 1, 2, 1, 3, 2])});

  const instancePositions = new Attribute(device, {
    id: 'instancePositions',
    size: 3,
    accessor: ['getPosition', 'getElevation'],
    update: () => {},
    transition: true
  });
  instancePositions.setData({value: new Float32Array(12)});

  const instanceSizes = new Attribute(device, {
    id: 'instanceSizes',
    size: 1,
    accessor: 'getSize',
    defaultValue: 1,
    transition: true
  });
  instanceSizes.setData({value: new Float32Array(4)});

  return {indices, instancePositions, instanceSizes};
})();

test('AttributeTransitionManager#constructor', () => {
  let manager = new AttributeTransitionManager(device, {id: 'attribute-transition'});
  expect(manager, 'AttributeTransitionManager is constructed').toBeTruthy();

  manager.finalize();
  console.log('AttributeTransitionManager is finalized');

  expect(
    () => new AttributeTransitionManager(null, {id: 'attribute-transition'}),
    'AttributeTransitionManager is constructed without device'
  ).toThrow();
});

webglTest('AttributeTransitionManager#update', async () => {
  const timeline = new Timeline();
  const manager = new AttributeTransitionManager(device, {id: 'attribute-transition', timeline});
  const attributes = Object.assign({}, TEST_ATTRIBUTES);

  attributes.indices.setNeedsRedraw('initial');
  attributes.instanceSizes.setNeedsRedraw('initial');
  attributes.instancePositions.setNeedsRedraw('initial');

  manager.update({attributes, transitions: {}, numInstances: 4});
  expect(manager.hasAttribute('indices'), 'no transition for indices').toBeFalsy();
  expect(manager.hasAttribute('instanceSizes'), 'no transition for instanceSizes').toBeFalsy();
  expect(
    manager.hasAttribute('instancePositions'),
    'no transition for instancePositions'
  ).toBeFalsy();

  manager.update({attributes, transitions: {getSize: 1000, getElevation: 1000}, numInstances: 0});
  expect(manager.hasAttribute('indices'), 'no transition for indices').toBeFalsy();
  expect(manager.hasAttribute('instanceSizes'), 'added transition for instanceSizes').toBeTruthy();
  expect(
    manager.hasAttribute('instancePositions'),
    'added transition for instancePositions'
  ).toBeTruthy();

  // byteLength = max(numInstances, 1) * 4. Later reallocation may skip the padding.
  const sizeTransition = manager.transitions.instanceSizes;
  expect(sizeTransition.buffers[0].byteLength, 'buffer has correct size').toBe(4);

  const positionTransform = manager.transitions.instancePositions.transform;
  expect(positionTransform, 'transform is constructed for instancePositions').toBeTruthy();
  delete attributes.instancePositions;

  manager.update({attributes, transitions: {getSize: 1000, getElevation: 1000}, numInstances: 4});
  expect(manager.hasAttribute('instanceSizes'), 'added transition for instanceSizes').toBeTruthy();
  expect(
    manager.hasAttribute('instancePositions'),
    'removed transition for instancePositions'
  ).toBeFalsy();
  expect(positionTransform._handle, 'instancePositions transform is deleted').toBeFalsy();
  expect(sizeTransition.buffers[0].byteLength, 'buffer has correct size').toBe(4 * 4);

  attributes.instanceSizes.setData({value: new Float32Array(10).fill(1)});
  manager.update({attributes, transitions: {getSize: 1000}, numInstances: 10});
  manager.run();
  let transitioningBuffer = manager.getAttributes().instanceSizes.getBuffer();
  let actual = await readArray(transitioningBuffer);
  expect(actual, 'buffer is extended with new data').toEqual([0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
  expect(transitioningBuffer.byteLength, 'buffer has correct size').toBe(10 * 4);

  attributes.instanceSizes.setData({constant: true, value: [2]});
  manager.update({attributes, transitions: {getSize: 1000}, numInstances: 12});
  manager.run();
  transitioningBuffer = manager.getAttributes().instanceSizes.getBuffer();
  actual = await readArray(transitioningBuffer);
  expect(actual, 'buffer is extended with new data').toEqual([0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2]);
  expect(transitioningBuffer.byteLength, 'buffer has correct size').toBe(12 * 4);

  manager.finalize();
  expect(transitioningBuffer._handle, 'transform buffer is deleted').toBeFalsy();
  expect(manager.transitions.instanceSizes, 'transition is deleted').toBeFalsy();
});

webglTest('AttributeTransitionManager#remove transition', () => {
  const timeline = new Timeline();
  const manager = new AttributeTransitionManager(device, {id: 'attribute-transition', timeline});
  const instanceColors = new Attribute(device, {
    id: 'instanceColors',
    size: 4,
    type: 'unorm8',
    accessor: 'getColor',
    transition: true
  });
  instanceColors.setData({value: new Uint8Array(16).fill(255)});
  instanceColors.setNeedsRedraw('initial');
  const attributes = {instanceColors};

  manager.update({attributes, transitions: {getColor: 1000}, numInstances: 4});
  const transitionAttribute = manager.getAttributes().instanceColors;
  expect(transitionAttribute.getAccessor().type, 'transition buffer is float32').toBe('float32');

  instanceColors.needsRedraw({clearChangedFlags: true});
  instanceColors.getBufferLayout();
  manager.update({attributes, transitions: {}, numInstances: 4});
  expect(manager.hasAttribute('instanceColors'), 'removed transition').toBeFalsy();
  expect(
    instanceColors.needsRedraw(),
    'instanceColors is bound again in place of the deleted transition buffer'
  ).toBeTruthy();
  expect(
    instanceColors.layoutChanged(),
    'instanceColors requests its unorm8 buffer layout'
  ).toBeTruthy();

  manager.finalize();
  instanceColors.delete();
});

webglTest('AttributeTransitionManager#remove transition rebinds the layer model', () => {
  const timeline = new Timeline();
  const getFillColorFormat = (layer: ScatterplotLayer) =>
    layer.state
      .model!.bufferLayout.flatMap(layout => layout.attributes ?? [])
      .find(attribute => attribute.attribute === 'instanceFillColors')?.format;
  const hasDestroyedBuffer = (layer: ScatterplotLayer) =>
    layer.state.model!.vertexArray.attributes.some(buffer => (buffer as Buffer)?.destroyed);

  testLayer({
    Layer: ScatterplotLayer,
    timeline,
    testCases: [
      {
        props: {
          data: [{position: [0, 0]}, {position: [1, 1]}],
          getPosition: d => d.position,
          getFillColor: [255, 0, 0],
          transitions: {getFillColor: 1000}
        },
        onAfterUpdate: ({layer}) => {
          expect(getFillColorFormat(layer), 'transition buffer is bound').toBe('float32x4');
        }
      },
      {
        updateProps: {transitions: null, opacity: 0.7},
        onAfterUpdate: ({layer}) => {
          expect(getFillColorFormat(layer), 'instanceFillColors is bound again').toBe('unorm8x4');
          expect(hasDestroyedBuffer(layer), 'no destroyed buffer is bound').toBe(false);
        }
      }
    ]
  });
});

webglTest('AttributeTransitionManager#transition', async () => {
  const timeline = new Timeline();
  const manager = new AttributeTransitionManager(device, {id: 'attribute-transition', timeline});
  const attributes = Object.assign({}, TEST_ATTRIBUTES);

  let startCounter = 0;
  let interruptCounter = 0;
  let endCounter = 0;
  const transitions = {
    getSize: {
      duration: 1000,
      onStart: () => {
        startCounter++;
      },
      onInterrupt: () => {
        interruptCounter++;
      },
      onEnd: () => {
        endCounter++;
      }
    }
  };

  attributes.instanceSizes.setData({value: new Float32Array(4).fill(1)});
  attributes.instanceSizes.setNeedsRedraw('initial');

  timeline.setTime(0);
  manager.update({attributes, transitions, numInstances: 4});
  manager.run();
  expect(startCounter, 'transition starts').toBe(1);

  timeline.setTime(500);
  attributes.instanceSizes.needsRedraw({clearChangedFlags: true});
  manager.update({attributes, transitions, numInstances: 4});
  manager.run();
  expect(startCounter, 'no new transition is triggered').toBe(1);

  timeline.setTime(1000);
  attributes.instanceSizes.setData({value: new Float32Array(4).fill(3)});
  attributes.instanceSizes.setNeedsRedraw('update');
  manager.update({attributes, transitions, numInstances: 4});
  manager.run();
  expect(interruptCounter, 'transition is interrupted').toBe(1);
  expect(startCounter, 'new transition is triggered').toBe(2);

  timeline.setTime(1500);
  manager.run();
  let actual = await readArray(manager.getAttributes().instanceSizes.getBuffer());
  expect(actual.slice(0, 4), 'attribute in transition').toEqual([2, 2, 2, 2]);

  attributes.instanceSizes.setData({value: new Float32Array(4).fill(4)});
  attributes.instanceSizes.setNeedsRedraw('update');

  manager.update({attributes, transitions, numInstances: 4});
  manager.run();
  expect(interruptCounter, 'transition is interrupted').toBe(2);
  expect(startCounter, 'new transition is triggered').toBe(3);

  timeline.setTime(2000);
  manager.run();
  actual = await readArray(manager.getAttributes().instanceSizes.getBuffer());
  expect(actual.slice(0, 4), 'attribute in transition').toEqual([3, 3, 3, 3]);

  timeline.setTime(2500);
  manager.run();
  expect(endCounter, 'transition ends').toBe(1);

  manager.finalize();
});

test('AttributeTransitionManager#WebGPU layers jump to the end values', async context => {
  if (!(await getWebGPUTestDevice())) return context.skip();

  const size = 64;
  const webgpuDevice = await luma.createDevice({
    type: 'webgpu',
    adapters: [webgpuAdapter],
    createCanvasContext: {
      container: document.createElement('div'),
      width: size,
      height: size,
      useDevicePixels: false
    }
  });
  const texture = webgpuDevice.createTexture({
    width: size,
    height: size,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = webgpuDevice.createFramebuffer({
    width: size,
    height: size,
    colorAttachments: [texture],
    depthStencilAttachment: 'depth24plus'
  });
  const layout = texture.computeMemoryLayout();
  const readback = webgpuDevice.createBuffer({
    byteLength: layout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  /** Reads the RGBA color in the middle of the framebuffer. */
  const readCenterPixel = async () => {
    texture.readBuffer({}, readback);
    const pixels = await readback.readAsync();
    const offset = (size / 2) * layout.bytesPerRow + (size / 2) * 4;
    return Array.from(pixels.slice(offset, offset + 4));
  };
  /** Creates a layer with one circle that covers the center and transitions its color. */
  const createLayer = (color: [number, number, number]) =>
    new ScatterplotLayer({
      id: 'dots',
      data: [[0, 0]],
      getPosition: d => d,
      getRadius: 20,
      getFillColor: () => color,
      updateTriggers: {getFillColor: color},
      transitions: {getFillColor: 1000, getRadius: {type: 'spring'}}
    });

  const errors: Error[] = [];
  const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
  const deck = new Deck({
    device: webgpuDevice,
    width: size,
    height: size,
    useDevicePixels: false,
    views: new OrthographicView(),
    initialViewState: {target: [0, 0, 0], zoom: 0},
    _framebuffer: framebuffer,
    onError: error => errors.push(error)
  });
  /** Updates the layer and resolves after the next frame. */
  const render = (color: [number, number, number]) =>
    new Promise<void>(resolve =>
      deck.setProps({layers: [createLayer(color)], onAfterRender: () => resolve()})
    );

  try {
    await render([255, 0, 0]);
    expect(await readCenterPixel(), 'the layer draws').toEqual([255, 0, 0, 255]);
    await render([0, 0, 255]);
    expect(await readCenterPixel(), 'the update is not animated').toEqual([0, 0, 255, 255]);
    expect(errors).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('not supported on WebGPU'));
  } finally {
    deck.finalize();
    warn.mockRestore();
    readback.destroy();
    framebuffer.destroy();
    texture.destroy();
    webgpuDevice.destroy();
  }
});

async function readArray(buffer: Buffer): Promise<number[]> {
  const result = await buffer.readAsync();
  return Array.from(new Float32Array(result.buffer, result.byteOffset, result.byteLength / 4));
}
