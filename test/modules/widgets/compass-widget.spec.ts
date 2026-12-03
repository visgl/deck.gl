// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, test, expect, vi} from 'vitest';
import {type MapViewState} from '@deck.gl/core';
import {CompassWidget} from '@deck.gl/widgets';
import {WidgetTester} from './common';

let testInstance: WidgetTester<any> | undefined;

afterEach(() => {
  testInstance?.destroy();
  testInstance = undefined;
});

test('CompassWidget', async () => {
  let viewState: MapViewState = {
    longitude: 0,
    latitude: 0,
    zoom: 1,
    bearing: -120,
    pitch: 45
  };
  const onReset = vi.fn();
  testInstance = new WidgetTester({
    initialViewState: viewState,
    onViewStateChange: (evt: any) => {
      viewState = evt.viewState;
    },
    widgets: [new CompassWidget({id: 'compass', onReset})]
  });

  await testInstance.idle();
  testInstance.click('.deck-widget-button button');
  expect(onReset).toHaveBeenCalledWith({
    viewId: 'default-view',
    bearing: 0,
    pitch: 45
  });
  expect(viewState.bearing).toBe(0);

  await testInstance.idle();
  testInstance.click('.deck-widget-button button');
  expect(onReset).toHaveBeenCalledWith({
    viewId: 'default-view',
    bearing: 0,
    pitch: 0
  });
  expect(viewState.pitch).toBe(0);
});

test('CompassWidget - cleans up mount function tooltip content when removed while shown', async () => {
  const log: string[] = [];
  const tooltip = (container: HTMLElement) => {
    container.textContent = 'North';
    log.push('mount');
    return () => log.push('cleanup');
  };
  testInstance = new WidgetTester({widgets: [new CompassWidget({id: 'compass', tooltip})]});
  await testInstance.idle();

  const trigger = testInstance.findElements('.deck-widget-tooltip-trigger')[0];
  trigger.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();
  expect(testInstance.findElements('.deck-widget-tooltip')[0]?.textContent).toBe('North');
  expect(log).toEqual(['mount']);

  testInstance.setProps({widgets: []});
  await testInstance.idle();
  expect(log, 'removing the widget runs the content cleanup').toEqual(['mount', 'cleanup']);
  expect(testInstance.findElements('.deck-widget-compass').length).toBe(0);
});

test('CompassWidget - string tooltip', async () => {
  testInstance = new WidgetTester({
    widgets: [new CompassWidget({id: 'compass', tooltip: 'Due north'})]
  });
  await testInstance.idle();
  testInstance
    .findElements('.deck-widget-tooltip-trigger')[0]
    .dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();
  expect(testInstance.findElements('.deck-widget-tooltip')[0]?.textContent).toBe('Due north');
});
