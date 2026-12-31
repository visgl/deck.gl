// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Effects that draw to an offscreen texture (mask, terrain cover) must sample it in the
// same flat space in which they drew it. In a CustomProjectionView that space is the target CRS.

import {beforeEach, describe, expect, test} from 'vitest';
import {Deck, _CustomProjectionView as CustomProjectionView, type Layer} from '@deck.gl/core';
import {ScatterplotLayer, SolidPolygonLayer} from '@deck.gl/layers';
import {
  CollisionFilterExtension,
  MaskExtension,
  _TerrainExtension as TerrainExtension
} from '@deck.gl/extensions';
import {
  getViewportBounds,
  lngLatBoundsToFlatCommon,
  makeViewport as makeOffscreenViewport
} from '@deck.gl/extensions/utils/projection-utils';
import {Buffer, luma, Texture} from '@luma.gl/core';
import {webgl2Adapter, type WebGLDevice} from '@luma.gl/core/webgl';
import {webgpuAdapter, type WebGPUDevice} from '@luma.gl/core/webgpu';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {webglDevice as sharedWebGLDevice} from '@luma.gl/core/test-utils-legacy';

const SIZE = 256;
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];
const RED = [255, 0, 0];
const GRAY = [64, 64, 64];

type DeviceType = 'webgl' | 'webgpu';
type Ring = number[][];
type Scene = {
  name: string;
  crs: string;
  viewState: {center: [number, number, number]; zoom: number};
  /** The polygon to test, as [west, south, east, north] in degrees */
  polygon: [number, number, number, number];
  /** A polygon that covers the test polygon with margin */
  background: [number, number, number, number];
};

// Sheared and curved meridians far from the central meridian.
const SCENES: Scene[] = [
  {
    name: 'Equal Earth',
    crs: '+proj=eqearth +lon_0=0 +datum=WGS84 +units=m +no_defs',
    viewState: {center: [120, 45, 0], zoom: 2.5},
    polygon: [108, 36, 132, 54],
    background: [80, 15, 160, 75]
  },
  {
    name: 'polar stereographic',
    crs: '+proj=stere +lat_0=90 +lat_ts=70 +lon_0=-45 +datum=WGS84 +units=m +no_defs',
    viewState: {center: [-40, 78, 0], zoom: 3.5},
    polygon: [-70, 72, -10, 82],
    background: [-120, 60, 30, 86]
  },
  {
    name: 'UTM zone 50N',
    crs: '+proj=utm +zone=50 +datum=WGS84 +units=m +no_defs',
    viewState: {center: [121, 43, 0], zoom: 4.5},
    polygon: [118.5, 41, 123.5, 45],
    background: [110, 35, 132, 51]
  }
];

/** A lng/lat box with an edge vertex every 0.25 degrees, so that its shape does not depend
 * on how a view tessellates long edges. */
function densifyBox([west, south, east, north]: [number, number, number, number]): Ring {
  const ring: Ring = [];
  const step = 0.25;
  const count = (from: number, to: number) => Math.max(1, Math.round(Math.abs(to - from) / step));
  const edge = (a: number[], b: number[]) => {
    const n = count(a[0] === b[0] ? a[1] : a[0], a[0] === b[0] ? b[1] : b[0]);
    for (let i = 0; i < n; i++) {
      ring.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
    }
  };
  edge([west, south], [east, south]);
  edge([east, south], [east, north]);
  edge([east, north], [west, north]);
  edge([west, north], [west, south]);
  return ring;
}

/** Signed distance in pixels from a point to a screen polygon: positive inside. */
function signedDistance(point: number[], polygon: Ring): number {
  let inside = false;
  let distance = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[j];
    const [bx, by] = polygon[i];
    if (ay > point[1] !== by > point[1]) {
      const x = ax + ((point[1] - ay) * (bx - ax)) / (by - ay);
      if (point[0] < x) inside = !inside;
    }
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(
      0,
      Math.min(1, ((point[0] - ax) * dx + (point[1] - ay) * dy) / (dx * dx + dy * dy || 1))
    );
    distance = Math.min(distance, Math.hypot(point[0] - ax - t * dx, point[1] - ay - t * dy));
  }
  return inside ? distance : -distance;
}

type Frame = {
  /** RGB of a pixel, with y down from the top edge */
  rgb: (x: number, y: number) => number[];
  project: (position: number[]) => number[];
};

/** Renders layers in a CustomProjectionView and reads the frame back once. */
async function renderFrame(
  type: DeviceType,
  scene: Scene,
  createLayers: () => Layer[],
  frames = 1
): Promise<Frame> {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const device = await luma.createDevice({
    type,
    adapters: type === 'webgl' ? [webgl2Adapter] : [webgpuAdapter],
    createCanvasContext: {container, width: SIZE, height: SIZE, useDevicePixels: false}
  });
  const texture = device.createTexture({
    width: SIZE,
    height: SIZE,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({
    width: SIZE,
    height: SIZE,
    colorAttachments: [texture],
    depthStencilAttachment: 'depth24plus'
  });
  const readback = device.createBuffer({
    byteLength: texture.computeMemoryLayout().byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  const errors: Error[] = [];
  let deck: Deck | undefined;
  let pixels: Uint8Array | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      let rendered = 0;
      deck = new Deck({
        device,
        parent: container,
        width: SIZE,
        height: SIZE,
        useDevicePixels: false,
        views: new CustomProjectionView({crs: scene.crs}),
        initialViewState: scene.viewState,
        layers: createLayers(),
        // Terrain covers do not reach a WebGL offscreen framebuffer; read the canvas there.
        _framebuffer: type === 'webgpu' ? framebuffer : undefined,
        onError: error => {
          errors.push(error);
          reject(error);
        },
        onAfterRender: () => {
          const layersReady = deck!.props.layers.every(layer => (layer as Layer).isLoaded);
          if (layersReady && ++rendered >= frames) {
            if (type === 'webgl') {
              const gl = (device as WebGLDevice).gl;
              pixels = new Uint8Array(SIZE * SIZE * 4);
              gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            }
            resolve();
          } else {
            deck!.redraw('custom projection effects');
          }
        }
      });
    });
    if (type === 'webgpu') {
      await (device as WebGPUDevice).handle.queue.onSubmittedWorkDone();
      texture.readBuffer({}, readback);
      pixels = await readback.readAsync();
    }
    const frame = pixels!;
    const viewport = deck!.getViewports()[0];
    expect(errors).toEqual([]);
    return {
      rgb: (x, y) => {
        const row = type === 'webgl' ? SIZE - 1 - y : y;
        const offset = (row * SIZE + x) * 4;
        return Array.from(frame.slice(offset, offset + 3));
      },
      project: position => viewport.project(position)
    };
  } finally {
    deck?.finalize();
    readback.destroy();
    framebuffer.destroy();
    texture.destroy();
    device.destroy();
    // WebGLDevice.destroy does not release the browser's context slot.
    if (type === 'webgl') {
      (device as WebGLDevice).gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    container.remove();
    expect(sharedWebGLDevice?.isLost).toBe(false);
  }
}

/**
 * Compares each pixel more than 1 pixel away from the polygon edges with the expected color.
 * Returns the number of wrong pixels and the number of pixels checked.
 */
function comparePolygon(
  frame: Frame,
  scene: Scene,
  colors: {inside: number[]; outside: number[]}
): {wrong: number; checked: number; firstWrong?: string} {
  const polygon = densifyBox(scene.polygon).map(frame.project);
  const background = densifyBox(scene.background).map(frame.project);
  let wrong = 0;
  let checked = 0;
  let firstWrong: string | undefined;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const center = [x + 0.5, y + 0.5];
      const distance = signedDistance(center, polygon);
      if (Math.abs(distance) <= 1 || signedDistance(center, background) <= 1) continue;
      checked++;
      const expected = distance > 0 ? colors.inside : colors.outside;
      const actual = frame.rgb(x, y);
      if (actual.some((value, i) => Math.abs(value - expected[i]) > 2)) {
        wrong++;
        firstWrong ||= `(${x}, ${y}) ${distance > 0 ? 'inside' : 'outside'}: ${actual}`;
      }
    }
  }
  return {wrong, checked, firstWrong};
}

function polygonLayer(id: string, box: [number, number, number, number], props = {}) {
  return new SolidPolygonLayer({
    id,
    data: [densifyBox(box)],
    getPolygon: (polygon: Ring) => polygon,
    ...props
  });
}

// The screen is as wide as the world: its right corners are outside the first world copy.
const WORLD_SCENE: Scene = {
  name: 'a world map away from its center',
  crs: 'EPSG:3857',
  viewState: {center: [20, 0, 0], zoom: -1},
  polygon: [0, -20, 40, 20],
  background: [-60, -60, 100, 60]
};

test('lngLatBoundsToFlatCommon of a custom projection covers the visible points of a tile', async () => {
  // One side of the Earth: the tile edges are not visible or are near the center line.
  const crs = '+proj=ortho +lat_0=0 +lon_0=0 +datum=WGS84 +units=m +no_defs';
  const view = new CustomProjectionView({crs});
  await view.initialize();
  const viewport = view.makeViewport({
    width: SIZE,
    height: SIZE,
    viewState: {center: [0, 0, 0], zoom: 0}
  })!;
  const [west, , east] = lngLatBoundsToFlatCommon(viewport, [
    [-180, -85],
    [180, 85]
  ]);
  expect(west).toBeLessThanOrEqual(viewport.projectPosition([-85, 0])[0]);
  expect(east).toBeGreaterThanOrEqual(viewport.projectPosition([85, 0])[0]);
});

test('lngLatBoundsToFlatCommon ignores points that the custom projection cannot show', async () => {
  const crs = '+proj=ortho +lat_0=45 +lon_0=0 +datum=WGS84 +units=m +no_defs';
  const view = new CustomProjectionView({crs});
  await view.initialize();
  const viewport = view.makeViewport({
    width: SIZE,
    height: SIZE,
    viewState: {center: [0, 45, 0], zoom: 0}
  })!;
  const bounds = lngLatBoundsToFlatCommon(viewport, [
    [-180, -85],
    [180, 85]
  ]);
  const center = viewport.projectPosition([0, 45]);
  expect(bounds.every(Number.isFinite)).toBe(true);
  expect(bounds[0]).toBeLessThan(center[0]);
  expect(bounds[2]).toBeGreaterThan(center[0]);
});

test('the offscreen viewport of a custom projection draws each height at the same position', async () => {
  const view = new CustomProjectionView({crs: 'EPSG:3857'});
  await view.initialize();
  const viewport = view.makeViewport({
    width: SIZE,
    height: SIZE,
    viewState: {center: [0, 0, 0], zoom: 10}
  })!;
  const bounds = getViewportBounds(viewport);
  const offscreen = makeOffscreenViewport({bounds, viewport, width: SIZE, height: SIZE})!;
  const position = viewport.unproject([32, 32]);
  const ground = offscreen.project([position[0], position[1], 0]);
  const high = offscreen.project([position[0], position[1], 5000]);
  expect(ground[0]).toBeCloseTo(32, 3);
  expect(high[0]).toBeCloseTo(ground[0], 3);
  expect(high[1]).toBeCloseTo(ground[1], 3);
});

test('getViewportBounds of a custom projection is infinite when the screen shows the horizon', async () => {
  const view = new CustomProjectionView({crs: 'EPSG:3857'});
  await view.initialize();
  const makeViewport = (pitch: number) =>
    view.makeViewport({
      width: SIZE,
      height: SIZE,
      viewState: {center: [0, 0, 0], zoom: 6, pitch}
    })!;
  const [west, south, east, north] = getViewportBounds(makeViewport(0));
  expect([west, south, east, north].map(value => Math.round(value * 100) / 100)).toEqual([
    -2, -2, 2, 2
  ]);
  expect(getViewportBounds(makeViewport(85))).toEqual([-Infinity, -Infinity, Infinity, Infinity]);
});

test('getViewportBounds of a tilted orthographic custom projection has the screen corners', async () => {
  const view = new CustomProjectionView({crs: 'EPSG:3857', orthographic: true});
  await view.initialize();
  const viewport = view.makeViewport({
    width: SIZE,
    height: SIZE,
    viewState: {center: [0, 0, 0], zoom: 14, pitch: 45}
  })!;
  const corners = [
    [0, 0],
    [SIZE, SIZE]
  ].map(pixel => viewport.projectPosition(viewport.unproject(pixel, {targetZ: 0})));
  const [west, south, east, north] = getViewportBounds(viewport);
  expect(west).toBeCloseTo(corners[0][0], 6);
  expect(north).toBeCloseTo(corners[0][1], 6);
  expect(east).toBeCloseTo(corners[1][0], 6);
  expect(south).toBeCloseTo(corners[1][1], 6);
});

describe.each(['webgl', 'webgpu'] as const)('CustomProjectionView effects %s', type => {
  beforeEach(async context => {
    if (type === 'webgpu' && !(await getWebGPUTestDevice())) context.skip();
  });

  test.each([...SCENES, WORLD_SCENE])(
    'MaskExtension matches the mask polygon in $name',
    async scene => {
      for (const maskInverted of [false, true]) {
        const frame = await renderFrame(type, scene, () => [
          polygonLayer('mask', scene.polygon, {operation: 'mask'}),
          polygonLayer('masked', scene.background, {
            getFillColor: WHITE,
            extensions: [new MaskExtension()],
            maskId: 'mask',
            maskInverted
          })
        ]);
        const result = comparePolygon(frame, scene, {
          inside: maskInverted ? BLACK : WHITE,
          outside: maskInverted ? WHITE : BLACK
        });
        expect(result.checked, 'checked pixels').toBeGreaterThan(
          scene === WORLD_SCENE ? 5000 : SIZE * SIZE * 0.5
        );
        expect(
          result.wrong,
          `${scene.name} inverted=${maskInverted}: ${result.wrong} of ${result.checked} wrong, first ${result.firstWrong}`
        ).toBe(0);
      }
    },
    120000
  );

  // WebGL: this harness draws no terrain cover in a MapView either; that is a separate issue.
  test.skipIf(type === 'webgl').each(SCENES)(
    'TerrainExtension drapes a polygon onto its terrain in $name',
    async scene => {
      const frame = await renderFrame(
        type,
        scene,
        () => [
          polygonLayer('terrain', scene.background, {
            getFillColor: GRAY,
            operation: 'terrain+draw'
          }),
          polygonLayer('draped', scene.polygon, {
            getFillColor: RED,
            extensions: [new TerrainExtension()],
            terrainDrawMode: 'drape'
          })
        ],
        // The terrain cover is drawn in the frame after the terrain layer has bounds.
        8
      );
      const result = comparePolygon(frame, scene, {inside: RED, outside: GRAY});
      expect(result.checked, 'checked pixels').toBeGreaterThan(SIZE * SIZE * 0.5);
      expect(
        result.wrong,
        `${scene.name}: ${result.wrong} of ${result.checked} wrong, first ${result.firstWrong}`
      ).toBe(0);
    },
    120000
  );

  test.each(SCENES)(
    'CollisionFilterExtension hides the lower priority point in $name',
    async scene => {
      const [longitude, latitude] = scene.viewState.center;
      let points: number[][] = [];
      const frame = await renderFrame(type, scene, () => {
        // Two points 10 pixels apart and one point far away, from screen positions.
        const view = new CustomProjectionView({crs: scene.crs});
        view.initialize();
        const viewport = view.makeViewport({
          width: SIZE,
          height: SIZE,
          viewState: scene.viewState
        })!;
        points = [
          [longitude, latitude],
          viewport.unproject([SIZE / 2 + 10, SIZE / 2]),
          viewport.unproject([SIZE / 2 - 60, SIZE / 2 + 60])
        ];
        return [
          new ScatterplotLayer({
            id: 'points',
            data: points,
            getPosition: (position: number[]) => position,
            getRadius: 12,
            radiusUnits: 'pixels',
            getFillColor: WHITE,
            extensions: [new CollisionFilterExtension()],
            getCollisionPriority: (_: number[], {index}: {index: number}) => (index === 1 ? 0 : 1)
          })
        ];
      });
      const [first, second, far] = points.map(frame.project).map(p => p.map(Math.floor));
      expect(frame.rgb(first[0], first[1]), 'higher priority point').toEqual(WHITE);
      expect(frame.rgb(far[0], far[1]), 'far point').toEqual(WHITE);
      // Outside the first circle, inside the second circle. The collision map has a lower
      // resolution than the frame, so a hidden point can leave a faint trace.
      const hidden = frame.rgb(second[0] + 8, second[1]);
      expect(Math.max(...hidden), `lower priority point ${hidden}`).toBeLessThan(32);
    },
    120000
  );
});
