// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, test, expect} from 'vitest';
import {h, render} from 'preact';
import {ZoomWidget, _Tooltip as Tooltip} from '@deck.gl/widgets';
import {WidgetTester} from './common';

let testInstance: WidgetTester<any> | undefined;
let componentContainer: HTMLDivElement | undefined;

afterEach(() => {
  testInstance?.destroy();
  testInstance = undefined;
  if (componentContainer) {
    render(null, componentContainer);
    componentContainer.remove();
    componentContainer = undefined;
  }
});

const waitForPositionUpdate = () =>
  new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

test('Tooltip - string override', async () => {
  testInstance = new WidgetTester({
    widgets: [new ZoomWidget({zoomInTooltip: 'Custom Zoom In', zoomOutTooltip: 'Custom Zoom Out'})]
  });

  await testInstance.idle();
  const buttons = testInstance.findElements('.deck-widget-icon-button') as HTMLButtonElement[];
  expect(buttons[0].getAttribute('aria-label')).toBe('Zoom In');

  // Trigger tooltip via pointerenter
  buttons[0].dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();

  const tooltip = testInstance.findElements('.deck-widget-tooltip')[0];
  expect(tooltip).toBeTruthy();
  expect(tooltip.textContent).toBe('Custom Zoom In');
});

test('Tooltip - false disables tooltip', async () => {
  testInstance = new WidgetTester({
    widgets: [new ZoomWidget({zoomInTooltip: false})]
  });

  await testInstance.idle();
  const button = testInstance.findElements('.deck-widget-icon-button')[0] as HTMLButtonElement;

  // Trigger pointer enter
  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();

  // No tooltip should appear for the zoom-in button
  const triggers = testInstance.findElements('.deck-widget-tooltip-trigger');
  const zoomInButton = testInstance.findElements('.deck-widget-zoom-in')[0];
  // The zoom-in button should not be wrapped in a tooltip trigger
  expect(zoomInButton.querySelector('.deck-widget-tooltip')).toBeNull();
});

test('Tooltip - HTMLElement content', async () => {
  const tip = document.createElement('span');
  tip.innerHTML = 'Zoom <kbd>⌘+</kbd>';

  testInstance = new WidgetTester({
    widgets: [new ZoomWidget({zoomInTooltip: tip})]
  });

  await testInstance.idle();
  const buttons = testInstance.findElements('.deck-widget-icon-button') as HTMLButtonElement[];

  // Trigger tooltip
  buttons[0].dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();

  const tooltip = testInstance.findElements('.deck-widget-tooltip')[0];
  expect(tooltip).toBeTruthy();
  expect(tooltip.querySelector('kbd')).toBeTruthy();
  expect(tooltip.textContent).toContain('Zoom');
  expect(tooltip.textContent).toContain('⌘+');
});

test('Tooltip - HTMLElement replacement on content change', async () => {
  const tip1 = document.createElement('span');
  tip1.textContent = 'First';

  testInstance = new WidgetTester({
    widgets: [new ZoomWidget({zoomInTooltip: tip1})]
  });
  await testInstance.idle();

  const buttons = testInstance.findElements('.deck-widget-icon-button') as HTMLButtonElement[];
  buttons[0].dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();

  let tooltip = testInstance.findElements('.deck-widget-tooltip')[0];
  expect(tooltip.textContent).toContain('First');

  // Hide tooltip
  buttons[0].dispatchEvent(new PointerEvent('pointerleave', {bubbles: true}));
  await testInstance.idle();

  // Change to new element
  const tip2 = document.createElement('span');
  tip2.textContent = 'Second';
  testInstance.setProps({
    widgets: [new ZoomWidget({zoomInTooltip: tip2})]
  });
  await testInstance.idle();

  // Re-trigger tooltip
  const buttonsAfter = testInstance.findElements('.deck-widget-icon-button') as HTMLButtonElement[];
  buttonsAfter[0].dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await testInstance.idle();

  tooltip = testInstance.findElements('.deck-widget-tooltip')[0];
  expect(tooltip.textContent).toContain('Second');
});

test('Tooltip - updates position after layout changes', async () => {
  testInstance = new WidgetTester({
    widgets: [new ZoomWidget()]
  });

  await testInstance.idle();
  const container = testInstance.findElements('')[0] as HTMLDivElement;
  const button = testInstance.findElements('.deck-widget-icon-button')[0] as HTMLButtonElement;
  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await waitForPositionUpdate();

  const tooltip = testInstance.findElements('.deck-widget-tooltip')[0] as HTMLDivElement;
  const initialLeft = Number.parseFloat(tooltip.style.left);

  container.style.left = '100px';
  window.dispatchEvent(new Event('resize'));
  await waitForPositionUpdate();

  expect(Number.parseFloat(tooltip.style.left) - initialLeft).toBeCloseTo(100);
});

test('Tooltip - wraps long content', async () => {
  testInstance = new WidgetTester({
    widgets: [new ZoomWidget({zoomInTooltip: 'A tooltip with a long line of content'})]
  });

  await testInstance.idle();
  const button = testInstance.findElements('.deck-widget-icon-button')[0] as HTMLButtonElement;
  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await waitForPositionUpdate();

  const tooltip = testInstance.findElements('.deck-widget-tooltip')[0];
  const style = getComputedStyle(tooltip);
  expect(style.whiteSpace).toBe('normal');
  expect(style.overflowWrap).toBe('anywhere');
});

test('Tooltip - preserves intrinsic width inside a perspective container', async () => {
  componentContainer = document.createElement('div');
  componentContainer.style.cssText = 'width: 28px; perspective: 100px;';
  document.body.appendChild(componentContainer);
  render(
    h(Tooltip, {
      content: 'Reset Compass',
      children: h('button', {type: 'button'}, 'Compass')
    }),
    componentContainer
  );

  const button = componentContainer.querySelector('button') as HTMLButtonElement;
  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await waitForPositionUpdate();

  const tooltip = componentContainer.querySelector('.deck-widget-tooltip') as HTMLDivElement;
  expect(tooltip.getBoundingClientRect().width).toBeGreaterThan(80);
  expect(tooltip.getBoundingClientRect().height).toBeLessThan(40);
});

test('Tooltip - renders numeric zero content', async () => {
  componentContainer = document.createElement('div');
  document.body.appendChild(componentContainer);
  render(
    h(Tooltip, {
      content: 0,
      children: h('button', {type: 'button'}, 'Trigger')
    }),
    componentContainer
  );

  const button = componentContainer.querySelector('button') as HTMLButtonElement;
  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await waitForPositionUpdate();

  const tooltip = componentContainer.querySelector('.deck-widget-tooltip');
  expect(tooltip?.textContent).toBe('0');
});

/** A mount function that records its mounts and cleanups. */
function createMountRecorder(label: string) {
  const log: string[] = [];
  const mount = (container: HTMLElement) => {
    const span = document.createElement('span');
    span.className = 'mounted-content';
    span.textContent = label;
    container.append(span);
    log.push(`mount:${label}`);
    return () => {
      span.remove();
      log.push(`cleanup:${label}`);
    };
  };
  return {mount, log};
}

test('Tooltip - mount function content mounts while shown and cleans up', async () => {
  const first = createMountRecorder('first');
  const second = createMountRecorder('second');
  componentContainer = document.createElement('div');
  document.body.appendChild(componentContainer);
  const renderTooltip = (content: (container: HTMLElement) => () => void) =>
    render(
      h(Tooltip, {content, children: h('button', {type: 'button'}, 'Trigger')}),
      componentContainer!
    );

  renderTooltip(first.mount);
  expect(first.log, 'nothing mounts while the tooltip is hidden').toEqual([]);

  const button = componentContainer.querySelector('button') as HTMLButtonElement;
  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await waitForPositionUpdate();
  const tooltip = componentContainer.querySelector('.deck-widget-tooltip') as HTMLDivElement;
  expect(tooltip.querySelector('.mounted-content')?.textContent).toBe('first');
  expect(first.log).toEqual(['mount:first']);

  // New content while shown: the old content is cleaned up and the new one mounted
  renderTooltip(second.mount);
  await waitForPositionUpdate();
  expect(first.log).toEqual(['mount:first', 'cleanup:first']);
  expect(second.log).toEqual(['mount:second']);
  expect(tooltip.querySelectorAll('.mounted-content').length).toBe(1);
  expect(tooltip.querySelector('.mounted-content')?.textContent).toBe('second');

  // Hiding cleans up
  button.dispatchEvent(new PointerEvent('pointerleave', {bubbles: true}));
  await waitForPositionUpdate();
  expect(second.log).toEqual(['mount:second', 'cleanup:second']);
  expect(componentContainer.querySelector('.mounted-content')).toBeNull();
});

test('Tooltip - new content gets a fresh container', async () => {
  componentContainer = document.createElement('div');
  document.body.appendChild(componentContainer);
  const renderTooltip = (content: HTMLElement | ((container: HTMLElement) => void)) =>
    render(
      h(Tooltip, {content, children: h('button', {type: 'button'}, 'Trigger')}),
      componentContainer!
    );
  // Mount functions without a cleanup, which `_WidgetContent` allows
  const appendLabel = (label: string) => (container: HTMLElement) => {
    container.append(label);
  };

  const element = document.createElement('b');
  element.textContent = 'element';
  renderTooltip(element);
  const button = componentContainer.querySelector('button') as HTMLButtonElement;
  button.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  await waitForPositionUpdate();
  const tooltip = componentContainer.querySelector('.deck-widget-tooltip') as HTMLDivElement;
  expect(tooltip.textContent).toBe('element');

  renderTooltip(appendLabel('first'));
  await waitForPositionUpdate();
  expect(tooltip.textContent, 'the cloned element is gone').toBe('first');

  renderTooltip(appendLabel('second'));
  await waitForPositionUpdate();
  expect(tooltip.textContent, 'the first function left nothing behind').toBe('second');
});
