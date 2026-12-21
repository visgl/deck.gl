// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {ScatterplotLayer} from '@deck.gl/layers';
import {MapboxOverlay} from '@deck.gl/mapbox';
import {MapLibreOverlay} from '@deck.gl/maplibre';
import {device} from '@deck.gl/test-utils';
import mapboxgl from 'mapbox-gl';
import {type IControl, Map as MapLibreMap} from 'maplibre-gl-v5';
import {expect, test, vi} from 'vitest';
import 'mapbox-gl/dist/mapbox-gl.css';
import 'maplibre-gl-v5/dist/maplibre-gl.css';

const webglTest = device.type === 'webgl' ? test : test.skip;

/** Dispatch the pointer events Deck sees and the matching mouse events the map sees. */
function drag(canvas: HTMLCanvasElement, startX = 200, end: 'up' | 'cancel' = 'up') {
  const {left, top} = canvas.getBoundingClientRect();
  for (const [type, dx] of [
    ['down', 0],
    ['move', 20],
    ['move', 60],
    [end, 60]
  ] as const) {
    const options = {
      clientX: left + startX + dx,
      clientY: top + 150,
      buttons: type === end ? 0 : 1,
      bubbles: true,
      cancelable: true
    };
    canvas.dispatchEvent(
      new PointerEvent('pointer' + type, {
        ...options,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true
      })
    );
    canvas.dispatchEvent(new MouseEvent(type === 'cancel' ? 'mouseup' : 'mouse' + type, options));
  }
}

for (const library of ['MapLibre', 'Mapbox']) {
  for (const interleaved of [false, true]) {
    webglTest(`${library} layer drag, interleaved: ${interleaved}`, async () => {
      const container = document.createElement('div');
      Object.assign(container.style, {width: '400px', height: '300px'});
      document.body.append(container);
      const options = {
        container,
        style: {version: 8 as const, sources: {}, layers: []},
        zoom: 2,
        attributionControl: false as const
      };
      const map =
        library === 'Mapbox'
          ? new mapboxgl.Map({...options, testMode: true})
          : new MapLibreMap(options);
      try {
        await expect.poll(() => map.loaded()).toBe(true);
        const point = {position: [0, 0] as [number, number]};
        const onClick = vi.fn();
        const onDragStart = vi.fn(() => true);
        const onDrag = vi.fn();
        const onDragEnd = vi.fn();
        const layer = new ScatterplotLayer({
          id: 'point',
          data: [point],
          pickable: true,
          radiusUnits: 'pixels',
          getRadius: 12,
          onClick,
          onDragStart,
          onDrag,
          onDragEnd
        });
        const rootDragStart = vi.fn();
        const props = {interleaved, layers: [layer], onDragStart: rootDragStart};
        let overlay: MapboxOverlay | MapLibreOverlay;
        if (map instanceof mapboxgl.Map) {
          overlay = new MapboxOverlay(props);
          map.addControl(overlay);
        } else {
          overlay = new MapLibreOverlay(props);
          // The overlay compiles against v6, but this regression was reported on v5.
          map.addControl(overlay as unknown as IControl);
        }
        await expect.poll(() => overlay.pickObject({x: 200, y: 150})?.object).toBe(point);

        // A double click must reach the layer even without a Deck controller.
        const canvas = map.getCanvas();
        const {left, top} = canvas.getBoundingClientRect();
        for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup']) {
          canvas.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 1,
              pointerType: 'mouse',
              buttons: type === 'pointerdown' ? 1 : 0,
              clientX: left + 200,
              clientY: top + 150,
              bubbles: true
            })
          );
        }
        await expect.poll(() => onClick.mock.calls.length).toBe(1);
        expect(onClick.mock.calls[0][1]).toMatchObject({type: 'dblclick', tapCount: 2});

        const inertia = {deceleration: 1200};
        map.dragPan.enable(inertia);
        for (const enabled of [true, false]) {
          if (!enabled) {
            map.dragPan.disable();
          }
          drag(map.getCanvas());
          await new Promise(resolve => requestAnimationFrame(resolve));
          expect(onDragStart).toHaveBeenCalledTimes(1);
          expect(onDrag).toHaveBeenCalledTimes(1);
          expect(onDrag.mock.calls[0][0].object).toBe(point);
          expect(onDragEnd).toHaveBeenCalledTimes(1);
          expect(map.getCenter().lng).toBeCloseTo(0);
          expect(map.dragPan.isEnabled()).toBe(enabled);
          if (enabled) {
            expect(map.dragPan).toHaveProperty('_inertiaOptions', inertia);
          }
          onDragStart.mockClear();
          onDrag.mockClear();
          onDragEnd.mockClear();
        }

        map.dragPan.enable();
        drag(map.getCanvas(), 200, 'cancel');
        expect(map.dragPan.isEnabled()).toBe(true);
        expect(rootDragStart).not.toHaveBeenCalled();
        onDragStart.mockClear();

        // All moves and the release happen before the asynchronous pick can resolve.
        overlay.setProps({pickAsync: 'async'});
        drag(canvas);
        await expect.poll(() => onDragStart.mock.calls.length).toBe(1);
        await new Promise(resolve => requestAnimationFrame(resolve));
        expect(map.getCenter().lng).toBeCloseTo(0);
        expect(map.dragPan.isEnabled()).toBe(true);
        onDragStart.mockClear();

        // An unclaimed gesture still reaches the map and the Deck callback.
        drag(map.getCanvas(), 80);
        await expect.poll(() => map.getCenter().lng).not.toBeCloseTo(0);
        expect(onDragStart).not.toHaveBeenCalled();
        expect(rootDragStart).toHaveBeenCalledTimes(1);
        map.stop();
        map.setCenter([0, 0]);
        await expect.poll(() => overlay.pickObject({x: 200, y: 150})?.object).toBe(point);
        onDragStart.mockReturnValue(false);
        drag(map.getCanvas());
        await expect.poll(() => map.getCenter().lng).not.toBeCloseTo(0);
        expect(onDragStart).toHaveBeenCalledTimes(1);
        expect(rootDragStart).toHaveBeenCalledTimes(2);
      } finally {
        map.remove();
        container.remove();
      }
    });
  }
}
