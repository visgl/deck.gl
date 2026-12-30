// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Counts how often an overlaid Deck draws per browser frame, on real Mapbox and MapLibre maps.

import {expect, test} from 'vitest';
import {ScatterplotLayer} from '@deck.gl/layers';
import {MapboxOverlay} from '@deck.gl/mapbox';
import {MapLibreOverlay} from '@deck.gl/maplibre';
import mapboxgl from 'mapbox-gl';
import {Map as MapLibreMap} from 'maplibre-gl-v6-22';
import {Fixture, VIEW_STATE} from '../canvas-sizing/harness';

/** Frames counted in each case. */
const FRAME_COUNT = 20;
/** Frames in which a map may start or stop moving, so the two canvases can draw separately. */
const TOLERANCE = 2;

/** How the camera moves in a case. In `repaint`, the map draws each frame with a still camera. */
const MOTIONS = ['still', 'repaint', 'jumpTo', 'easeTo', 'drag', 'held drag'] as const;

/** Waits for the next animation frame. */
function nextFrame(): Promise<number> {
  return new Promise(resolve => requestAnimationFrame(resolve));
}

/** A layer that looks different in each frame. */
function createAnimatedLayer(frame: number): ScatterplotLayer {
  return new ScatterplotLayer({
    id: 'animated',
    data: [0],
    getPosition: [VIEW_STATE.longitude, VIEW_STATE.latitude],
    getRadius: 100,
    opacity: 0.5 + frame / 100
  });
}

for (const integration of ['mapbox-overlaid', 'maplibre-overlaid'] as const) {
  for (const motion of MOTIONS) {
    for (const animated of [false, true]) {
      const layers = animated ? 'animated' : 'static';
      test(`${integration} draws once per frame: ${motion} camera, ${layers} layers`, async () => {
        const fixture = new Fixture({integration});
        try {
          await fixture.create();
          const map = fixture.map!;
          const deck = fixture.getDeck()! as any;
          const target = map.getCanvasContainer();
          const {left, top} = target.getBoundingClientRect();
          const dispatchMouse = (element: EventTarget, type: string, x: number) =>
            element.dispatchEvent(
              new MouseEvent(type, {
                clientX: left + x,
                clientY: top + 100,
                buttons: type === 'mouseup' ? 0 : 1,
                bubbles: true
              })
            );

          if (motion.endsWith('drag')) {
            dispatchMouse(target, 'mousedown', 100);
            dispatchMouse(document, 'mousemove', 110);
          } else if (motion === 'easeTo') {
            map.easeTo({bearing: 60, duration: 10000});
          }
          for (let i = 0; i < 5; i++) await nextFrame();

          let drawCount = 0;
          const drawLayers = deck._drawLayers;
          deck._drawLayers = (...args: unknown[]) => {
            drawCount++;
            return drawLayers.apply(deck, args);
          };
          // Deck's camera when the browser shows the frame has to be the one the map drew.
          let mapCenter = map.getCenter().lng;
          let mapBearing = map.getBearing();
          map.on('render', () => {
            mapCenter = map.getCenter().lng;
            mapBearing = map.getBearing();
          });

          for (let frame = 1; frame <= FRAME_COUNT; frame++) {
            if (motion === 'jumpTo') map.jumpTo({bearing: frame});
            if (motion === 'repaint') map.triggerRepaint();
            if (motion === 'drag') dispatchMouse(document, 'mousemove', 110 + frame);
            if (animated) fixture.overlay!.setProps({layers: [createAnimatedLayer(frame)]});
            await nextFrame();
            const [viewport] = deck.getViewports();
            expect(viewport.longitude).toBeCloseTo(mapCenter, 6);
            expect(viewport.bearing).toBeCloseTo(mapBearing, 6);
          }

          const isMoving = motion !== 'still' && motion !== 'held drag';
          const expectedCount = isMoving || animated ? FRAME_COUNT : 0;
          expect(Math.abs(drawCount - expectedCount)).toBeLessThanOrEqual(TOLERANCE);
          dispatchMouse(document, 'mouseup', 110);
        } finally {
          fixture.destroy();
        }
      });
    }
  }
}

for (const integration of ['mapbox-overlaid', 'maplibre-overlaid'] as const) {
  test(`${integration} moves a spring transition one step per frame of a moving map`, async () => {
    const fixture = new Fixture({integration});
    let stepCount = 0;
    /** Creates a layer whose radius springs to a new value. */
    const createSpringLayer = (radiusScale: number) =>
      new ScatterplotLayer({
        id: 'spring',
        data: [0],
        getPosition: [VIEW_STATE.longitude, VIEW_STATE.latitude],
        radiusScale,
        transitions: {
          radiusScale: {type: 'spring', stiffness: 0.01, onUpdate: () => stepCount++}
        } as any
      });
    try {
      await fixture.create();
      fixture.overlay!.setProps({layers: [createSpringLayer(1)]});
      fixture.map!.easeTo({bearing: 60, duration: 10000});
      for (let i = 0; i < 5; i++) await nextFrame();

      fixture.overlay!.setProps({layers: [createSpringLayer(100)]});
      for (let i = 0; i < FRAME_COUNT; i++) await nextFrame();
      expect(Math.abs(stepCount - FRAME_COUNT)).toBeLessThanOrEqual(TOLERANCE);
    } finally {
      fixture.destroy();
    }
  });
}

for (const [name, MapClass, OverlayClass] of [
  ['MapboxOverlay', mapboxgl.Map, MapboxOverlay],
  ['MapLibreOverlay', MapLibreMap, MapLibreOverlay]
] as any[]) {
  test(`${name} can draw the map from inside a layer update`, async () => {
    const container = document.createElement('div');
    Object.assign(container.style, {width: '400px', height: '300px'});
    document.body.append(container);
    const map = new MapClass({
      container,
      center: [0, 0],
      zoom: 3,
      testMode: true,
      style: {version: 8, sources: {}, layers: []}
    });
    let updateCount = 0;
    /** Draws the map when it updates, as an app can do in a callback such as `onViewportLoad`. */
    class RedrawingLayer extends ScatterplotLayer {
      static layerName = 'RedrawingLayer';
      shouldUpdateState() {
        return true;
      }
      updateState(params: any) {
        super.updateState(params);
        // The limit ends the test if each update starts another
        if (map.loaded() && ++updateCount < 50) map._render();
      }
    }
    const overlay = new OverlayClass({layers: [new RedrawingLayer({id: 'redrawing', data: []})]});
    try {
      map.addControl(overlay);
      await expect.poll(() => overlay._deck.isInitialized && map.loaded()).toBe(true);
      await nextFrame();
      updateCount = 0;
      map.jumpTo({bearing: 20});
      for (let i = 0; i < 5; i++) await nextFrame();
      expect(updateCount).toBeGreaterThan(0);
      expect(updateCount, 'does not start another update').toBeLessThan(15);
    } finally {
      map.remove();
      container.remove();
    }
  });

  // Without a style, a map moves its camera but never renders
  for (const [change, updateCount, moves] of [
    ['one layer update', 1, false],
    ['an update in each frame', FRAME_COUNT, false],
    ['an update and a camera move in each frame', FRAME_COUNT, true]
  ] as const) {
    test(`${name} draws ${change} over a map that moved but does not draw`, async () => {
      const container = document.createElement('div');
      Object.assign(container.style, {width: '400px', height: '300px'});
      document.body.append(container);
      const map = new MapClass({container, center: [0, 0], zoom: 3, testMode: true});
      const overlay = new OverlayClass({layers: []});
      try {
        map.addControl(overlay);
        await expect.poll(() => overlay._deck.isInitialized).toBe(true);
        await nextFrame();
        let drawCount = 0;
        let drawnOpacity = 0;
        const drawLayers = overlay._deck._drawLayers;
        overlay._deck._drawLayers = (...args: unknown[]) => {
          drawCount++;
          drawnOpacity = overlay._deck.layerManager.getLayers()[0].props.opacity;
          return drawLayers.apply(overlay._deck, args);
        };
        map.jumpTo({bearing: 20});
        for (let frame = 1; frame <= updateCount; frame++) {
          if (moves) map.jumpTo({bearing: 20 + frame});
          overlay.setProps({layers: [createAnimatedLayer(frame)]});
          await nextFrame();
        }
        for (let i = 0; i < 5; i++) await nextFrame();

        expect(drawnOpacity, 'draws the last update').toBe(
          createAnimatedLayer(updateCount).props.opacity
        );
        expect(Math.abs(drawCount - updateCount)).toBeLessThanOrEqual(TOLERANCE);
      } finally {
        map.remove();
        container.remove();
      }
    });
  }
}
