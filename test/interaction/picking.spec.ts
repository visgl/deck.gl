// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, beforeAll, afterAll} from 'vitest';
import {commands} from 'vitest/browser';
import {Deck, MapView} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';

/**
 * How long to wait for a picking callback. The first pick builds the picking pipeline, which
 * took 0.4 s on WebGL2 and 1.2 s on WebGPU in headless Chromium, and WebGPU picks asynchronously.
 */
const PICK_TIMEOUT_MS = 5000;

// Event logs
const clickEvents: any[] = [];
const hoverEvents: any[] = [];

// Shared Deck instance
let deck: Deck<any> | null = null;
let container: HTMLDivElement | null = null;

const deckProps = {
  id: 'interaction-test-picking',
  width: 800,
  height: 400,
  style: {position: 'absolute' as const, left: '0px', top: '0px'},
  views: new MapView(),
  initialViewState: {
    longitude: -122,
    latitude: 38,
    zoom: 14,
    pitch: 30,
    bearing: -45
  },
  controller: true,
  useDevicePixels: false,
  debug: true,
  onClick: (info: any, event: any) => clickEvents.push({info, event}),
  onHover: (info: any, event: any) => hoverEvents.push({info, event}),
  layers: [
    new ScatterplotLayer({
      id: 'test-scatterplot',
      data: [{position: [-122, 38]}, {position: [-122.05, 37.99]}],
      getPosition: (d: any) => d.position,
      getRadius: 100,
      getFillColor: [255, 0, 0],
      pickable: true,
      autoHighlight: true
    })
  ]
};

beforeAll(async () => {
  container = document.createElement('div');
  container.style.cssText = 'position: absolute; left: 0; top: 0;';
  document.body.appendChild(container);

  deck = new Deck({...deckProps, container});
  // Wait for deck to initialize
  await new Promise<void>(resolve => {
    deck!.setProps({onLoad: resolve});
  });
});

afterAll(() => {
  if (deck) {
    deck.finalize();
    deck = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
});

function resetEventLogs() {
  clickEvents.length = 0;
  hoverEvents.length = 0;
}

test('Picking hover', async () => {
  resetEventLogs();

  await commands.emulateInput({type: 'mousemove', x: 400, y: 200});

  await expect
    .poll(() => hoverEvents.length, {message: 'onHover is called', timeout: PICK_TIMEOUT_MS})
    .toBe(1);
  expect(hoverEvents[0].info.index, 'object is picked').toBe(0);

  // @ts-expect-error Accessing internal layer state
  const layers = deck!.layerManager.getLayers();
  const uniforms = (layers[0] as any).state.model.shaderInputs.getUniformValues();
  expect(uniforms.picking.highlightedObjectColor, 'autoHighlight parameter is set').toEqual([
    1, 0, 0
  ]);
});

test('Picking click', async () => {
  resetEventLogs();

  await commands.emulateInput({type: 'click', x: 400, y: 200});

  // onClick waits for the double-click window before it fires.
  await expect
    .poll(() => clickEvents.length, {message: 'onClick is called', timeout: PICK_TIMEOUT_MS})
    .toBe(1);
  expect(clickEvents[0].info.index, 'object is picked').toBe(0);
});
