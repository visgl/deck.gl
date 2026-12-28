// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, test, expect, vi} from 'vitest';
import {ContextMenuWidget} from '@deck.gl/widgets';
import {ScatterplotLayer} from '@deck.gl/layers';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {WidgetTester} from './common';

let testInstance: WidgetTester<any> | undefined;

afterEach(() => {
  testInstance?.destroy();
  testInstance = undefined;
});

test('ContextMenuWidget', async () => {
  const onMenuItemSelected = vi.fn();
  const widget = new ContextMenuWidget({
    menuItems: [
      {value: 'inspect', label: 'Inspect'},
      {value: 'delete', label: 'Delete'}
    ],
    onMenuItemSelected
  });
  testInstance = new WidgetTester({
    widgets: [widget]
  });

  await testInstance.idle();
  vi.spyOn(widget.deck!, 'pickObjectAsync').mockResolvedValue({
    x: 25,
    y: 35,
    picked: true,
    object: {id: 7},
    layer: null,
    color: null,
    index: 0,
    pixelRatio: 1
  });

  const preventDefault = vi.fn();
  const target = document.createElement('div');
  vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    left: 0,
    top: 0,
    right: 100,
    bottom: 100,
    toJSON: () => {}
  });

  widget.handleContextMenu({
    clientX: 25,
    clientY: 35,
    target,
    preventDefault
  } as any);
  await testInstance.idle();

  const menuItems = testInstance.findElements('.deck-widget-dropdown-item');
  expect(preventDefault).toHaveBeenCalledOnce();
  expect(menuItems).toHaveLength(2);
  expect(menuItems[0].textContent).toContain('Inspect');

  testInstance.click('.deck-widget-dropdown-item:nth-child(2)');
  await testInstance.idle();

  expect(onMenuItemSelected).toHaveBeenCalledWith(
    'delete',
    expect.objectContaining({
      x: 25,
      y: 35,
      object: {id: 7}
    })
  );
  expect(testInstance.findElements('.deck-widget-dropdown-item')).toHaveLength(0);
});

test('ContextMenuWidget ignores superseded and dismissed picks and detaches on removal', async () => {
  const getMenuItems = vi.fn(() => [{value: 'inspect', label: 'Inspect'}]);
  const widget = new ContextMenuWidget({getMenuItems});
  testInstance = new WidgetTester({widgets: [widget]});
  await testInstance.idle();
  const canvas = widget.deck!.getCanvas()!;
  const pending: Array<() => void> = [];
  const pick = vi
    .spyOn(widget.deck!, 'pickObjectAsync')
    .mockImplementation(() => new Promise(resolve => pending.push(() => resolve(null))));
  const open = (clientX: number) =>
    canvas.dispatchEvent(new MouseEvent('contextmenu', {clientX, cancelable: true}));

  expect(open(10)).toBe(false);
  expect(open(20)).toBe(false);
  expect(getMenuItems).not.toHaveBeenCalled();
  pending[1]();
  await Promise.resolve();
  expect(widget.menu?.pickInfo).toMatchObject({
    x: 20 - canvas.getBoundingClientRect().x,
    picked: false
  });
  pending[0]();
  await Promise.resolve();
  expect(getMenuItems).toHaveBeenCalledOnce();

  open(30);
  document.dispatchEvent(new MouseEvent('mousedown'));
  pending[2]();
  await Promise.resolve();
  expect(widget.menu).toBeNull();

  open(40);
  testInstance.setProps({widgets: []});
  pending[3]();
  await testInstance.idle();
  expect(open(50)).toBe(true);
  expect(pick).toHaveBeenCalledTimes(4);
  expect(getMenuItems).toHaveBeenCalledOnce();
});

test('ContextMenuWidget ignores failures after hide without closing the next menu', async () => {
  const onError = vi.fn();
  const widget = new ContextMenuWidget({menuItems: [{value: 'inspect', label: 'Inspect'}]});
  testInstance = new WidgetTester({widgets: [widget], onError});
  await testInstance.idle();
  const canvas = widget.deck!.getCanvas()!;
  let rejectPick: (reason: Error) => void;
  const pending = new Promise<null>((_, reject) => {
    rejectPick = reject;
  });
  vi.spyOn(widget.deck!, 'pickObjectAsync').mockReturnValueOnce(pending).mockResolvedValue(null);
  canvas.dispatchEvent(new MouseEvent('contextmenu'));
  widget.hide();
  canvas.dispatchEvent(new MouseEvent('contextmenu'));
  await testInstance.idle();
  expect(widget.menu).not.toBeNull();
  rejectPick!(new Error('Obsolete readback'));
  await testInstance.idle();
  expect(onError).not.toHaveBeenCalled();
  expect(widget.menu).not.toBeNull();
});

test('ContextMenuWidget forwards picking failures to Deck', async () => {
  const onError = vi.fn();
  const widget = new ContextMenuWidget({});
  testInstance = new WidgetTester({widgets: [widget], onError});
  await testInstance.idle();
  const error = new Error('Picking failed');
  vi.spyOn(widget.deck!, 'pickObjectAsync').mockRejectedValue(error);
  widget.deck!.getCanvas()!.dispatchEvent(new MouseEvent('contextmenu'));
  await testInstance.idle();
  expect(onError).toHaveBeenCalledWith(error);
  expect(widget.menu).toBeNull();
});

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`ContextMenuWidget picks a rendered point on ${backend}`, async context => {
    if (backend === 'webgpu' && !(await getWebGPUTestDevice())) return context.skip();
    const widget = new ContextMenuWidget({menuItems: [{value: 'inspect', label: 'Inspect'}]});
    const point = {position: [0, 0] as [number, number]};
    const onAfterRender = vi.fn();
    testInstance = new WidgetTester({
      deviceProps: {type: backend},
      initialViewState: {longitude: 0, latitude: 0, zoom: 1},
      widgets: [widget],
      layers: [
        new ScatterplotLayer({
          data: [point],
          getPosition: d => d.position,
          getRadius: 20,
          radiusUnits: 'pixels',
          pickable: true
        })
      ],
      onAfterRender
    });
    await vi.waitFor(() => expect(onAfterRender).toHaveBeenCalled(), {timeout: 10000});
    const canvas = widget.deck!.getCanvas()!;
    expect(widget.deck!.device.type).toBe(backend);
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(
      new MouseEvent('contextmenu', {
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2
      })
    );
    await vi.waitFor(() => expect(widget.menu?.pickInfo.object).toBe(point), {timeout: 10000});
  });
}
