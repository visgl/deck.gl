// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* global document */
import {test, expect} from 'vitest';

import {WidgetManager} from '@deck.gl/core/lib/widget-manager';
import {TooltipWidget} from '@deck.gl/core/lib/tooltip-widget';
import {WebMercatorViewport} from '@deck.gl/core';

const pickedInfo = {object: {elevationValue: 10}, x: 0, y: 0};

/* Create a clean container for testing */
function setupTest() {
  const container = document.createElement('div');
  const widgetManager = new WidgetManager({parentElement: container});
  const tooltip = new TooltipWidget();
  widgetManager.addDefault(tooltip);
  return {tooltip, widgetManager, container};
}

function getTooltipFunc(pickedValue) {
  return {
    className: 'coolTooltip',
    html: `<strong>Number of points:</strong> ${pickedValue.object.elevationValue}`,
    style: {
      backgroundColor: 'lemonchiffon',
      transform: 'translate(10px, 20px)'
    }
  };
}

function getTooltipFuncDefault(pickedValue) {
  return {
    text: `Number of points: ${pickedValue.object.elevationValue}`
  };
}

test('TooltipWidget#setTooltip', () => {
  const {widgetManager, tooltip} = setupTest();

  tooltip.setTooltip(getTooltipFunc(pickedInfo), pickedInfo.x, pickedInfo.y);

  const el = tooltip.rootElement;
  expect(el.style.backgroundColor).toBe('lemonchiffon');
  expect(el.style.transform).toBe('translate(10px, 20px)');
  expect(el.innerHTML).toBe('<strong>Number of points:</strong> 10');
  expect(el.className).toBe('coolTooltip');
  expect(el.style.top).toBe('0px');

  widgetManager.finalize();
});

test('TooltipWidget#setTooltipWithString', () => {
  const {widgetManager, tooltip} = setupTest();

  const pickedInfoFunc = info => `Number of points: ${info.object.elevationValue}`;
  tooltip.setTooltip(pickedInfoFunc(pickedInfo), pickedInfo.x, pickedInfo.y);
  const el = tooltip.rootElement;
  expect(el.innerText).toBe('Number of points: 10');
  expect(el.className).toBe('deck-tooltip');
  expect(el.style.transform).toBe(`translate(${pickedInfo.x}px, ${pickedInfo.y}px)`);

  widgetManager.finalize();
});

test('TooltipWidget#setTooltipDefaults', () => {
  const {widgetManager, tooltip} = setupTest();

  const tooltipResult = getTooltipFuncDefault(pickedInfo);
  tooltip.setTooltip(tooltipResult, pickedInfo.x, pickedInfo.y);
  const el = tooltip.rootElement;
  expect(el.innerText).toBe('Number of points: 10');
  expect(el.className).toBe('deck-tooltip');

  widgetManager.finalize();
});

test('TooltipWidget#setTooltipNullCase', () => {
  const {widgetManager, tooltip} = setupTest();

  tooltip.setTooltip(null, pickedInfo.x, pickedInfo.y);
  const el = tooltip.rootElement;
  expect(el.style.display).toBe('none');

  widgetManager.finalize();
});

test('TooltipWidget#remove', () => {
  const {widgetManager, tooltip, container} = setupTest();

  expect(container.querySelectorAll('.deck-tooltip').length, 'TooltipWidget element present').toBe(
    1
  );
  widgetManager.finalize();
  expect(
    container.querySelectorAll('.deck-tooltip').length,
    'TooltipWidget element successfully removed'
  ).toBe(0);
});

test('TooltipWidget#onViewportChange', () => {
  const {widgetManager, tooltip} = setupTest();

  const viewportOptions = {
    width: 800,
    height: 600,
    longitude: -122.45,
    latitude: 37.78,
    zoom: 12
  };

  // Simulate showing tooltip and initial viewport from render loop
  tooltip.setTooltip('Test tooltip', 100, 100);
  const viewport1 = new WebMercatorViewport(viewportOptions);
  tooltip.onViewportChange(viewport1);

  expect(tooltip.isVisible, 'Tooltip is visible').toBe(true);
  expect(tooltip.lastViewport, 'lastViewport is set').toBe(viewport1);

  // Create new viewport with same properties (simulates redraw without camera change)
  const viewport2 = new WebMercatorViewport(viewportOptions);
  expect(viewport1, 'Viewports are different objects').not.toBe(viewport2);
  expect(viewport1.equals(viewport2), 'Viewports are equal by value').toBeTruthy();

  // onViewportChange should NOT clear the tooltip when viewports are equal by value
  tooltip.onViewportChange(viewport2);
  expect(tooltip.isVisible, 'Tooltip remains visible when viewport is equal').toBe(true);
  expect(tooltip.lastViewport, 'lastViewport is updated').toBe(viewport2);

  // Create viewport with different camera position
  const viewport3 = new WebMercatorViewport({...viewportOptions, longitude: -122.5});
  expect(viewport2.equals(viewport3), 'Viewports are not equal').toBeFalsy();

  // onViewportChange SHOULD clear tooltip when camera moves
  tooltip.onViewportChange(viewport3);
  expect(tooltip.isVisible, 'Tooltip is hidden when camera moves').toBe(false);

  widgetManager.finalize();
});

test('TooltipWidget#onHover accounts for canvas offset', () => {
  const container = document.createElement('div');
  const deck = {
    props: {getTooltip: () => 'Test tooltip'},
    getCanvasContext: () => ({
      getCSSSize: () => [0, 0],
      getPosition: () => [100, 200],
      updatePosition() {}
    })
  };
  container.getBoundingClientRect = () => ({left: 0, top: 0}) as DOMRect;
  const widgetManager = new WidgetManager({
    deck,
    parentElement: container
  });
  const tooltip = new TooltipWidget();
  widgetManager.addDefault(tooltip);

  tooltip.onHover({
    object: {elevationValue: 10},
    viewport: new WebMercatorViewport({id: 'right-view'}),
    x: 5,
    y: 7
  });

  expect(tooltip.rootElement?.style.transform).toBe('translate(105px, 207px)');

  widgetManager.finalize();
});

test('TooltipWidget#refresh runs the current getTooltip on the last pick', () => {
  const container = document.createElement('div');
  const deck = {
    props: {getTooltip: ({object}) => `first ${object.id}`} as {getTooltip: any},
    getCanvasContext: () => ({
      getCSSSize: () => [0, 0],
      getPosition: () => [0, 0],
      updatePosition() {}
    })
  };
  const widgetManager = new WidgetManager({deck, parentElement: container});
  const tooltip = new TooltipWidget();
  widgetManager.addDefault(tooltip);

  tooltip.onHover({object: {id: 'a'}, x: 5, y: 7});
  expect(tooltip.rootElement?.innerText).toBe('first a');

  deck.props.getTooltip = ({object}) => `second ${object.id}`;
  tooltip.refresh();
  expect(tooltip.rootElement?.innerText).toBe('second a');
  expect(tooltip.rootElement?.style.transform).toBe('translate(5px, 7px)');

  deck.props.getTooltip = () => null;
  tooltip.refresh();
  expect(tooltip.isVisible).toBe(false);

  deck.props.getTooltip = () => 'shown again';
  tooltip.refresh();
  expect(tooltip.isVisible).toBe(true);
  expect(tooltip.rootElement?.innerText).toBe('shown again');

  // A camera move hides the tooltip and forgets its pick
  const viewport = new WebMercatorViewport({id: 'map'});
  tooltip.onViewportChange(viewport);
  tooltip.onViewportChange(new WebMercatorViewport({id: 'map', longitude: 10}));
  expect(tooltip.isVisible).toBe(false);
  tooltip.refresh();
  expect(tooltip.isVisible).toBe(false);

  // Without a callback the pick is dropped, so restoring one doesn't show an old tooltip
  tooltip.onHover({object: {id: 'b'}, x: 1, y: 1});
  deck.props.getTooltip = null;
  tooltip.refresh();
  expect(tooltip.isVisible).toBe(false);
  tooltip.onHover({object: {id: 'c'}, x: 2, y: 2});
  deck.props.getTooltip = ({object}) => `restored ${object.id}`;
  tooltip.refresh();
  expect(tooltip.isVisible).toBe(false);

  // A camera move while hidden also drops the pick
  tooltip.onHover({object: {id: 'd'}, x: 3, y: 3});
  deck.props.getTooltip = () => null;
  tooltip.refresh();
  tooltip.onViewportChange(new WebMercatorViewport({id: 'map', longitude: 20}));
  deck.props.getTooltip = () => 'after the move';
  tooltip.refresh();
  expect(tooltip.isVisible).toBe(false);

  widgetManager.finalize();
});

test('TooltipWidget#id', () => {
  expect(new TooltipWidget().id).toBe('default-tooltip');
  expect(new TooltipWidget({id: 'custom-tooltip'}).id).toBe('custom-tooltip');
});

test('TooltipWidget#setTooltip with an element', () => {
  const {widgetManager, tooltip} = setupTest();
  const el = tooltip.rootElement!;
  const element = document.createElement('b');
  element.textContent = 'Element';

  tooltip.setTooltip({element, text: 'ignored', className: 'card'}, 0, 0);
  expect(el.firstChild).toBe(element);
  expect(el.className).toBe('card');

  const observer = new MutationObserver(() => {});
  observer.observe(el, {childList: true});
  tooltip.setTooltip({element}, 5, 5);
  expect(observer.takeRecords(), 'the same element stays attached').toEqual([]);
  observer.disconnect();

  tooltip.setTooltip({text: 'Text'}, 0, 0);
  expect(el.innerText).toBe('Text');
  expect(element.isConnected).toBe(false);

  widgetManager.finalize();
});

test('TooltipWidget drops a pick whose view moved or was removed', () => {
  const container = document.createElement('div');
  let viewports: WebMercatorViewport[] = [];
  const deck = {
    props: {getTooltip: ({object}) => object && `object ${object.id}`} as {getTooltip: any},
    getViewports: () => viewports,
    getCanvasContext: () => ({
      getCSSSize: () => [0, 0],
      getPosition: () => [0, 0],
      updatePosition() {}
    })
  };
  const widgetManager = new WidgetManager({deck, parentElement: container});
  const tooltip = new TooltipWidget();
  widgetManager.addDefault(tooltip);
  const main = (longitude: number) => new WebMercatorViewport({id: 'main', longitude});
  const inset = (longitude: number) => new WebMercatorViewport({id: 'inset', longitude});
  /** Sets the current views and draws them in order, as a redraw does. */
  const redraw = (...next: WebMercatorViewport[]) => {
    viewports = next;
    for (const viewport of next) {
      tooltip.onViewportChange(viewport);
    }
  };
  const hoverMain = () => tooltip.onHover({object: {id: 'a'}, viewport: main(0), x: 12, y: 17});
  const setGetTooltip = (getTooltip: any) => {
    deck.props.getTooltip = getTooltip;
    tooltip.refresh();
  };

  // Each redraw draws `main`, then `inset`. Moving the other view keeps the pick.
  redraw(main(0), inset(0));
  hoverMain();
  redraw(main(0), inset(5));
  expect(tooltip.isVisible).toBe(true);

  // Moving the picked view hides the tooltip and drops the pick
  redraw(main(5), inset(5));
  expect(tooltip.isVisible).toBe(false);
  setGetTooltip(({object}) => object && `new ${object.id}`);
  expect(tooltip.isVisible, 'a new getTooltip does not show the old pick').toBe(false);

  // A pick in a view that was removed is dropped
  redraw(main(0), inset(0));
  setGetTooltip(() => null);
  hoverMain();
  redraw(inset(0));
  setGetTooltip(({object}) => object && `again ${object.id}`);
  expect(tooltip.isVisible, 'the removed view').toBe(false);

  // A pick made before its view was ever drawn, then a camera move with a new getTooltip
  const fresh = new TooltipWidget({id: 'fresh-tooltip'});
  widgetManager.addDefault(fresh);
  viewports = [main(0)];
  fresh.onHover({object: {id: 'b'}, viewport: main(0), x: 1, y: 1});
  viewports = [main(3)];
  deck.props.getTooltip = ({object}) => object && `fresh ${object.id}`;
  fresh.refresh();
  expect(fresh.isVisible, 'the view moved before it was first drawn').toBe(false);

  // A camera move in the same props as a new getTooltip, before any redraw
  redraw(main(0), inset(0));
  hoverMain();
  viewports = [main(9), inset(0)];
  setGetTooltip(({object}) => object && `moved ${object.id}`);
  expect(tooltip.isVisible, 'the view moved before the refresh').toBe(false);

  // The camera moves and the pointer moves in the same frame, so Deck picks with the new camera
  // before it draws
  redraw(main(0), inset(0));
  viewports = [main(4), inset(0)];
  hoverMain();
  redraw(main(4), inset(0));
  expect(tooltip.isVisible, 'a pick made with the camera being drawn').toBe(true);

  widgetManager.finalize();
});
