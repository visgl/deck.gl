// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {Deck, MapView} from '@deck.gl/core';
import {ArcLayer, ScatterplotLayer} from '@deck.gl/layers';
import {device as webglDevice} from '@deck.gl/test-utils/vitest';
import {Buffer, Texture} from '@luma.gl/core';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

const SIZE = 128;
const SOURCE = [-122.444321, 37.773456, 0] as const;

const cases = [
  {
    name: 'flat control',
    greatCircle: false,
    zoom: 20,
    deltaLon: 0.00004,
    deltaLat: 0,
    latitude: 37.773456,
    z: 0,
    pitch: 0
  },
  {
    name: 'short arc',
    greatCircle: true,
    zoom: 20,
    deltaLon: 0.00004,
    deltaLat: 0,
    latitude: 37.773456,
    z: 0,
    pitch: 0
  },
  {
    name: 'larger arc',
    greatCircle: true,
    zoom: 16,
    deltaLon: 0.00064,
    deltaLat: 0,
    latitude: 37.773456,
    z: 0,
    pitch: 0
  },
  {
    name: 'high latitude diagonal',
    greatCircle: true,
    zoom: 16,
    deltaLon: 0.00064,
    deltaLat: 0.00012,
    latitude: 74.773456,
    z: 0,
    pitch: 0
  },
  {
    name: 'pitched unequal heights',
    greatCircle: true,
    zoom: 20,
    deltaLon: 0.00004,
    deltaLat: 0.00001,
    latitude: -15.773456,
    z: 1,
    pitch: 30
  },
  {
    name: 'pitched unequal heights flat control',
    greatCircle: false,
    zoom: 20,
    deltaLon: 0.00004,
    deltaLat: 0.00001,
    latitude: -15.773456,
    z: 1,
    pitch: 30
  }
] as const;

for (const backend of ['webgl', 'webgpu'] as const) {
  for (const {name, greatCircle, zoom, deltaLon, deltaLat, latitude, z, pitch} of cases) {
    test(`ArcLayer aligns with points: ${backend} ${name}`, async ({skip}) => {
      const device = backend === 'webgpu' ? await getWebGPUTestDevice('core') : webglDevice;
      if (!device) return skip();
      const route = {
        sourcePosition: [SOURCE[0], latitude, 0],
        targetPosition: [SOURCE[0] + deltaLon, latitude + deltaLat, z]
      };
      const center = SOURCE[0] + deltaLon / 2;
      const color = device.createTexture({
        width: SIZE,
        height: SIZE,
        format: 'rgba8unorm',
        usage: Texture.RENDER | Texture.COPY_SRC
      });
      const framebuffer = device.createFramebuffer({
        width: SIZE,
        height: SIZE,
        colorAttachments: [color],
        depthStencilAttachment: 'depth24plus'
      });
      const area = {x: 0, y: 0, width: SIZE, height: SIZE};
      const readback = device.createBuffer({
        byteLength: color.computeMemoryLayout(area).byteLength,
        usage: Buffer.COPY_DST | Buffer.MAP_READ
      });
      const parent = document.body.appendChild(document.createElement('div'));
      const errors: string[] = [];
      const deck = new Deck({
        device,
        parent,
        width: SIZE,
        height: SIZE,
        useDevicePixels: false,
        views: new MapView(),
        initialViewState: {longitude: center, latitude: latitude + deltaLat / 2, zoom, pitch},
        _framebuffer: framebuffer,
        _animate: true,
        onError: error => errors.push(error.message)
      });
      async function draw(layers: (ArcLayer | ScatterplotLayer)[]) {
        await new Promise<void>(resolve => {
          let frames = 0;
          deck.setProps({
            layers,
            onAfterRender: () => {
              if (++frames === 3) resolve();
            }
          });
        });
        color.readBuffer(area, readback);
        return new Uint8Array(await readback.readAsync());
      }
      try {
        const marker = new ScatterplotLayer({
          id: 'endpoints',
          data: [route.sourcePosition, route.targetPosition],
          getPosition: p => p,
          getFillColor: [240, 10, 10, 255],
          radiusUnits: 'pixels',
          getRadius: 2,
          antialiasing: false
        });
        const arc = new ArcLayer({
          id: 'route',
          data: [route],
          greatCircle,
          getSourceColor: [240, 10, 10, 255],
          getTargetColor: [240, 10, 10, 255],
          getHeight: 0,
          getWidth: 4,
          numSegments: 8
        });
        const markerPixels = await draw([marker]);
        const arcPixels = await draw([arc]);
        const list = (pixels: Uint8Array) => {
          const locations: number[][] = [];
          for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i] > 180 && pixels[i + 1] < 40 && pixels[i + 2] < 40) {
              const p = i / 4;
              locations.push([p % SIZE, Math.floor(p / SIZE)]);
            }
          }
          return locations;
        };
        const markers = list(markerPixels);
        const line = list(arcPixels);
        const midpoint = SIZE / 2;
        expect(errors).toEqual([]);
        expect(markers.length).toBeGreaterThan(8);
        const endpoints = [
          markers.filter(([x]) => x < midpoint),
          markers.filter(([x]) => x > midpoint)
        ];
        for (const endpoint of endpoints) {
          expect(endpoint.length).toBeGreaterThan(4);
          const distance = Math.min(
            ...endpoint.flatMap(([mx, my]) => line.map(([x, y]) => Math.hypot(mx - x, my - y)))
          );
          expect(distance).toBeLessThanOrEqual(1);
        }
        const [[ax, ay], [bx, by]] = endpoints.map(pixels => [
          pixels.reduce((sum, [x]) => sum + x, 0) / pixels.length,
          pixels.reduce((sum, [, y]) => sum + y, 0) / pixels.length
        ]);
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        expect(line.some(([x, y]) => Math.hypot(x - mx, y - my) <= 2)).toBe(true);
        const length = Math.hypot(bx - ax, by - ay);
        const farthest = Math.max(
          ...line.map(([x, y]) => Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / length)
        );
        // Allow for the rasterized 4px strip and perspective at nonzero pitch.
        expect(farthest).toBeLessThanOrEqual(pitch ? 4 : 3.5);
      } finally {
        deck.finalize();
        framebuffer.destroy();
        readback.destroy();
        color.destroy();
        parent.remove();
      }
    });
  }
}
