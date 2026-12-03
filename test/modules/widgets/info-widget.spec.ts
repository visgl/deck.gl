// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, test, expect, vi} from 'vitest';
import {InfoWidget} from '@deck.gl/widgets';
import {WidgetTester} from './common';

let testInstance: WidgetTester<any> | undefined;

afterEach(() => {
  testInstance?.destroy();
  testInstance = undefined;
});

test('InfoWidget', async () => {
  const getTooltip = vi.fn().mockReturnValue({
    text: 'Picked feature info',
    className: 'custom-tooltip'
  });
  const widget = new InfoWidget({
    mode: 'click',
    getTooltip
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
  widget.onClick({
    coordinate: [0, 0],
    object: {id: 1}
  } as any);
  await testInstance.idle();

  expect(getTooltip).toHaveBeenCalledWith(
    expect.objectContaining({
      coordinate: [0, 0],
      object: {id: 1}
    }),
    widget
  );

  const popupContent = testInstance.findElements('.deck-widget-popup-content')[0] as HTMLDivElement;
  expect(popupContent).toBeTruthy();
  expect(popupContent.textContent).toContain('Picked feature info');
  expect(popupContent.className).toContain('custom-tooltip');
});

test('InfoWidget#hover mode', async () => {
  const getTooltip = vi.fn().mockReturnValue({
    text: 'Hovered feature info',
    className: 'hover-tooltip'
  });
  const widget = new InfoWidget({
    mode: 'hover',
    getTooltip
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
  widget.onHover({
    coordinate: [0, 0],
    object: {id: 2}
  } as any);
  await testInstance.idle();

  expect(getTooltip).toHaveBeenCalledWith(
    expect.objectContaining({
      coordinate: [0, 0],
      object: {id: 2}
    }),
    widget
  );

  const popupContent = testInstance.findElements('.deck-widget-popup-content')[0] as HTMLDivElement;
  expect(popupContent).toBeTruthy();
  expect(popupContent.textContent).toContain('Hovered feature info');
  expect(popupContent.className).toContain('hover-tooltip');
});

test('InfoWidget#onHover clears tooltip when no object', async () => {
  const getTooltip = vi.fn().mockReturnValue({text: 'Hover info'});
  const widget = new InfoWidget({mode: 'hover', getTooltip});
  testInstance = new WidgetTester({
    initialViewState: {longitude: 0, latitude: 0, zoom: 1},
    widgets: [widget]
  });

  await testInstance.idle();
  widget.onHover({coordinate: [0, 0], object: {id: 1}} as any);
  await testInstance.idle();

  let popupContent = testInstance.findElements('.deck-widget-popup-content')[0];
  expect(popupContent).toBeTruthy();

  getTooltip.mockReturnValue(null);
  widget.onHover({coordinate: [0, 0], object: null} as any);
  await testInstance.idle();

  popupContent = testInstance.findElements('.deck-widget-popup-content')[0];
  expect(popupContent).toBeFalsy();
});

test('InfoWidget#getTooltip', () => {
  const info = {coordinate: [1, 2], object: {id: 1}} as any;

  const widgetWithoutTooltip = new InfoWidget({mode: 'click'});
  expect((widgetWithoutTooltip as any)._getTooltip(info)).toBe(null);

  const getTooltip = vi.fn();
  const widget = new InfoWidget({
    mode: 'click',
    getTooltip
  });

  getTooltip.mockReturnValueOnce(null);
  expect((widget as any)._getTooltip(info)).toBe(null);

  getTooltip.mockReturnValueOnce(undefined);
  expect((widget as any)._getTooltip(info)).toBe(null);

  getTooltip.mockReturnValueOnce('plain text');
  expect((widget as any)._getTooltip(info)).toEqual({
    position: [1, 2],
    text: 'plain text',
    html: '',
    element: null,
    content: null,
    className: '',
    style: {}
  });

  const element = document.createElement('div');
  getTooltip.mockReturnValueOnce({
    text: 'custom text',
    html: '<b>html</b>',
    element,
    className: 'custom-tooltip',
    style: {color: 'red'},
    position: [3, 4]
  });
  expect((widget as any)._getTooltip(info)).toEqual({
    position: [3, 4],
    text: 'custom text',
    html: '<b>html</b>',
    element,
    content: null,
    className: 'custom-tooltip',
    style: {color: 'red'}
  });

  getTooltip.mockReturnValueOnce({text: 'missing position'});
  expect((widget as any)._getTooltip({object: {id: 2}})).toBe(null);
});

test('InfoWidget#getTooltip content mount function', async () => {
  const log: string[] = [];
  const mounts = new Map<unknown, (container: HTMLElement) => () => void>();
  const getTooltip = ({object}) => {
    if (!mounts.has(object)) {
      mounts.set(object, container => {
        container.append(`id:${object.id}`);
        log.push(`mount:${object.id}`);
        return () => log.push(`cleanup:${object.id}`);
      });
    }
    return {content: mounts.get(object)};
  };
  const widget = new InfoWidget({mode: 'hover', getTooltip});
  testInstance = new WidgetTester({
    initialViewState: {longitude: 0, latitude: 0, zoom: 1},
    widgets: [widget]
  });
  await testInstance.idle();
  const a = {id: 1};
  const b = {id: 2};

  widget.onHover({coordinate: [0, 0], object: a} as any);
  widget.onHover({coordinate: [1, 1], object: a} as any);
  await testInstance.idle();
  const popup = () => testInstance!.findElements('.deck-widget-popup-content')[0];
  expect(popup()?.textContent).toBe('id:1');
  expect(log).toEqual(['mount:1']);

  widget.onHover({coordinate: [0, 0], object: b} as any);
  await testInstance.idle();
  expect(popup()?.textContent).toBe('id:2');
  expect(log).toEqual(['mount:1', 'cleanup:1', 'mount:2']);
});

test('InfoWidget#setProps refreshes the shown tooltip when getTooltip changes', async () => {
  const widget = new InfoWidget({
    mode: 'click',
    getTooltip: () => ({text: 'first', className: 'first'})
  });
  testInstance = new WidgetTester({
    initialViewState: {longitude: 0, latitude: 0, zoom: 1},
    widgets: [widget]
  });
  await testInstance.idle();
  widget.onClick({coordinate: [0, 0], object: {id: 1}} as any);
  await testInstance.idle();
  expect(widget.tooltip?.text).toBe('first');

  widget.setProps({getTooltip: () => ({text: 'second', className: 'second', position: [1, 1]})});
  await testInstance.idle();
  expect(widget.tooltip).toMatchObject({text: 'second', className: 'second', position: [1, 1]});
  const popup = testInstance.findElements('.deck-widget-popup-content')[0];
  expect(popup?.textContent).toBe('second');
});
