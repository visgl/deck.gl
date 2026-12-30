// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {device} from '@deck.gl/test-utils/vitest';
import type {MapMouseEvent, MapTouchEvent} from 'maplibre-gl-v6-22';
import {expect, onTestFinished, test, vi} from 'vitest';
import {cdp, userEvent} from 'vitest/browser';
import {Fixture, type Integration, settle} from '../modules/canvas-sizing/harness';
import 'mapbox-gl/dist/mapbox-gl.css';
import 'maplibre-gl-v6-22/dist/maplibre-gl.css';

/** Both overlays use WebGL in these fixtures. */
const webglTest = device.type === 'webgl' ? test : test.skip;

/** Start each test on a fresh map so a previous pan cannot move the marker away. */
async function createOverlay(integration: Integration) {
  const fixture = new Fixture({integration});
  onTestFinished(() => fixture.destroy());
  await fixture.create();

  const map = fixture.map!;
  const overlay = fixture.overlay!;
  const onDragStart = vi.fn().mockReturnValue(true);
  const onDrag = vi.fn();
  const onDragEnd = vi.fn();
  const onDeckDragStart = vi.fn();
  const onInteractionStateChange = vi.fn();
  overlay.setProps({
    layers: [fixture.createLayers()[0].clone({onDragStart, onDrag, onDragEnd})],
    onDragStart: onDeckDragStart,
    onInteractionStateChange
  });
  await fixture.waitForDeck();

  const canvas = map.getCanvas();
  const center = {x: canvas.clientWidth / 2, y: canvas.clientHeight / 2};
  expect(overlay.pickObject(center)?.object).toBe(fixture.markers[0]);

  /** Send both pointer and mouse events to the map canvas with Playwright. */
  async function drag(y = center.y): Promise<void> {
    await userEvent.dragAndDrop(canvas, canvas, {
      sourcePosition: {x: center.x, y},
      targetPosition: {x: center.x + 60, y},
      steps: 6
    });
    // The map applies drag deltas on its next render.
    await settle(2);
    expect(fixture.errors).toEqual([]);
  }

  /** Chromium sends both the map's touch events and Deck's pointer events. */
  async function touchDrag(y = center.y, pinch = false): Promise<void> {
    // The DevTools protocol needs coordinates in the outer frame.
    const frame = window.frameElement!.getBoundingClientRect();
    const bounds = canvas.getBoundingClientRect();
    const scale = frame.width / window.innerWidth;
    /** Offset the contact horizontally from the map center. */
    const point = (dx: number) => ({
      x: frame.left + (bounds.left + center.x + dx) * scale,
      y: frame.top + (bounds.top + y) * scale
    });
    const session = cdp();
    await session.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [point(0)]});
    try {
      if (pinch) {
        // The midpoint of the two contacts still picks the six-pixel marker.
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [point(0), point(8)]
        });
      }
      for (const dx of [15, 30, 45, 60]) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: pinch ? [point(-dx), point(8 + dx)] : [point(dx)]
        });
      }
    } finally {
      await session.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    }
    await settle(2);
    expect(fixture.errors).toEqual([]);
  }

  return {
    map,
    overlay,
    drag,
    touchDrag,
    marker: fixture.markers[0],
    layer: {onDragStart, onDrag, onDragEnd},
    onDeckDragStart,
    onInteractionStateChange
  };
}

for (const provider of ['mapbox', 'maplibre'] as const) {
  for (const mode of ['overlaid', 'interleaved'] as const) {
    webglTest.each([true, false])(
      `${provider} ${mode} layer drag with dragPan: %s (#11713)`,
      async dragPan => {
        const {map, drag, marker, layer, onDeckDragStart, onInteractionStateChange} =
          await createOverlay(`${provider}-${mode}`);
        const {onDragStart, onDrag, onDragEnd} = layer;
        if (!dragPan) {
          map.dragPan.disable();
        }
        const start = map.getCenter().lng;
        await drag();

        // Only overlaid mode depends on the map's own drag events.
        const receivesDrag = dragPan || mode === 'interleaved';
        expect(onDragStart).toHaveBeenCalledTimes(receivesDrag ? 1 : 0);
        expect(onDrag.mock.calls.length > 0).toBe(receivesDrag);
        expect(onDragEnd).toHaveBeenCalledTimes(receivesDrag ? 1 : 0);
        for (const callback of [onDragStart, onDrag, onDragEnd]) {
          for (const [info] of callback.mock.calls) {
            expect(info.object).toBe(marker);
          }
        }

        // Handling onDragStart stops propagation within Deck. The map owns panning.
        expect(onDeckDragStart).not.toHaveBeenCalled();
        expect(onInteractionStateChange).not.toHaveBeenCalled();
        expect(map.dragPan.isEnabled()).toBe(dragPan);
        if (dragPan) {
          expect(map.getCenter().lng).toBeLessThan(start);
        } else {
          expect(map.getCenter().lng).toBeCloseTo(start, 6);
        }
      }
    );
  }

  webglTest.each(['mouse', 'touch', 'pinch'])(
    `${provider} interleaved marker example with %s`,
    async input => {
      const {map, overlay, drag, touchDrag, layer} = await createOverlay(`${provider}-interleaved`);
      /** Use the same press check as the interactivity guide. */
      function preventMarkerPan(event: MapMouseEvent | MapTouchEvent) {
        if (event.type === 'touchstart') {
          if (event.points.length !== 1) return;
        } else if (event.type === 'mousedown') {
          const {button, ctrlKey, shiftKey} = event.originalEvent;
          if (button !== 0 || ctrlKey || shiftKey) return;
        }

        const {x, y} = event.point;
        if (overlay.pickObject({x, y, layerIds: ['markers']})) {
          event.preventDefault();
        }
      }
      map.on('mousedown', preventMarkerPan);
      map.on('touchstart', preventMarkerPan);

      if (input === 'pinch') {
        const zoom = map.getZoom();
        await touchDrag(undefined, true);
        expect(map.getZoom()).toBeGreaterThan(zoom);
        return;
      }

      const move = input === 'touch' ? touchDrag : drag;
      const start = map.getCenter().lng;
      await move();
      expect(layer.onDrag).toHaveBeenCalled();
      expect(map.getCenter().lng).toBeCloseTo(start, 6);

      layer.onDrag.mockClear();
      await move(map.getCanvas().clientHeight / 4);
      expect(layer.onDrag).not.toHaveBeenCalled();
      expect(map.getCenter().lng).toBeLessThan(start);
    }
  );
}
