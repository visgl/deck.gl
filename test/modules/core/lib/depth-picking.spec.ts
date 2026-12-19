// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {
  Deck,
  MapView,
  _GlobeView as GlobeView,
  GlobeViewport,
  WebMercatorViewport
} from '@deck.gl/core';
import type {DeckProps, Layer} from '@deck.gl/core';
import {SolidPolygonLayer, BitmapLayer, ScatterplotLayer} from '@deck.gl/layers';
import {PathStyleExtension} from '@deck.gl/extensions';
import {getDepthSamplePixel, getEmptyPickingInfo} from '@deck.gl/core/lib/picking/pick-info';

/** Width and height of the test canvas in CSS pixels. */
const SIZE = 400;
/** Longitude of the view center and of the test layers. */
const LONGITUDE = -122.4;
/** Latitude of the view center and of the test layers. */
const LATITUDE = 37.75;
/** Altitude of the raised test layers, in meters. */
const POLYGON_ALTITUDE = 100;

/** View types that the test cases use. */
type TestViews = MapView | GlobeView;
/** Deck props for the test views. */
type TestDeckProps = DeckProps<TestViews>;

/** Sets the props and resolves after a render that leaves no layer update pending. */
function updateDeckProps(deck: Deck<TestViews>, props: TestDeckProps): Promise<void> {
  return new Promise(resolve => {
    deck.setProps({
      ...props,
      onAfterRender: () => {
        // @ts-expect-error private member
        if (!deck.layerManager.needsUpdate()) {
          resolve();
        }
      }
    });
  });
}

/** Largest |picked altitude - ground altitude| over a grid of pixels that hit the layer. */
async function measureAltitudeError(
  props: TestDeckProps,
  layer: Layer,
  groundAltitude: number
): Promise<number> {
  // Deck prefers WebGPU. These cases test the GLSL depth pick, so they ask for WebGL.
  const deckProps = {
    width: SIZE,
    height: SIZE,
    useDevicePixels: false,
    deviceProps: {type: 'webgl' as const},
    ...props
  };
  const deck = new Deck(deckProps);
  let maxError = 0;
  let hits = 0;
  try {
    await updateDeckProps(deck, {...deckProps, layers: [layer]});
    for (let y = 20; y < SIZE; y += 40) {
      for (let x = 20; x < SIZE; x += 40) {
        const coordinate = (await deck.pickObjectAsync({x, y, unproject3D: true}))?.coordinate;
        if (coordinate?.length === 3) {
          hits++;
          maxError = Math.max(maxError, Math.abs(coordinate[2] - groundAltitude));
        }
      }
    }
  } finally {
    // @ts-expect-error protected member
    const ownedDevice = props.deviceProps && deck.device;
    deck.finalize();
    ownedDevice?.destroy();
  }
  expect(hits, 'most grid pixels hit the layer').toBeGreaterThan(50);
  return maxError;
}

/** Returns a raised square of `halfSize` degrees around the view center. */
function getQuad(halfSize: number): [number, number, number][] {
  return [
    [LONGITUDE - halfSize, LATITUDE - halfSize, POLYGON_ALTITUDE],
    [LONGITUDE + halfSize, LATITUDE - halfSize, POLYGON_ALTITUDE],
    [LONGITUDE + halfSize, LATITUDE + halfSize, POLYGON_ALTITUDE],
    [LONGITUDE - halfSize, LATITUDE + halfSize, POLYGON_ALTITUDE]
  ];
}

/** Returns a pickable SolidPolygonLayer with one raised square. */
function makePolygonLayer(halfSize: number) {
  return new SolidPolygonLayer({
    id: 'quad',
    data: [{polygon: getQuad(halfSize)}],
    getPolygon: d => d.polygon,
    getFillColor: [255, 0, 0],
    pickable: true
  });
}

/** Returns a pickable BitmapLayer on the ground around the view center. */
function makeBitmapLayer(halfSize: number) {
  return new BitmapLayer({
    id: 'bitmap',
    image: new ImageData(new Uint8ClampedArray([255, 0, 0, 255]), 1, 1),
    bounds: [LONGITUDE - halfSize, LATITUDE - halfSize, LONGITUDE + halfSize, LATITUDE + halfSize],
    pickable: true
  });
}

/** Tilted test views, with the half size of the layers that fit in each view. */
const VIEWS: Record<string, {props: TestDeckProps; halfSize: number}> = {
  MapView: {
    props: {
      views: new MapView(),
      viewState: {longitude: LONGITUDE, latitude: LATITUDE, zoom: 12, pitch: 60, bearing: 30}
    },
    halfSize: 0.2
  },
  GlobeView: {
    props: {
      views: new GlobeView(),
      viewState: {longitude: LONGITUDE, latitude: LATITUDE, zoom: 14, pitch: 60, bearing: 30}
    },
    halfSize: 0.05
  }
};

test('depthPicking#custom layer uses the vertex depth fallback', async () => {
  /** Uses the standard vertex hooks and calls the picking filter directly. */
  class CustomPolygonLayer extends SolidPolygonLayer<ReturnType<typeof getQuad>> {
    /** Replaces the fragment shader with a direct call to the picking filter. */
    getShaders(type: 'top' | 'side') {
      return {
        ...super.getShaders(type),
        fs: /* glsl */ `\
#version 300 es
precision highp float;
in vec4 vColor;
out vec4 fragColor;
void main() {
  fragColor = picking_filterPickingColor(vColor);
}
`
      };
    }
  }

  // An overhead view gives all vertices the same depth.
  const props = {
    ...VIEWS.MapView.props,
    viewState: {longitude: LONGITUDE, latitude: LATITUDE, zoom: 12}
  };
  const layer = new CustomPolygonLayer({
    id: 'custom-polygon',
    data: [getQuad(VIEWS.MapView.halfSize)],
    getPolygon: polygon => polygon,
    pickable: true
  });
  const maxError = await measureAltitudeError(props, layer, POLYGON_ALTITUDE);
  expect(maxError, 'picked altitude is within 2 m of the polygon').toBeLessThan(2);
});

// A filled circle whose wide dashed stroke covers most of it. The stroke gaps take the fill
// color through a second picking filter call in PathStyleExtension.
/** Returns a pickable raised ScatterplotLayer circle with a wide dashed stroke. */
function makeDashedCircleLayer(halfSize: number) {
  // Small enough that the view holds several dashes and gaps.
  const radius = halfSize * 14e3;
  return new ScatterplotLayer({
    id: 'dashed-circle',
    data: [{position: [LONGITUDE, LATITUDE, POLYGON_ALTITUDE]}],
    getPosition: d => d.position,
    getRadius: radius,
    getLineWidth: radius * 0.9,
    stroked: true,
    filled: true,
    getFillColor: [0, 0, 255],
    getLineColor: [255, 0, 0],
    getDashArray: [0.4, 0.6],
    extensions: [new PathStyleExtension({dash: true})],
    pickable: true
  });
}

/** Test layer factories, with the altitude of the surface that each layer draws. */
const LAYERS: Record<string, [(halfSize: number) => Layer, number]> = {
  SolidPolygonLayer: [makePolygonLayer, POLYGON_ALTITUDE],
  BitmapLayer: [makeBitmapLayer, 0],
  'ScatterplotLayer with dash gaps': [makeDashedCircleLayer, POLYGON_ALTITUDE]
};

// The quads are a few large triangles that the camera sees at a steep angle, so the depth
// across each triangle is far from linear in its vertex attributes.
for (const [viewName, {props, halfSize}] of Object.entries(VIEWS)) {
  for (const [layerName, [makeLayer, groundAltitude]] of Object.entries(LAYERS)) {
    test(`depthPicking#${layerName} in a tilted ${viewName}`, async () => {
      const maxError = await measureAltitudeError(props, makeLayer(halfSize), groundAltitude);
      // Software rasterizers leave about 1 m of depth precision error at these zooms.
      expect(maxError, `picked altitude is within 2 m of the ground`).toBeLessThan(2);
    });
  }
}

test('depthPicking#BitmapLayer in a tilted MapView on WebGPU', async context => {
  if (!(await getWebGPUTestDevice())) return context.skip();
  const props = {
    ...VIEWS.MapView.props,
    deviceProps: {type: 'webgpu' as const, adapters: [webgpuAdapter]}
  };
  const maxError = await measureAltitudeError(props, makeBitmapLayer(VIEWS.MapView.halfSize), 0);
  expect(maxError, `picked altitude is within 2 m of the ground`).toBeLessThan(2);
});

// GlobeView draws with a GlobeViewport only at zoom 12 and below. Above that it falls back to
// a WebMercatorViewport, which the tilted GlobeView cases above use.
/** Zoom of the tilted GlobeView case, where it draws with a GlobeViewport. */
const GLOBE_ZOOM = 11;
/**
 * Zoom of the nadir views, which look straight down at each picked point.
 * It is the highest GlobeViewport zoom.
 */
const GLOBE_NADIR_ZOOM = 12;
/** Half size of the globe grid, in degrees. */
const GLOBE_GRID_HALF_SIZE = 0.5;
/**
 * Size of one grid cell, in degrees.
 * Each flat cell is at most 5 cm below the sphere through its corners.
 */
const GLOBE_GRID_CELL_SIZE = 0.01;

/** Returns a pickable SolidPolygonLayer grid of small raised cells that follows the globe. */
function makeGlobeGridLayer() {
  const cells: {polygon: [number, number, number][]}[] = [];
  const size = GLOBE_GRID_CELL_SIZE;
  const cellCount = Math.round((2 * GLOBE_GRID_HALF_SIZE) / size);
  for (let i = 0; i < cellCount; i++) {
    for (let j = 0; j < cellCount; j++) {
      const lng = LONGITUDE - GLOBE_GRID_HALF_SIZE + i * size;
      const lat = LATITUDE - GLOBE_GRID_HALF_SIZE + j * size;
      cells.push({
        polygon: [
          [lng, lat, POLYGON_ALTITUDE],
          [lng + size, lat, POLYGON_ALTITUDE],
          [lng + size, lat + size, POLYGON_ALTITUDE],
          [lng, lat + size, POLYGON_ALTITUDE]
        ]
      });
    }
  }
  return new SolidPolygonLayer({
    id: 'globe-grid',
    data: cells,
    getPolygon: d => d.polygon,
    getFillColor: [255, 0, 0],
    pickable: true
  });
}

// The software rasterizer evaluates the sin and cos of the globe projection to about 4e-5, which
// moves the drawn surface hundreds of meters off its nominal altitude. So the reference is the
// drawn surface, picked from straight above each point, where the picked depth does not depend
// on how depth varies across a tilted triangle.
test('depthPicking#SolidPolygonLayer in a tilted GlobeView at GlobeViewport zoom', async () => {
  const deckProps: TestDeckProps = {
    width: SIZE,
    height: SIZE,
    useDevicePixels: false,
    // This case tests the GLSL depth pick.
    deviceProps: {type: 'webgl'},
    views: new GlobeView(),
    viewState: {longitude: LONGITUDE, latitude: LATITUDE, zoom: GLOBE_ZOOM, pitch: 60, bearing: 30},
    layers: [makeGlobeGridLayer()]
  };
  const deck = new Deck(deckProps);
  let maxError = 0;
  try {
    await updateDeckProps(deck, deckProps);
    expect(deck.getViewports()[0], 'the tilted view draws with a GlobeViewport').toBeInstanceOf(
      GlobeViewport
    );

    const picked: number[][] = [];
    for (let y = 20; y < SIZE; y += 40) {
      for (let x = 20; x < SIZE; x += 40) {
        const coordinate = (await deck.pickObjectAsync({x, y, unproject3D: true}))?.coordinate;
        if (coordinate?.length === 3) {
          picked.push(coordinate);
        }
      }
    }
    expect(picked.length, 'most grid pixels hit the layer').toBeGreaterThan(50);

    for (const [longitude, latitude, altitude] of picked) {
      const viewState = {longitude, latitude, zoom: GLOBE_NADIR_ZOOM, pitch: 0, bearing: 0};
      await updateDeckProps(deck, {...deckProps, viewState});
      expect(deck.getViewports()[0], 'the nadir view draws with a GlobeViewport').toBeInstanceOf(
        GlobeViewport
      );
      const center = {x: SIZE / 2, y: SIZE / 2, unproject3D: true};
      const surface = (await deck.pickObjectAsync(center))?.coordinate;
      expect(surface?.length, 'the nadir view hits the layer').toBe(3);
      maxError = Math.max(maxError, Math.abs(altitude - surface![2]));
    }
  } finally {
    deck.finalize();
  }
  // Depth precision is about 1 cm here. The rest is the software rasterizer placing vertices
  // to about 1 m. The picked point is on the ray of the sampled pixel, so its distance from the
  // drawn surface along that ray is this error divided by the cosine of the incidence angle.
  expect(maxError, 'picked altitude is within 2 m of the drawn surface').toBeLessThan(2);
});

test('depthPicking#getDepthSamplePixel', () => {
  const devicePixel = [10, 20];
  const pointerSample = getDepthSamplePixel({
    pickInfo: {pickedColor: null, pickedObjectIndex: -1},
    devicePixel,
    deviceHeight: 100,
    pixelRatio: 2
  });
  expect(pointerSample, 'no picked pixel: samples the pointer pixel').toEqual({
    deviceX: 10,
    deviceY: 20,
    center: [5.25, 39.75]
  });

  const pickedSample = getDepthSamplePixel({
    pickInfo: {pickedColor: null, pickedObjectIndex: 0, pickedX: 13, pickedY: 17},
    devicePixel,
    deviceHeight: 100,
    pixelRatio: 2
  });
  expect(pickedSample, 'picked pixel: samples the picked pixel').toEqual({
    deviceX: 13,
    deviceY: 17,
    center: [6.75, 41.25]
  });
});

// A view edge at x = 200.5 cuts the device pixel from x = 200 to x = 201. The draw of the inset
// does not write that pixel, because the pixel center is outside the inset. So the main view
// must unproject the depth sample.
test('depthPicking#a view edge that cuts the sampled pixel does not select that view', () => {
  const viewState = {longitude: LONGITUDE, latitude: LATITUDE, zoom: 12, pitch: 60};
  const main = new WebMercatorViewport({id: 'main', width: SIZE, height: SIZE, ...viewState});
  const inset = new WebMercatorViewport({
    id: 'inset',
    width: 200.5,
    height: SIZE,
    ...viewState,
    longitude: LONGITUDE + 10
  });
  const z = 0.9;
  const getCoordinate = (depthPixel: [number, number]) =>
    getEmptyPickingInfo({viewports: [main, inset], pixelRatio: 1, x: 190, y: 200, z, depthPixel})
      .coordinate;

  const outside = getCoordinate([200.5, 200.5]);
  expect(outside, 'the center is outside the inset: the main view unprojects').toEqual(
    main.unproject([200.5, 200.5, z])
  );
  expect(outside, 'the inset does not unproject').not.toEqual(inset.unproject([200.5, 200.5, z]));

  expect(getCoordinate([199.5, 200.5]), 'the center is in the inset: the inset unprojects').toEqual(
    inset.unproject([199.5, 200.5, z])
  );
});

// A pick radius finds the polygon a few pixels away from the pointer, so the depth comes from
// a pixel that is not the pointer pixel.
test('depthPicking#pick radius unprojects at the sampled pixel center', async () => {
  // With bearing 0, the west edge of the polygon is the vertical screen line through the center.
  const layer = new SolidPolygonLayer({
    id: 'east-half',
    data: [
      {
        polygon: [
          [LONGITUDE, LATITUDE - 0.2, POLYGON_ALTITUDE],
          [LONGITUDE + 0.2, LATITUDE - 0.2, POLYGON_ALTITUDE],
          [LONGITUDE + 0.2, LATITUDE + 0.2, POLYGON_ALTITUDE],
          [LONGITUDE, LATITUDE + 0.2, POLYGON_ALTITUDE]
        ]
      }
    ],
    getPolygon: d => d.polygon,
    getFillColor: [255, 0, 0],
    pickable: true
  });
  const deckProps: TestDeckProps = {
    width: SIZE,
    height: SIZE,
    useDevicePixels: false,
    // Sync picking needs WebGL.
    deviceProps: {type: 'webgl'},
    views: new MapView(),
    viewState: {longitude: LONGITUDE, latitude: LATITUDE, zoom: 12, pitch: 60, bearing: 0},
    layers: [layer]
  };
  const deck = new Deck(deckProps);
  try {
    await updateDeckProps(deck, deckProps);
    const pointer = {x: SIZE / 2 - 6, y: SIZE / 2, radius: 10, unproject3D: true};

    const asyncInfo = await deck.pickObjectAsync(pointer);
    const syncInfo = deck.pickObject(pointer);
    expect(asyncInfo?.layer?.id, 'the radius reaches the polygon').toBe('east-half');
    expect(syncInfo?.layer?.id, 'the radius reaches the polygon').toBe('east-half');

    for (const [name, info] of [
      ['async', asyncInfo!],
      ['sync', syncInfo!]
    ] as const) {
      expect([info.x, info.y], `${name}: x and y are the pointer position`).toEqual([
        pointer.x,
        pointer.y
      ]);
      expect(info.pixel, `${name}: pixel is the pointer position`).toEqual([pointer.x, pointer.y]);

      const [deviceX, deviceY] = info.devicePixel!;
      const center = [deviceX + 0.5, SIZE - deviceY - 0.5];
      expect(
        Math.abs(center[0] - pointer.x),
        `${name}: the sampled pixel is not the pointer pixel`
      ).toBeGreaterThan(3);

      const coordinate = info.coordinate!;
      expect(coordinate.length, `${name}: the coordinate has a depth`).toBe(3);
      const [screenX, screenY] = info.viewport!.project(coordinate);
      expect(screenX, `${name}: the coordinate is on the sampled pixel center`).toBeCloseTo(
        center[0],
        2
      );
      expect(screenY, `${name}: the coordinate is on the sampled pixel center`).toBeCloseTo(
        center[1],
        2
      );
      expect(
        Math.abs(coordinate[2] - POLYGON_ALTITUDE),
        `${name}: the coordinate is on the polygon`
      ).toBeLessThan(2);
    }

    expect(syncInfo!.coordinate, 'sync and async picking give the same coordinate').toEqual(
      asyncInfo!.coordinate
    );
  } finally {
    deck.finalize();
  }
});

// An inset view covers the left half of a full-size main view. The pointer is in the inset near
// its edge, and the pick radius finds the polygon in the main view outside the inset. The depth
// comes from the main view, so the main view must unproject it.
test('depthPicking#pick radius across a view edge unprojects in the sampled view', async () => {
  // With bearing 0, the west edge of the polygon is the vertical screen line through the center.
  const layer = new SolidPolygonLayer({
    id: 'east-half',
    data: [
      {
        polygon: [
          [LONGITUDE, LATITUDE - 0.2, POLYGON_ALTITUDE],
          [LONGITUDE + 0.2, LATITUDE - 0.2, POLYGON_ALTITUDE],
          [LONGITUDE + 0.2, LATITUDE + 0.2, POLYGON_ALTITUDE],
          [LONGITUDE, LATITUDE + 0.2, POLYGON_ALTITUDE]
        ]
      }
    ],
    getPolygon: d => d.polygon,
    getFillColor: [255, 0, 0],
    pickable: true
  });
  const deckProps: TestDeckProps = {
    width: SIZE,
    height: SIZE,
    useDevicePixels: false,
    // Sync picking needs WebGL.
    deviceProps: {type: 'webgl'},
    views: [new MapView({id: 'main'}), new MapView({id: 'inset', width: SIZE / 2})],
    viewState: {
      main: {longitude: LONGITUDE, latitude: LATITUDE, zoom: 12, pitch: 60, bearing: 0},
      // The inset looks at an empty area.
      inset: {longitude: LONGITUDE + 10, latitude: LATITUDE, zoom: 12, pitch: 30, bearing: 0}
    },
    layers: [layer]
  };
  const deck = new Deck(deckProps);
  try {
    await updateDeckProps(deck, deckProps);
    const [mainViewport, insetViewport] = deck.getViewports();
    const pointer = {x: SIZE / 2 - 4, y: SIZE / 2, radius: 10, unproject3D: true};

    const asyncInfo = await deck.pickObjectAsync(pointer);
    const syncInfo = deck.pickObject(pointer);
    expect(asyncInfo?.layer?.id, 'the radius reaches the polygon').toBe('east-half');
    expect(syncInfo?.layer?.id, 'the radius reaches the polygon').toBe('east-half');

    for (const [name, info] of [
      ['async', asyncInfo!],
      ['sync', syncInfo!]
    ] as const) {
      expect(info.viewport?.id, `${name}: viewport is the pointer viewport`).toBe(insetViewport.id);
      expect([info.x, info.y], `${name}: x and y are the pointer position`).toEqual([
        pointer.x,
        pointer.y
      ]);

      const [deviceX, deviceY] = info.devicePixel!;
      const center = [deviceX + 0.5, SIZE - deviceY - 0.5];
      expect(center[0], `${name}: the sampled pixel is outside the inset`).toBeGreaterThan(
        insetViewport.width
      );

      const coordinate = info.coordinate!;
      expect(coordinate.length, `${name}: the coordinate has a depth`).toBe(3);
      const [screenX, screenY] = mainViewport.project(coordinate);
      expect(screenX, `${name}: the coordinate is on the sampled pixel center`).toBeCloseTo(
        center[0],
        2
      );
      expect(screenY, `${name}: the coordinate is on the sampled pixel center`).toBeCloseTo(
        center[1],
        2
      );
      expect(
        Math.abs(coordinate[2] - POLYGON_ALTITUDE),
        `${name}: the coordinate is on the polygon`
      ).toBeLessThan(2);
    }
  } finally {
    deck.finalize();
  }
});
