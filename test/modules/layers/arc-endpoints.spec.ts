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

// Equatorial fixtures: longitude is linear in spherical arc length. Keeping
// the reference independent of the shader isolates its altitude and seam handling.
const raisedCases = [
  // Below ArcLayer's short-arc cutoff of 1e-4 radians (0.00573 degrees)
  {name: '0.001 degree span', lon: 12, span: 0.001, zoom: 16},
  {name: 'dateline 0.001 degree span', lon: 179.9995, span: 0.001, repeat: true, zoom: 16},
  {name: '0.0099 degree span', lon: 12, span: 0.0099},
  {name: '0.0101 degree span', lon: 12, span: 0.0101},
  {name: 'dateline 0.0099 degree span', lon: 179.9951, span: 0.0099, repeat: true},
  {name: 'dateline 0.0101 degree span', lon: 179.9951, span: 0.0101, repeat: true},
  {name: 'negative relative height uphill', lon: 12, span: 0.00004, negative: true},
  {name: 'negative relative height downhill', lon: 12, span: 0.00004, negative: true, reverse: true}
];

for (const backend of ['webgl', 'webgpu'] as const) {
  for (const {
    name,
    lon,
    span,
    repeat = false,
    negative = false,
    reverse = false,
    zoom
  } of raisedCases) {
    test(`ArcLayer equatorial elevation: ${backend} ${name}`, async ({skip}) => {
      const device = backend === 'webgpu' ? await getWebGPUTestDevice('core') : webglDevice;
      if (!device) return skip();
      const wrap = (x: number) => (x > 180 ? x - 360 : x);
      const [z0, z1] = negative ? (reverse ? [2, 0] : [0, 2]) : [20, 40];
      const route = {
        sourcePosition: [lon, 0, z0],
        targetPosition: [wrap(lon + span), 0, z1]
      };
      // Keep the raised arc on screen at higher zooms
      const height = negative ? -1 : 140 / 2 ** ((zoom ?? 12) - 12);
      const altitude = (t: number) => {
        if (!negative) return z0 + (z1 - z0) * t + 4 * t * (1 - t) * height;
        // Legacy signed relative-height curve: both endpoints must use the
        // same curve as the adjacent samples, including the lowered end.
        const d = (6370972 * (span * Math.PI)) / 180;
        const r = reverse ? 1 - t : t;
        return -Math.sqrt(r * (4 + d * d * (1 - r)));
      };
      const ratios = negative ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.25, 0.46, 0.54, 0.75, 1];
      if (repeat) ratios.push((180 - lon) / span);
      const positions = ratios.map(t => [wrap(lon + t * span), 0, altitude(t)]);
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
        views: new MapView({repeat}),
        initialViewState: {
          longitude: lon + span / 2,
          latitude: 0,
          zoom: zoom ?? (negative ? 20 : 12),
          pitch: 55
        },
        _framebuffer: framebuffer,
        _animate: true,
        onError: error => errors.push(error.message)
      });
      async function draw(layer: ArcLayer | ScatterplotLayer) {
        await new Promise<void>(resolve => {
          let frames = 0;
          deck.setProps({
            layers: [layer],
            onAfterRender: () => {
              if (++frames === 3) resolve();
            }
          });
        });
        color.readBuffer(area, readback);
        return new Uint8Array(await readback.readAsync());
      }
      try {
        const arc = new ArcLayer({
          id: 'arc',
          data: [route],
          greatCircle: true,
          heightMode: negative ? 'relative' : 'absolute',
          getHeight: height,
          getSourceColor: [240, 10, 10, 255],
          getTargetColor: [240, 10, 10, 255],
          getWidth: 3,
          numSegments: 51
        });
        const bad = reverse ? route.sourcePosition : route.targetPosition;
        const markers = (negative ? [...positions, bad] : positions).map((value, index) => ({
          position: value,
          red: 40 + index * 30
        }));
        const markerPixels = await draw(
          new ScatterplotLayer({
            id: 'reference',
            data: markers,
            getPosition: d => d.position,
            getFillColor: d => [d.red, 10, 10, 255],
            radiusUnits: 'pixels',
            getRadius: 2,
            antialiasing: false
          })
        );
        const pixels = await draw(arc);
        const coords = (i: number) => [(i / 4) % SIZE, Math.floor(i / 4 / SIZE)];
        const line: number[][] = [];
        const reference = markers.map((): number[][] => []);
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] > 180 && pixels[i + 1] < 40 && pixels[i + 2] < 40) line.push(coords(i));
          if (markerPixels[i + 1] === 10 && markerPixels[i + 2] === 10) {
            const index = (markerPixels[i] - 40) / 30;
            reference[index]?.push(coords(i));
          }
        }
        expect(errors).toEqual([]);
        expect(line.length).toBeGreaterThan(10);
        for (const [index, marker] of reference.entries()) {
          expect(marker.length, `marker ${index}`).toBeGreaterThan(0);
          const distance = Math.min(
            ...marker.flatMap(([x, y]) => line.map(([px, py]) => Math.hypot(px - x, py - y)))
          );
          if (negative && index === positions.length) expect(distance).toBeGreaterThan(3);
          else {
            const seam = repeat && index === positions.length - 1;
            expect(distance, `marker ${index}`).toBeLessThanOrEqual(negative || seam ? 2 : 5);
          }
        }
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
