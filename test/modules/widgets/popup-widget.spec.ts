// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, test, expect, vi} from 'vitest';
import {PopupWidget} from '@deck.gl/widgets';
import {WidgetTester} from './common';

let testInstance: WidgetTester<any> | undefined;

afterEach(() => {
  testInstance?.destroy();
  testInstance = undefined;
});

test('PopupWidget', async () => {
  const onOpenChange = vi.fn();
  testInstance = new WidgetTester({
    initialViewState: {
      longitude: 0,
      latitude: 0,
      zoom: 1
    },
    widgets: [
      new PopupWidget({
        position: [0, 0],
        content: 'Popup contents',
        onOpenChange
      })
    ]
  });

  await testInstance.idle();
  let popupContent = testInstance.findElements('.deck-widget-popup-content')[0] as HTMLDivElement;
  expect(popupContent).toBeTruthy();
  expect(popupContent.textContent).toContain('Popup contents');

  testInstance.click('.deck-widget-popup-close-button');
  await testInstance.idle();

  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(testInstance.findElements('.deck-widget-popup-content')).toHaveLength(0);
});

test('PopupWidget#marker opens popup', async () => {
  const onOpenChange = vi.fn();
  const widget = new PopupWidget({
    position: [0, 0],
    content: 'Opened from marker',
    marker: {text: 'Open popup'},
    defaultIsOpen: false,
    closeOnClickOutside: true,
    onOpenChange
  });
  testInstance = new WidgetTester({
    initialViewState: {
      longitude: 0,
      latitude: 0,
      zoom: 1
    },
    widgets: [widget]
  });

  await testInstance.idle();
  expect(testInstance.findElements('.deck-widget-popup-content')).toHaveLength(0);

  testInstance.click('.deck-widget-popup-marker > div');
  await testInstance.idle();

  expect(onOpenChange).toHaveBeenCalledWith(true);
  const popupContent = testInstance.findElements('.deck-widget-popup-content')[0] as HTMLDivElement;
  expect(popupContent.textContent).toContain('Opened from marker');

  widget.onClick();
  await testInstance.idle();

  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(testInstance.findElements('.deck-widget-popup-content')).toHaveLength(0);
});

test('PopupWidget#content mount function', async () => {
  const log: string[] = [];
  const mount = (label: string) => (container: HTMLElement) => {
    container.append(label);
    log.push(`mount:${label}`);
    return () => log.push(`cleanup:${label}`);
  };
  const first = mount('first');
  const widget = new PopupWidget({position: [0, 0], content: first});
  testInstance = new WidgetTester({
    initialViewState: {longitude: 0, latitude: 0, zoom: 1},
    widgets: [widget]
  });
  await testInstance.idle();
  const text = () => testInstance!.findElements('.deck-widget-popup-content')[0]?.textContent;
  expect(text()).toBe('first');

  widget.updateHTML();
  await testInstance.idle();
  expect(log, 'the same function stays mounted').toEqual(['mount:first']);

  testInstance.setProps({widgets: [new PopupWidget({position: [0, 0], content: mount('second')})]});
  await testInstance.idle();
  expect(text()).toBe('second');
  expect(log).toEqual(['mount:first', 'cleanup:first', 'mount:second']);

  testInstance.click('.deck-widget-popup-close-button');
  await testInstance.idle();
  expect(log.at(-1), 'closing cleans up').toBe('cleanup:second');
});
