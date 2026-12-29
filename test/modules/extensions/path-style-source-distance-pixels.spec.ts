// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, beforeEach, describe, expect, test} from 'vitest';
import {Deck, MapView, OrthographicView, type Layer, type View} from '@deck.gl/core';
import {PathStyleExtension} from '@deck.gl/extensions';
import {TripsLayer} from '@deck.gl/geo-layers';
import {PathLayer} from '@deck.gl/layers';
import {luma, type Device} from '@luma.gl/core';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {webgpuAdapter} from '@luma.gl/core/webgpu';

const SIZE = 512;
const EXTENSION = new PathStyleExtension({dashMode: 'path', _dashSourceDistance: true});

let deck: Deck<any> | undefined;
let device: Device | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  deck?.finalize();
  device?.destroy();
  container?.remove();
  deck = device = container = undefined;
});

/** Draws one layer and returns the red channel at a pixel, from the top left corner. */
async function drawLayer(
  type: 'webgl' | 'webgpu',
  layer: Layer,
  view: View,
  viewState: object
): Promise<(x: number, y: number) => number> {
  container = document.body.appendChild(document.createElement('div'));
  container.style.cssText = `width: ${SIZE}px; height: ${SIZE}px`;
  device = await luma.createDevice({
    type,
    adapters: [webgl2Adapter, webgpuAdapter],
    createCanvasContext: {container, width: SIZE, height: SIZE, useDevicePixels: false}
  });
  const image = await new Promise<Blob>((resolve, reject) => {
    let isCaptured = false;
    deck = new Deck({
      device,
      parent: container,
      width: SIZE,
      height: SIZE,
      useDevicePixels: false,
      _animate: true,
      views: view,
      viewState,
      layers: [layer],
      onError: reject,
      onAfterRender: () => {
        const isPending =
          type === 'webgpu' && layer.getModels().some(model => model.pipeline.isPending);
        if (isCaptured || !layer.isLoaded || isPending) {
          return;
        }
        isCaptured = true;
        device!.submit();
        container!.querySelector('canvas')!.toBlob(blob => blob && resolve(blob));
      }
    });
  });
  const bitmap = await createImageBitmap(image);
  const context = new OffscreenCanvas(SIZE, SIZE).getContext('2d')!;
  context.drawImage(bitmap, 0, 0, SIZE, SIZE);
  const {data} = context.getImageData(0, 0, SIZE, SIZE);
  return (x, y) => data[(Math.round(y) * SIZE + Math.round(x)) * 4];
}

describe.each(['webgl', 'webgpu'] as const)('%s', type => {
  beforeEach(async context => {
    if (type === 'webgpu' && !(await getWebGPUTestDevice())) context.skip();
  });

  test.each([false, true])(
    'PathStyleExtension#source distances give the phase, dashJustified: %s',
    async dashJustified => {
      const view = new MapView({id: 'map'});
      const viewState = {longitude: 0, latitude: 10.5, zoom: 7};
      // Each path starts with a new period of 100 km. Rounding must not move one end to the period before.
      const data = Array.from({length: 60}, (_, i) => ({
        longitude: (i - 29.5) * 0.045,
        // The end is midway between two period counts, so all shader stages must use the same one.
        start: dashJustified ? (i + 2.5) * 100000 - 111195 : (i + 1) * 100000
      }));
      const readPixel = await drawLayer(
        type,
        new PathLayer({
          id: 'dashes',
          data,
          getPath: d => [
            [d.longitude, 10],
            [d.longitude, 11]
          ],
          _getDashSourceDistances: (d: any) => [d.start, d.start + 111195],
          getDashArray: [50000, 50000],
          dashUnits: 'meters',
          dashJustified,
          widthUnits: 'pixels',
          getWidth: 6,
          getColor: [255, 255, 255],
          extensions: [EXTENSION]
        } as any),
        view,
        viewState
      );
      const viewport = view.makeViewport({width: SIZE, height: SIZE, viewState})!;
      const wrongPaths = data.filter(({longitude, start}) => {
        const end = start + 111195;
        const count = Math.floor(end / 100000);
        const periods = dashJustified ? [end / count, end / (count + 1)] : [100000];
        const [x, y0] = viewport.project([longitude, 10]);
        const [, y1] = viewport.project([longitude, 11]);
        return !periods.some(period =>
          Array.from({length: 45}, (_, i) => 0.06 + i * 0.02).every(ratio => {
            const phase = (start + ratio * 111195 + (dashJustified ? 25000 : 0)) % period;
            // The ends of a dash are not sharp.
            const isNearEnd = [0, 50000, period].some(edge => Math.abs(phase - edge) < 3000);
            const isDrawn = readPixel(x, y0 + (y1 - y0) * ratio) > 128;
            return isNearEnd || isDrawn === phase < 50000;
          })
        );
      });
      expect(wrongPaths.map(({start}) => start)).toEqual([]);
    }
  );

  test('PathStyleExtension#a period of 40 micrometers keeps its phase', async () => {
    const zoom = 22;
    const start = 0.00011;
    const readPixel = await drawLayer(
      type,
      new PathLayer({
        id: 'short-dashes',
        data: [
          [
            [-0.00005, 0],
            [0.00005, 0]
          ]
        ],
        coordinateSystem: 'cartesian',
        getPath: d => d,
        _getDashSourceDistances: [start, start + 0.0001],
        getDashArray: [0.00002, 0.00002],
        dashUnits: 'meters',
        widthUnits: 'pixels',
        getWidth: 8,
        getColor: [255, 255, 255],
        extensions: [EXTENSION]
      } as any),
      new OrthographicView({id: 'ortho'}),
      {target: [0, 0, 0], zoom}
    );
    const ratios = [0.05, 0.2, 0.4, 0.6, 0.8, 0.95];
    const isDrawn = ratios.map(
      ratio => readPixel(SIZE / 2 + (ratio - 0.5) * 0.0001 * 2 ** zoom, SIZE / 2) > 128
    );
    expect(isDrawn).toEqual(ratios.map(ratio => (start + ratio * 0.0001) % 0.00004 < 0.00002));
  });

  // On WebGL, TripsLayer and whole-path dashes need more than 16 vertex attributes.
  const webgpuTest = type === 'webgpu' ? test : test.skip;
  webgpuTest('TripsLayer#a segment without source length keeps its time', async () => {
    const readPixel = await drawLayer(
      type,
      new TripsLayer({
        id: 'trip',
        data: [
          {
            path: [
              [-200, 0],
              [200, 0]
            ],
            timestamps: [0, 10],
            distances: [1000, 1000]
          }
        ],
        coordinateSystem: 'cartesian',
        getPath: (d: any) => d.path,
        getTimestamps: (d: any) => d.timestamps,
        _getDashSourceDistances: (d: any) => d.distances,
        getDashArray: [10000, 10],
        dashUnits: 'meters',
        currentTime: 5,
        fadeTrail: false,
        widthUnits: 'pixels',
        getWidth: 8,
        getColor: [255, 255, 255],
        extensions: [EXTENSION]
      } as any),
      new OrthographicView({id: 'ortho'}),
      {target: [0, 0, 0], zoom: 0}
    );
    const isDrawn = [-150, -50, 50, 150].map(x => readPixel(SIZE / 2 + x, SIZE / 2) > 128);
    expect(isDrawn).toEqual([true, true, false, false]);
  });
});
