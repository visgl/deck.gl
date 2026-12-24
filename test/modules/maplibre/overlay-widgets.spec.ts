// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Widget} from '@deck.gl/core';
import {MapLibreOverlay} from '@deck.gl/maplibre';
import {device} from '@deck.gl/test-utils';
import {Map as MapLibreMap, NavigationControl} from 'maplibre-gl-v5';
import {test, expect, vi} from 'vitest';
import 'maplibre-gl-v5/dist/maplibre-gl.css';

import widgetStyles from '../../../modules/widgets/src/stylesheet.css?inline';

import type {WidgetPlacement} from '@deck.gl/core';

const webglTest = device.type === 'webgl' ? test : test.skip;

/** The widget placements that are map control corners. */
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;

/** A widget that renders its id, and counts how often it was added and removed. */
class TestWidget extends Widget<{placement?: WidgetPlacement; viewId?: string | null}> {
  static defaultProps = {
    ...Widget.defaultProps,
    id: 'test-widget',
    placement: 'top-left' as WidgetPlacement
  };

  placement: WidgetPlacement = 'top-left';
  className = 'deck-test-widget';
  /** The number of times `onAdd` was called. */
  addCount = 0;
  /** The number of times `onRemove` was called. */
  removeCount = 0;

  constructor(props: {id?: string; placement?: WidgetPlacement; viewId?: string | null} = {}) {
    super(props);
    this.viewId = props.viewId ?? null;
    this.placement = props.placement ?? 'top-left';
  }

  onAdd(): void {
    this.addCount++;
  }

  onRemove(): void {
    this.removeCount++;
  }

  onRenderHTML(rootElement: HTMLElement): void {
    rootElement.textContent = this.id;
  }
}

/** Creates a loaded MapLibre map in a fixed-size container, and a function that removes both. */
async function createMap(): Promise<{map: MapLibreMap; cleanup: () => void}> {
  const container = document.createElement('div');
  Object.assign(container.style, {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '400px',
    height: '300px'
  });
  document.body.append(container);
  const map = new MapLibreMap({
    container,
    style: {version: 8, sources: {}, layers: []},
    attributionControl: false
  });
  await new Promise<void>(resolve => map.once('load', () => resolve()));
  return {
    map,
    cleanup: () => {
      map.remove();
      container.remove();
    }
  };
}

/** Waits until Deck has initialized and mounted the widgets. */
async function waitForWidgets(...widgets: Widget[]): Promise<void> {
  await vi.waitFor(() => {
    for (const widget of widgets) {
      expect(widget.rootElement?.isConnected, `${widget.id} is mounted`).toBe(true);
    }
  });
}

/** Returns the map's control corner element for a placement. */
function getCorner(map: MapLibreMap, corner: string): HTMLElement {
  return map.getContainer().querySelector(`.maplibregl-ctrl-${corner}`)!;
}

test('MapLibreOverlay#widgets - viewId:maplibre widgets go in each map corner, next to native controls', async () => {
  const {map, cleanup} = await createMap();
  try {
    const widgets = CORNERS.map(
      placement => new TestWidget({id: placement, viewId: 'maplibre', placement})
    );
    const canvasWidget = new TestWidget({id: 'canvas', placement: 'top-right'});
    const overlay = new MapLibreOverlay({device, layers: [], widgets: [...widgets, canvasWidget]});
    map.addControl(overlay);
    // Added after the overlay, so it comes after the widgets' slot in top corners
    map.addControl(new NavigationControl(), 'top-right');
    await waitForWidgets(...widgets, canvasWidget);

    for (const widget of widgets) {
      const corner = getCorner(map, widget.placement);
      expect(corner.contains(widget.rootElement!), `${widget.id} is in its corner`).toBe(true);
      expect(widget.rootElement!.parentElement!.classList).toContain(
        `deck-widget-ctrl-${widget.placement}`
      );
    }
    const topRight = getCorner(map, 'top-right');
    const slots = Array.from(topRight.children);
    expect(slots.indexOf(widgets[1].rootElement!.parentElement!)).toBeLessThan(
      slots.indexOf(topRight.querySelector('.maplibregl-ctrl-group')!)
    );
    expect(topRight.contains(canvasWidget.rootElement!), 'other widgets stay over the canvas').toBe(
      false
    );
    expect(canvasWidget.rootElement!.closest('.deck-widget-container')).toBeTruthy();
    expect(map.getContainer().classList).toContain('deck-widget-theme-root');

    map.removeControl(overlay);
  } finally {
    cleanup();
  }
});

test('MapLibreOverlay#widgets - widgets of one corner share a control that keeps its slot', async () => {
  const {map, cleanup} = await createMap();
  try {
    const first = new TestWidget({id: 'first', viewId: 'maplibre', placement: 'top-right'});
    const second = new TestWidget({id: 'second', viewId: 'maplibre', placement: 'top-right'});
    const overlay = new MapLibreOverlay({device, layers: [], widgets: [first]});
    map.addControl(overlay);
    map.addControl(new NavigationControl(), 'top-right');
    await waitForWidgets(first);

    const control = first.rootElement!.parentElement!;
    overlay.setProps({widgets: [first, second]});
    expect(second.rootElement!.parentElement).toBe(control);

    // The corner's control stays, and keeps its slot before the NavigationControl
    overlay.setProps({widgets: []});
    expect(control.isConnected).toBe(true);
    expect(first.props._container, 'released widgets can mount in another Deck').toBeNull();
    overlay.setProps({widgets: [second]});
    expect(second.rootElement!.parentElement).toBe(control);
    expect(control.nextElementSibling?.classList).toContain('maplibregl-ctrl-group');

    map.removeControl(overlay);
    expect(control.isConnected).toBe(false);
  } finally {
    cleanup();
  }
});

test('MapLibreOverlay#widgets - fill widgets span the map under the control corners', async () => {
  const style = document.createElement('style');
  style.textContent = widgetStyles;
  document.head.append(style);
  const {map, cleanup} = await createMap();
  try {
    const fill = new TestWidget({id: 'fill', viewId: 'maplibre', placement: 'fill'});
    const overlay = new MapLibreOverlay({device, layers: [], widgets: [fill]});
    map.addControl(overlay);
    await waitForWidgets(fill);

    const fillContainer = fill.rootElement!.parentElement!;
    expect(fillContainer.parentElement).toBe(map.getContainer());
    expect(fillContainer.nextElementSibling?.classList).toContain('maplibregl-control-container');
    expect(fillContainer.style.pointerEvents).toBe('none');
    expect(fillContainer.getBoundingClientRect().width).toBe(400);
    // The hidden control element in the top-left corner takes no space
    const control = getCorner(map, 'top-left').querySelector('.deck-widget-ctrl-fill')!;
    expect(getComputedStyle(control).display).toBe('none');

    map.removeControl(overlay);
    expect(fillContainer.isConnected).toBe(false);
  } finally {
    cleanup();
    style.remove();
  }
});

test('MapLibreOverlay#widgets - removing the overlay releases widgets and the theme root', async () => {
  const {map, cleanup} = await createMap();
  try {
    const widget = new TestWidget({id: 'w', viewId: 'maplibre', placement: 'bottom-left'});
    const first = new MapLibreOverlay({device, layers: [], widgets: [widget]});
    const second = new MapLibreOverlay({device, layers: []});
    map.addControl(first);
    map.addControl(second);
    await waitForWidgets(widget);

    map.removeControl(first);
    expect(widget.removeCount).toBe(1);
    expect(widget.props._container).toBeNull();
    expect(getCorner(map, 'bottom-left').querySelector('.deck-widget-ctrl')).toBeNull();
    expect(map.getContainer().classList, 'kept for the other overlay').toContain(
      'deck-widget-theme-root'
    );

    map.removeControl(second);
    expect(map.getContainer().classList).not.toContain('deck-widget-theme-root');

    // Re-adding creates the control again
    map.addControl(first);
    await waitForWidgets(widget);
    expect(getCorner(map, 'bottom-left').contains(widget.rootElement!)).toBe(true);
    map.removeControl(first);
  } finally {
    cleanup();
  }
});

test('MapLibreOverlay#widgets - map.remove() removes widgets added before and after the overlay', async () => {
  const {map, cleanup} = await createMap();
  const early = new TestWidget({id: 'early', viewId: 'maplibre', placement: 'top-left'});
  const late = new TestWidget({id: 'late', viewId: 'maplibre', placement: 'bottom-right'});
  const overlay = new MapLibreOverlay({device, layers: [], widgets: [early]});
  map.addControl(overlay);
  // This control is added to the map after the overlay
  overlay.setProps({widgets: [early, late]});
  await waitForWidgets(early, late);

  cleanup();
  expect(early.removeCount).toBe(1);
  expect(late.removeCount).toBe(1);
  expect(early.props._container).toBeNull();
  expect(late.props._container).toBeNull();
});

webglTest('MapLibreOverlay#widgets - interleaved widgets go in the map corners', async () => {
  const {map, cleanup} = await createMap();
  try {
    const widget = new TestWidget({id: 'w', viewId: 'maplibre', placement: 'top-right'});
    const overlay = new MapLibreOverlay({interleaved: true, layers: [], widgets: [widget]});
    map.addControl(overlay);
    await waitForWidgets(widget);
    expect(getCorner(map, 'top-right').contains(widget.rootElement!)).toBe(true);
    expect(widget.addCount).toBe(1);

    map.removeControl(overlay);
    expect(widget.removeCount).toBe(1);
    expect(getCorner(map, 'top-right').querySelector('.deck-widget-ctrl')).toBeNull();
  } finally {
    cleanup();
  }
});

test('MapLibreOverlay#widgets - a failed onAdd removes the widget controls', async () => {
  const {map, cleanup} = await createMap();
  try {
    const widget = new TestWidget({id: 'w', viewId: 'maplibre', placement: 'top-right'});
    const overlay = new MapLibreOverlay({device, layers: [], widgets: [widget]});
    // Fails after the widget controls and Deck are created
    const on = map.on.bind(map);
    vi.spyOn(map, 'on').mockImplementation(((type: string, ...args: any[]) => {
      if (type === 'resize') {
        throw new Error('onAdd failed');
      }
      return (on as any)(type, ...args);
    }) as any);

    expect(() => map.addControl(overlay)).toThrow('onAdd failed');
    expect(getCorner(map, 'top-right').querySelector('.deck-widget-ctrl')).toBeNull();
    expect(widget.props._container).toBeNull();
    expect(map.getContainer().classList).not.toContain('deck-widget-theme-root');
  } finally {
    vi.restoreAllMocks();
    cleanup();
  }
});
