// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {DirectionalLight, GlobeView, LightingEffect, type GlobeViewport} from '@deck.gl/core';
import {PointCloudLayer} from '@deck.gl/layers';
import {
  AbsoluteGlobeView,
  HEIGHT,
  measureErrors,
  renderFrame,
  scatterplot,
  TOLERANCE,
  VIEW_STATE,
  WIDTH,
  withDeck,
  type Vec3
} from './globe-camera-relative-test-utils';

const CAMERA_RELATIVE_VIEW = new GlobeView({_cameraRelative: true});

test('camera-relative GlobeView: a wrapped longitude has the position of its equivalent', async () => {
  await withDeck(CAMERA_RELATIVE_VIEW, async (deck, read) => {
    await renderFrame(deck, {
      viewState: {...VIEW_STATE, longitude: -0.00001, latitude: 0, zoom: 20}
    });
    const viewport = deck.getViewports()[0] as GlobeViewport;
    for (const longitude of [359.99999, 360.00002, -360.00002]) {
      const positions: Vec3[] = [[longitude, 0, 0]];
      await renderFrame(deck, {layers: [scatterplot(positions, {wrapLongitude: true})]});
      const [error] = measureErrors(read(), viewport, positions);
      expect(error, `${longitude}`).toBeLessThan(TOLERANCE);
    }
  });
});

test('camera-relative GlobeView: points around a pole keep their longitude', async () => {
  await withDeck(CAMERA_RELATIVE_VIEW, async (deck, read) => {
    for (const pole of [90, -90]) {
      await renderFrame(deck, {
        viewState: {...VIEW_STATE, longitude: 0, latitude: pole, zoom: 20},
        layers: []
      });
      const viewport = deck.getViewports()[0] as GlobeViewport;
      const latitude = pole - Math.sign(pole) * 0.000001;
      const positions = [0, 90, 180, -90].map(longitude => [longitude, latitude, 0] as Vec3);
      for (const position of positions) {
        await renderFrame(deck, {layers: [scatterplot([position])]});
        const [error] = measureErrors(read(), viewport, [position]);
        expect(error, `${position}`).toBeLessThan(TOLERANCE);
      }
    }
  });
});

test('camera-relative GlobeView: meter offsets at a pole use the longitude of the origin', async () => {
  await withDeck(CAMERA_RELATIVE_VIEW, async (deck, read) => {
    await renderFrame(deck, {
      viewState: {...VIEW_STATE, longitude: 90, latitude: 89.999995, zoom: 19}
    });
    const viewport = deck.getViewports()[0] as GlobeViewport;
    // East at the pole on longitude 90 is the direction of longitude 180
    const degreesPerMeter = 180 / Math.PI / 6370972;
    await renderFrame(deck, {
      layers: [
        scatterplot([[1, 0, 0]], {
          coordinateSystem: 'meter-offsets',
          coordinateOrigin: [90, 90, 0]
        })
      ]
    });
    const [error] = measureErrors(read(), viewport, [[180, 90 - degreesPerMeter, 0]]);
    expect(error).toBeLessThan(TOLERANCE);
  });
});

test('camera-relative GlobeView: an elevated billboard at high zoom is visible', async () => {
  await withDeck(CAMERA_RELATIVE_VIEW, async (deck, read) => {
    await renderFrame(deck, {
      viewState: {longitude: 0, latitude: 0, zoom: 19, pitch: 60, bearing: 0, position: [0, 0, 500]}
    });
    const viewport = deck.getViewports()[0] as GlobeViewport;
    const positions: Vec3[] = [[0, 0, 500]];
    await renderFrame(deck, {layers: [scatterplot(positions, {billboard: true})]});
    const [error] = measureErrors(read(), viewport, positions);
    expect(error).toBeLessThan(TOLERANCE);
  });
});

test.each([
  {name: 'geographic', position: [0, 0, 0], normal: [0, 0, 1], coordinateSystem: 'lnglat' as const},
  {
    name: 'globe-centered',
    position: [0, -6370972, 0],
    normal: [0, -1, 0],
    coordinateSystem: 'cartesian' as const
  }
])('GlobeView: a $name point cloud keeps its outward normal', async props => {
  // The camera-relative view supports only geographic positions
  const views: GlobeView[] = [new AbsoluteGlobeView()];
  if (props.coordinateSystem === 'lnglat') views.push(CAMERA_RELATIVE_VIEW);
  for (const view of views) {
    await withDeck(view, async (deck, read) => {
      // Light from the camera to the surface at longitude 0 and latitude 0
      const light = new DirectionalLight({
        color: [255, 255, 255],
        intensity: 1,
        direction: [0, 1, 0]
      });
      await renderFrame(deck, {
        viewState: {...VIEW_STATE, longitude: 0, latitude: 0},
        effects: [new LightingEffect({light})],
        layers: [
          new PointCloudLayer({
            id: 'points',
            data: [props.position],
            coordinateSystem: props.coordinateSystem,
            getPosition: d => d,
            getNormal: props.normal as Vec3,
            getColor: [255, 255, 255],
            pointSize: 20,
            material: {ambient: 0, diffuse: 1, shininess: 1, specularColor: [0, 0, 0]}
          })
        ]
      });
      const center = ((HEIGHT / 2) * WIDTH + WIDTH / 2) * 4;
      expect(read()[center]).toBeGreaterThan(200);
    });
  }
});
