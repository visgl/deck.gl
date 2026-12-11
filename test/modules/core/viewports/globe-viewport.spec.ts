// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {assert, test, expect} from 'vitest';
import {GlobeView} from '@deck.gl/core';
import type {GlobeViewState} from '@deck.gl/core';
import GlobeViewport from '@deck.gl/core/viewports/globe-viewport';
import {equals, config} from '@math.gl/core/matrix';

const TEST_VIEWPORTS = [
  {
    width: 800,
    height: 600,
    latitude: 38,
    longitude: -122,
    zoom: 12
  },
  {
    width: 800,
    height: 600,
    latitude: 80,
    longitude: 0,
    zoom: 1
  }
];

test('GlobeViewport#constructor', () => {
  expect(
    new GlobeViewport() instanceof GlobeViewport,
    'Created new GlobeViewport with default args'
  ).toBeTruthy();

  const viewport = new GlobeViewport({
    ...TEST_VIEWPORTS[0],
    width: 0,
    height: 0
  });
  expect(
    viewport instanceof GlobeViewport,
    'WebMercatorViewport constructed successfully with 0 width and height'
  ).toBeTruthy();
  expect(viewport.isGeospatial, 'Viewport is geospatial').toBeTruthy();
});

test('GlobeViewport#distanceScale', () => {
  for (const testCase of TEST_VIEWPORTS) {
    const viewport = new GlobeViewport(testCase);

    const scales = viewport.getDistanceScales();
    const meterScale = 256 / 6370972;
    const degreeScale = (Math.PI / 180) * 256;
    expect(scales.unitsPerMeter).toEqual([meterScale, meterScale, meterScale]);
    expect(scales.unitsPerWorldUnit).toEqual([degreeScale, degreeScale, meterScale]);
    expect(scales.unitsPerMeter2).toEqual([0, 0, 0]);
    expect(scales.unitsPerWorldUnit2).toEqual([0, 0, 0]);
  }
});

test('GlobeViewport#projectPosition, unprojectPosition', () => {
  const oldEpsilon = config.EPSILON;
  config.EPSILON = 1e-9;

  for (const testCase of TEST_VIEWPORTS) {
    const viewport = new GlobeViewport(testCase);

    const testPositions = [
      [viewport.longitude, viewport.latitude],
      [viewport.longitude, viewport.latitude, 1000],
      [viewport.longitude - 0.1, viewport.latitude - 0.1]
    ];

    for (const pos of testPositions) {
      const commonPosition = viewport.projectPosition(pos);
      const pos1 = pos.length === 2 ? pos.concat(0) : pos;
      const pos2 = viewport.unprojectPosition(commonPosition);

      expect(
        equals(pos1, pos2),
        'center projectPosition/unprojectPosition round trip'
      ).toBeTruthy();
    }
  }

  config.EPSILON = oldEpsilon;
});

test('GlobeViewport#project, unproject#center', () => {
  const oldEpsilon = config.EPSILON;
  config.EPSILON = 1e-9;

  for (const testCase of TEST_VIEWPORTS) {
    const viewport = new GlobeViewport(testCase);

    let screenCenter = viewport.project([viewport.longitude, viewport.latitude, 0]);
    expect(
      equals(screenCenter.slice(0, 2), [viewport.width / 2, viewport.height / 2]),
      'viewport center is projected to screen center'
    ).toBeTruthy();
    expect(screenCenter[2] > -1 && screenCenter[2] < 1, 'viewport center is visible').toBeTruthy();

    screenCenter = viewport.project([viewport.longitude, viewport.latitude, 1000]);
    expect(
      equals(screenCenter.slice(0, 2), [viewport.width / 2, viewport.height / 2]),
      'point over viewport center is projected to screen center'
    ).toBeTruthy();
    expect(
      screenCenter[2] > -1 && screenCenter[2] < 1,
      'point over viewport center is visible'
    ).toBeTruthy();
  }

  config.EPSILON = oldEpsilon;
});

test('GlobeViewport#position', () => {
  for (const testCase of TEST_VIEWPORTS) {
    for (const pitch of [0, 60]) {
      // Base maps with terrain set the elevation of the map center as position
      const viewport = new GlobeViewport({...testCase, pitch, bearing: 30, position: [0, 0, 2000]});
      const [x, y] = viewport.project([viewport.longitude, viewport.latitude, 2000]);
      expect(
        Math.hypot(x - viewport.width / 2, y - viewport.height / 2),
        `point at the elevation of position is projected to screen center (pitch ${pitch})`
      ).toBeLessThan(1e-3);
    }
  }

  // x and y are meter offsets to the east and to the north. The target below is computed on a
  // local flat approximation, hence the looser tolerance
  const viewport = new GlobeViewport({...TEST_VIEWPORTS[0], pitch: 45, position: [1000, 2000, 0]});
  const {metersPerUnit, unitsPerWorldUnit} = viewport.getDistanceScales();
  const metersPerDegree = metersPerUnit[0] * unitsPerWorldUnit[0];
  const target = [
    viewport.longitude + 1000 / metersPerDegree / Math.cos((viewport.latitude * Math.PI) / 180),
    viewport.latitude + 2000 / metersPerDegree
  ];
  const [x, y] = viewport.project(target);
  expect(
    Math.hypot(x - viewport.width / 2, y - viewport.height / 2),
    'point at the meter offsets of position is projected to screen center'
  ).toBeLessThan(0.1);
});

test('GlobeView#position is continuous across zoom 12', () => {
  // GlobeView switches from GlobeViewport to WebMercatorViewport above zoom 12, where position
  // holds meter offsets to the east, north and up
  const view = new GlobeView({id: 'globe'});
  const {width, height, longitude, latitude} = TEST_VIEWPORTS[0];
  for (const pitch of [0, 60]) {
    for (const position of [
      [0, 0, 2000],
      [500, 0, 0],
      [0, 500, 0]
    ]) {
      const [below, above] = [11.999, 12.001].map(zoom =>
        view.makeViewport({width, height, viewState: {longitude, latitude, zoom, pitch, position}})
      );
      for (const point of [
        [longitude, latitude, 0],
        [longitude, latitude, 2000]
      ]) {
        const [x0, y0] = below.project(point);
        const [x1, y1] = above.project(point);
        expect(
          Math.hypot(x1 - x0, y1 - y0),
          `${JSON.stringify(point)} with position ${JSON.stringify(position)} at pitch ${pitch}`
        ).toBeLessThan(0.5);
      }
    }
  }
});

test('GlobeViewport#project, unproject', () => {
  const oldEpsilon = config.EPSILON;
  config.EPSILON = 1e-7;

  for (const testCase of TEST_VIEWPORTS) {
    const viewport = new GlobeViewport(testCase);

    const testPositions = [
      [viewport.longitude - 0.1, viewport.latitude - 0.1],
      [viewport.longitude - 0.1, viewport.latitude - 0.1, 1000],
      [viewport.longitude + 0.1, viewport.latitude - 0.1],
      [viewport.longitude + 0.1, viewport.latitude - 0.1, 1000]
    ];

    for (const pos of testPositions) {
      const screenPosition = viewport.project(pos);
      let pos2 = viewport.unproject(screenPosition);

      expect(equals(pos, pos2), 'center project/unproject round trip').toBeTruthy();

      if (pos.length === 3) {
        pos2 = viewport.unproject(screenPosition.slice(0, 2), {targetZ: pos[2]});
        expect(equals(pos, pos2), 'center project/unproject (targetZ) round trip').toBeTruthy();
      }
    }

    expect(
      viewport.unproject([0, 0]),
      'unprojecting out-of-bounds pixels still returns a valid coordinate'
    ).toBeTruthy();
    expect(
      viewport.unproject([viewport.width, viewport.height]),
      'unprojecting out-of-bounds pixels still returns a valid coordinate'
    ).toBeTruthy();
  }

  config.EPSILON = oldEpsilon;
});

test('GlobeViewport#panByPosition anchors near the globe limb', () => {
  const viewport = new GlobeViewport({
    width: 1280,
    height: 720,
    latitude: 20,
    longitude: 30,
    zoom: 0
  });
  const pixelNearLimb = [725, 360];

  const anchor = viewport.unproject(pixelNearLimb);
  const zoomedViewport = new GlobeViewport({
    width: 1280,
    height: 720,
    latitude: 20,
    longitude: 30,
    zoom: 1
  });
  const anchoredProps = zoomedViewport.panByPosition(anchor, pixelNearLimb);
  expect(anchoredProps.longitude, 'near-limb anchor adjusts longitude').not.toBeCloseTo(
    zoomedViewport.longitude
  );
});

test('GlobeViewport#panByPosition keeps an on-globe anchor stable', () => {
  const pixel = [500, 250];
  const startViewport = new GlobeViewport({
    width: 800,
    height: 600,
    latitude: 20,
    longitude: 30,
    zoom: 1
  });
  const anchor = startViewport.unproject(pixel);
  const zoomedViewport = new GlobeViewport({
    width: 800,
    height: 600,
    latitude: 20,
    longitude: 30,
    zoom: 2
  });
  const anchoredProps = zoomedViewport.panByPosition(anchor, pixel);
  const anchoredViewport = new GlobeViewport({
    width: 800,
    height: 600,
    latitude: anchoredProps.latitude,
    longitude: anchoredProps.longitude,
    zoom: 2
  });
  const projectedAnchor = anchoredViewport.project(anchor);

  expect(Math.abs(projectedAnchor[0] - pixel[0]), 'anchor x remains stable').toBeLessThan(4);
  expect(Math.abs(projectedAnchor[1] - pixel[1]), 'anchor y remains stable').toBeLessThan(4);
});

test('GlobeViewport#panByPosition ignores anchors far outside the globe', () => {
  const viewport = new GlobeViewport({
    width: 800,
    height: 600,
    latitude: 0,
    longitude: 0,
    zoom: 1
  });
  const anchoredProps = viewport.panByPosition(viewport.unproject([0, 0]), [0, 0]);

  expect(anchoredProps.longitude, 'off-globe anchor preserves longitude').toBe(viewport.longitude);
  expect(anchoredProps.latitude, 'off-globe anchor preserves latitude').toBe(viewport.latitude);
});

test('GlobeViewport#panByPosition uses the shortest wrapped longitude delta', () => {
  const pixel = [500, 300];
  const startViewport = new GlobeViewport({
    width: 800,
    height: 600,
    latitude: 10,
    longitude: 170,
    zoom: 1
  });
  const anchor = startViewport.unproject(pixel);
  const zoomedViewport = new GlobeViewport({
    width: 800,
    height: 600,
    latitude: 10,
    longitude: 170,
    zoom: 2
  });

  const anchoredProps = zoomedViewport.panByPosition(anchor, pixel);
  const wrappedAnchorProps = zoomedViewport.panByPosition([anchor[0] + 360, anchor[1]], pixel);

  expect(wrappedAnchorProps.longitude, 'equivalent longitudes produce the same camera').toBeCloseTo(
    anchoredProps.longitude
  );
  expect(
    Math.abs((anchoredProps.longitude as number) - zoomedViewport.longitude),
    'camera follows the short path across the antimeridian'
  ).toBeLessThan(180);
});

test('GlobeViewport#getBounds', () => {
  for (const testCase of TEST_VIEWPORTS) {
    const bounds = new GlobeViewport(testCase).getBounds();

    expect(bounds[0] < testCase.longitude && bounds[2] > testCase.longitude).toBeTruthy();
  }
});

test('GlobeViewport exposes a local geocentric CRS while preserving its sphere', () => {
  const viewport = new GlobeViewport();
  const crs = viewport.crs!;
  expect(crs.coordinateFrame).toBe('geocentric');
  expect(crs.ellipsoid).toEqual({semiMajorAxis: 6370972, semiMinorAxis: 6370972});
  for (const source of [
    [0, 0, 100],
    [12, 60, 123],
    [-122, -40, 0]
  ]) {
    const target = crs.converter.WGS84.from(source);
    const common = viewport.projectPosition(source);
    const scale = 256 / crs.ellipsoid.semiMajorAxis;
    // Standard XYZ becomes the viewport's existing [Y, -X, Z] orientation.
    expect(common[0]).toBeCloseTo(target[1] * scale, 10);
    expect(common[1]).toBeCloseTo(-target[0] * scale, 10);
    expect(common[2]).toBeCloseTo(target[2] * scale, 10);
    const restored = crs.converter.WGS84.to(target);
    expect(restored[0]).toBeCloseTo(source[0], 8);
    expect(restored[1]).toBeCloseTo(source[1], 8);
    expect(restored[2]).toBeCloseTo(source[2], 5);
    const output = new Float64Array(3);
    expect(crs.converter.WGS84.from(source, output)).toBe(output);
    expect(Array.from(output)).toEqual(target);
  }
});

test('GlobeView#view state accepts pitch, bearing, and maxPitch', () => {
  // Keep this object typed to check the public view state fields.
  const viewState: GlobeViewState = {
    longitude: 0,
    latitude: 0,
    zoom: 1,
    pitch: 30,
    bearing: 10,
    maxPitch: 45
  };
  const viewport = new GlobeView({id: 'globe'}).makeViewport({width: 100, height: 100, viewState});
  assert.instanceOf(viewport, GlobeViewport);
  expect(viewport.pitch).toBe(30);
  expect(viewport.bearing).toBe(10);
});

// Regression for #11334: high-altitude data (e.g. geostationary orbits) clipped by far plane.
test('GlobeViewport#maximumElevation keeps high-altitude points inside the far plane', () => {
  const options = {width: 800, height: 600, longitude: 0, latitude: 0, zoom: 0};
  const geoPoint = [135, 0, 35786000];
  const antipodePoint = [180, 0, 35786000];
  const baseline = new GlobeViewport(options);
  const extended = new GlobeView({maximumElevation: 35786000}).makeViewport({
    width: options.width,
    height: options.height,
    viewState: options
  })!;

  expect(baseline.project(geoPoint)[2]).toBeGreaterThan(1);
  expect(extended.project([90, 0, 35786000])[2]).toBeLessThan(1);
  expect(extended.project(geoPoint)[2]).toBeLessThan(1);
  expect(extended.project(antipodePoint)[2]).toBeLessThan(1);
  expect(extended.project(geoPoint).slice(0, 2)).toEqual(baseline.project(geoPoint).slice(0, 2));
  expect(extended.cameraPosition).toEqual(baseline.cameraPosition);
  expect(extended.viewMatrix).toEqual(baseline.viewMatrix);

  const pitched = new GlobeViewport({...options, pitch: 45, zoom: 2, maximumElevation: 35786000});
  expect(pitched.project(geoPoint)[2]).toBeLessThan(1);

  const elevatedTarget = new GlobeViewport({
    ...options,
    position: [0, 0, 35786000],
    maximumElevation: 35786000
  });
  expect(elevatedTarget.project(antipodePoint)[2]).toBeLessThan(1);
});

test('GlobeViewport#maximumElevation preserves defaults and explicit farZ overrides', () => {
  const options = {width: 800, height: 600, longitude: 0, latitude: 0, zoom: 0};
  const baseline = new GlobeViewport(options);

  for (const maximumElevation of [0, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(new GlobeViewport({...options, maximumElevation}).projectionMatrix).toEqual(
      baseline.projectionMatrix
    );
  }

  expect(
    new GlobeViewport({...options, farZ: 4, maximumElevation: 35786000}).projectionMatrix
  ).toEqual(new GlobeViewport({...options, farZ: 4}).projectionMatrix);
});
