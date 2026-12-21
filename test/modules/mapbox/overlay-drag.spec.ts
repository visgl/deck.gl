// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {ScatterplotLayer} from '@deck.gl/layers';
import {MapboxOverlay} from '@deck.gl/mapbox';
import {MapLibreOverlay} from '@deck.gl/maplibre';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import mapboxgl from 'mapbox-gl';
import {type IControl, Map as MapLibreMap} from 'maplibre-gl-v5';
import {expect, test, vi} from 'vitest';
import 'mapbox-gl/dist/mapbox-gl.css';
import 'maplibre-gl-v5/dist/maplibre-gl.css';

const webgpu = import.meta.env.RENDER_TEST_DEVICE === 'webgpu';

/** Dispatch the pointer events Deck sees and the matching mouse events the map sees. */
async function drag(
  canvas: HTMLCanvasElement,
  startX = 200,
  end: 'up' | 'cancel' = 'up',
  afterMove?: (dx: number) => Promise<void>
) {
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
    if (afterMove && type === 'move') {
      await afterMove(dx);
    }
  }
}

for (const library of ['MapLibre', 'Mapbox']) {
  // Interleaved overlays share the host map's WebGL context.
  for (const interleaved of webgpu ? [false] : [false, true]) {
    test(`${library} layer drag, interleaved: ${interleaved}`, async () => {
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
        const props = {
          interleaved,
          layers: [layer],
          onDragStart: rootDragStart,
          deviceProps: webgpu ? {type: 'webgpu' as const, adapters: [webgpuAdapter]} : undefined
        };
        let overlay: MapboxOverlay | MapLibreOverlay;
        if (map instanceof mapboxgl.Map) {
          overlay = new MapboxOverlay(props);
          map.addControl(overlay);
        } else {
          overlay = new MapLibreOverlay(props);
          // The overlay compiles against v6, but this regression was reported on v5.
          map.addControl(overlay as unknown as IControl);
        }
        const pickCenter = async () => {
          const opts = {x: 200, y: 150};
          return webgpu
            ? (await layer.context?.deck?.pickObjectAsync(opts))?.object
            : overlay.pickObject(opts)?.object;
        };
        await expect.poll(pickCenter, {timeout: 5000}).toBe(point);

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
          await drag(map.getCanvas());
          await expect.poll(() => onDragEnd.mock.calls.length).toBe(1);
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
        await drag(map.getCanvas(), 200, 'cancel');
        await expect.poll(() => onDragStart.mock.calls.length).toBe(1);
        expect(map.dragPan.isEnabled()).toBe(true);
        expect(rootDragStart).not.toHaveBeenCalled();
        onDragStart.mockClear();

        // All moves and the release happen before the asynchronous pick can resolve.
        overlay.setProps({pickAsync: 'async'});
        await drag(canvas);
        await expect.poll(() => onDragStart.mock.calls.length).toBe(1);
        await new Promise(resolve => requestAnimationFrame(resolve));
        expect(map.getCenter().lng).toBeCloseTo(0);
        expect(map.dragPan.isEnabled()).toBe(true);
        onDragStart.mockClear();

        if (webgpu) {
          // Finish an empty drag and start another before the first GPU read completes.
          await drag(canvas, 80);
          await drag(canvas);
          await expect.poll(() => rootDragStart.mock.calls.length).toBe(1);
          await expect.poll(() => onDragStart.mock.calls.length).toBe(1);
          expect.soft(map.getCenter().lng, 'superseded drag').toBeCloseTo(0);
          map.setCenter([0, 0]);
          await expect.poll(pickCenter, {timeout: 5000}).toBe(point);
          rootDragStart.mockClear();
          onDragStart.mockClear();

          // The first overlay declines the drag. A second overlay claims the drag.
          const claim = vi.fn(() => true);
          const top = {
            layers: [layer.clone({onDragStart: claim})]
          };
          let remove: () => void;
          let second: MapboxOverlay | MapLibreOverlay;
          if (map instanceof mapboxgl.Map) {
            const control = new MapboxOverlay(top);
            map.addControl(control);
            second = control;
            remove = () => map.removeControl(control);
          } else {
            second = new MapLibreOverlay(top);
            const control = second as unknown as IControl;
            map.addControl(control);
            remove = () => map.removeControl(control);
          }
          try {
            await expect.poll(() => second.pickObject({x: 200, y: 150})?.object).toBe(point);
            onDragStart.mockReturnValue(false);
            await drag(canvas);
            await expect.poll(() => rootDragStart.mock.calls.length).toBe(1);
            expect(claim).toHaveBeenCalledTimes(1);
            expect.soft(map.getCenter().lng, 'stacked claim').toBeCloseTo(0);
            expect(map.dragPan.isEnabled()).toBe(true);

            // Two misses should move the shared camera exactly once.
            await drag(canvas, 80);
            await expect.poll(() => rootDragStart.mock.calls.length).toBe(2);
            await expect.poll(() => map.getCenter().lng).toBeCloseTo(-10.546875);
            map.setCenter([0, 0]);
            await expect.poll(pickCenter, {timeout: 5000}).toBe(point);
          } finally {
            remove();
          }
          rootDragStart.mockClear();
          onDragStart.mockClear();
        }

        // A quick drag on empty space ends before the pick resolves. At zoom 2,
        // a 60 px drag moves the center by 60 * 360 / 2048 degrees.
        await drag(map.getCanvas(), 80);
        await expect.poll(() => map.getCenter().lng).toBeCloseTo(-10.546875);
        expect(onDragStart).not.toHaveBeenCalled();
        expect(rootDragStart).toHaveBeenCalledTimes(1);
        map.stop();
        map.setCenter([0, 0]);
        await expect.poll(pickCenter, {timeout: 5000}).toBe(point);
        // Let the pick resolve mid-drag. A declined gesture must keep moving the map.
        onDragStart.mockReturnValue(false);
        await drag(canvas, 200, 'up', async dx => {
          await expect.poll(() => onDragStart.mock.calls.length).toBe(1);
          // Check before pointerup starts the map's inertia animation.
          await expect.poll(() => map.getCenter().lng).toBeCloseTo((-dx * 360) / 2048);
        });
        expect(onDragStart).toHaveBeenCalledTimes(1);
        expect(rootDragStart).toHaveBeenCalledTimes(2);
      } finally {
        map.remove();
        container.remove();
      }
    });
  }
}
