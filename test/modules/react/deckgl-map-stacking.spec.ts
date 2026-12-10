// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Stacking of react-map-gl Map children and the deck canvas in the legacy `DeckGL`.
import {test, expect, vi} from 'vitest';
import {StrictMode, createElement, createRef, act, type CSSProperties, type RefObject} from 'react';
import {createRoot} from 'react-dom/client';

import {type MapViewState} from '@deck.gl/core';
import DeckGL, {type DeckGLRef} from '@deck.gl/react/legacy';

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

/** View state shared by the tests in this file */
const TEST_VIEW_STATE: MapViewState = {
  latitude: 37.78,
  longitude: -122.45,
  zoom: 12
};

/**
 * Tracks completed draws via the deck instance's onAfterRender prop.
 */
function createRenderTracker(): {
  /** Pass to the DeckGL element under test */
  onAfterRender: () => void;
  /** Wait until deck has completed a draw with this tracker attached */
  waitUntilReady: (ref: RefObject<DeckGLRef | null>) => Promise<void>;
} {
  let drawCount = 0;
  return {
    onAfterRender: () => {
      drawCount++;
    },
    waitUntilReady: async ref => {
      await vi.waitUntil(() => ref.current?.deck?.isInitialized && drawCount > 0);
    }
  };
}

test('DeckGL#stacks react-map-gl Map children around the canvas', async () => {
  const ref = createRef<DeckGLRef>();
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  const box = {position: 'absolute', width: 20, height: 20} as const;
  const MockMap = ({style}: {mapStyle: string; style?: CSSProperties}) =>
    createElement(
      'div',
      {style: {...style, width: '100%', height: '100%'}},
      createElement('div', {id: 'test-basemap', style: {...box, left: 0, top: 0}}),
      createElement('div', {id: 'test-control', style: {...box, left: 40, top: 0, zIndex: 2}})
    );

  const {onAfterRender, waitUntilReady} = createRenderTracker();
  act(() => {
    root.render(
      createElement(
        'div',
        {style: {position: 'relative', width: 200, height: 200}},
        createElement(
          DeckGL,
          {
            initialViewState: TEST_VIEW_STATE,
            ref,
            width: 200,
            height: 200,
            onAfterRender
          },
          createElement(MockMap, {mapStyle: 'https://map/style.json'}),
          createElement('div', {id: 'test-overlay', style: {...box, left: 80, top: 0}})
        )
      )
    );
  });
  await waitUntilReady(ref);
  // Children are positioned on the render that follows deck initialization
  await vi.waitUntil(() => container.querySelector('#test-overlay'));

  const elementAt = (id: string) => {
    const {left, top} = container.querySelector(`#${id}`)!.getBoundingClientRect();
    return document.elementFromPoint(left + 10, top + 10);
  };
  expect(elementAt('test-basemap')?.id, 'map is under the canvas').not.toBe('test-basemap');
  expect(elementAt('test-control')?.id, 'map control is over the canvas').toBe('test-control');
  expect(elementAt('test-overlay')?.id, 'other child is over the canvas').toBe('test-overlay');

  const ownedDevice = ref.current?.deck?.device;
  act(() => root.unmount());
  ownedDevice?.loseDevice();
  ownedDevice?.destroy();
  container.remove();
});

test('DeckGL#shared device canvas stays above a react-map-gl Map', async () => {
  const {luma} = await import('@luma.gl/core');
  const {webgl2Adapter} = await import('@luma.gl/core/webgl');
  const device = await luma.createDevice({
    type: 'webgl',
    adapters: [webgl2Adapter],
    createCanvasContext: {container: document.createElement('div'), width: 8, height: 8}
  });

  const ref = createRef<DeckGLRef>();
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  const MockMap = ({style}: {mapStyle: string; style?: CSSProperties}) =>
    createElement('div', {id: 'test-map', style});

  const {onAfterRender, waitUntilReady} = createRenderTracker();
  act(() => {
    root.render(
      createElement(
        StrictMode,
        null,
        createElement(
          DeckGL,
          {device, initialViewState: TEST_VIEW_STATE, ref, onAfterRender},
          createElement(MockMap, {mapStyle: 'https://map/style.json'})
        )
      )
    );
  });
  await waitUntilReady(ref);
  await vi.waitUntil(() => container.querySelector<HTMLElement>('#test-map'));

  const map = container.querySelector<HTMLElement>('#test-map')!;
  const canvas = device.getDefaultCanvasContext().canvas as HTMLCanvasElement;
  expect(
    map.compareDocumentPosition(canvas) & Node.DOCUMENT_POSITION_FOLLOWING,
    'canvas follows the map in the DOM'
  ).toBeTruthy();
  const wrapperLeft = container
    .querySelector<HTMLElement>('#deckgl-wrapper')!
    .getBoundingClientRect().left;
  expect(canvas.getBoundingClientRect().left, 'canvas is not offset').toBe(wrapperLeft);
  const placeholder = container.querySelector<HTMLElement>('#deckgl-overlay')!;
  expect(placeholder.nextElementSibling, 'canvas takes the place of the placeholder').toBe(canvas);
  expect(placeholder.style.display, 'placeholder is hidden').toBe('none');

  act(() => root.unmount());
  expect(canvas.isConnected, 'canvas is removed on unmount').toBe(false);
  device.loseDevice();
  device.destroy();
  container.remove();
});

test('DeckGL#leaves a shared device canvas that is already in the page', async () => {
  const {luma} = await import('@luma.gl/core');
  const {webgl2Adapter} = await import('@luma.gl/core/webgl');
  const canvasParent = document.createElement('div');
  document.body.append(canvasParent);
  const device = await luma.createDevice({
    type: 'webgl',
    adapters: [webgl2Adapter],
    createCanvasContext: {container: canvasParent, width: 8, height: 8}
  });
  const canvas = device.getDefaultCanvasContext().canvas as HTMLCanvasElement;

  const ref = createRef<DeckGLRef>();
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  const {onAfterRender, waitUntilReady} = createRenderTracker();
  act(() => {
    root.render(
      createElement(DeckGL, {device, initialViewState: TEST_VIEW_STATE, ref, onAfterRender})
    );
  });
  await waitUntilReady(ref);
  expect(canvas.parentElement, 'canvas stays where the app put it').toBe(canvasParent);

  act(() => root.unmount());
  expect(canvas.parentElement, 'canvas is not removed on unmount').toBe(canvasParent);
  device.loseDevice();
  device.destroy();
  container.remove();
  canvasParent.remove();
});
