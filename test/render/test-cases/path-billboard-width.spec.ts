// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {describe, expect, test} from 'vitest';
import {Buffer, luma, Texture} from '@luma.gl/core';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {Deck, GlobeView, MapView} from '@deck.gl/core';
import {PathLayer} from '@deck.gl/layers';
import {PathStyleExtension} from '@deck.gl/extensions';
import {isRenderTestDeviceEnabled} from '../render-test-suite';
import type {TestDeviceType} from '../deck-test-utils';

const SIZE = 256;

/** Measure the width and complete dash runs of a vertical billboard stroke. */
async function measureBillboardPath(
  deviceType: TestDeviceType,
  altitude: number,
  layerProps: Record<string, unknown> = {},
  globe = false
): Promise<{width: number; dashLengths: number[]}> {
  const container = document.createElement('div');
  container.style.cssText = `position:absolute;top:0;left:0;width:${SIZE}px;height:${SIZE}px;`;
  document.body.appendChild(container);
  const device = await luma.createDevice({
    type: deviceType,
    adapters: deviceType === 'webgl' ? [webgl2Adapter] : [webgpuAdapter],
    createCanvasContext: {container, width: SIZE, height: SIZE, useDevicePixels: false}
  });
  const texture = device.createTexture({
    format: 'rgba8unorm',
    width: SIZE,
    height: SIZE,
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({
    width: SIZE,
    height: SIZE,
    colorAttachments: [texture],
    depthStencilAttachment: 'depth24plus'
  });
  let frameDone!: () => void;
  let frameFailed!: (error: Error) => void;
  const rendered = new Promise<void>((resolve, reject) => {
    frameDone = resolve;
    frameFailed = reject;
  });
  const deck = new Deck({
    device,
    container,
    width: SIZE,
    height: SIZE,
    useDevicePixels: false,
    views: globe ? new GlobeView({resolution: 36}) : new MapView(),
    viewState: {longitude: -30, latitude: 40, zoom: globe ? 10 : 19.5, altitude},
    _framebuffer: framebuffer,
    layers: [
      new PathLayer({
        id: 'billboard-width',
        data: [
          [
            [-30, globe ? 39.8 : 39.9998],
            [-30, globe ? 40.2 : 40.0002]
          ]
        ],
        getPath: path => path,
        getColor: [255, 0, 0],
        getWidth: 40,
        widthUnits: 'pixels',
        billboard: true,
        ...layerProps
      })
    ],
    onAfterRender: frameDone,
    onError: frameFailed
  });
  let readback: Buffer | undefined;
  try {
    await rendered;
    readback = device.createBuffer({
      byteLength: texture.computeMemoryLayout().byteLength,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    texture.readBuffer({}, readback);
    const pixels = await readback.readAsync();
    const isStroke = (x: number, y: number) => pixels[(y * SIZE + x) * 4 + 3] >= 128;
    let width = 0;
    for (let x = 0; x < SIZE; x++) {
      width += Number(isStroke(x, SIZE / 2));
    }
    const dashLengths: number[] = [];
    let start = -1;
    for (let y = 0; y < SIZE; y++) {
      if (isStroke(SIZE / 2, y)) {
        if (start < 0) start = y;
      } else if (start >= 0) {
        if (start > 0) dashLengths.push(y - start);
        start = -1;
      }
    }
    return {width, dashLengths};
  } finally {
    readback?.destroy();
    deck.finalize();
    framebuffer.destroy();
    texture.destroy();
    device.destroy();
    container.remove();
  }
}

describe.each(['webgl', 'webgpu'] as const)('PathLayer billboard sizing on %s', deviceType => {
  describe.runIf(isRenderTestDeviceEnabled(deviceType))('pixel measurements', () => {
    // Golden: a 40-pixel billboard stroke on the globe.
    test('preserves GlobeView billboard width', async () => {
      const {width} = await measureBillboardPath(deviceType, 1.5, {}, true);
      expect(Math.abs(width - 40)).toBeLessThanOrEqual(2);
    });
    // Golden: a 40-pixel red vertical stroke at every camera altitude.
    test.each([1, 1.5, 3])('preserves width at altitude %s', async altitude => {
      const {width} = await measureBillboardPath(deviceType, altitude);
      expect(Math.abs(width - 40)).toBeLessThanOrEqual(1);
    });

    // Golden: clamping and widthScale each produce the same 40-pixel stroke.
    test.each([
      {widthUnits: 'meters', getWidth: 0, widthMinPixels: 40},
      {widthUnits: 'common', getWidth: 1000, widthMaxPixels: 40},
      {getWidth: 20, widthScale: 2}
    ])('preserves scaled and clamped widths: %j', async props => {
      const {width} = await measureBillboardPath(deviceType, 3, props);
      expect(Math.abs(width - 40)).toBeLessThanOrEqual(1);
    });

    // Golden: width-relative dashes span 40 pixels; explicit pixel dashes span 20.
    test.each([
      {dashUnits: 'widths', getDashArray: [2, 2], expected: 40},
      {dashUnits: 'pixels', getDashArray: [20, 20], expected: 20}
    ])('preserves dash units: $dashUnits', async ({expected, ...props}) => {
      const {dashLengths} = await measureBillboardPath(deviceType, 3, {
        ...props,
        extensions: [new PathStyleExtension({dash: true})]
      });
      expect(dashLengths.length).toBeGreaterThan(1);
      for (const length of dashLengths) {
        expect(Math.abs(length - expected)).toBeLessThanOrEqual(1);
      }
    });
  });
});
