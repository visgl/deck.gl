// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, assert, log} from '@deck.gl/core';
import {
  getViewState,
  assertMapboxMap,
  getDefaultView,
  getDeckInstance,
  removeDeckInstance,
  getDefaultParameters,
  getProjection,
  moveMapToViewState,
  MAPBOX_VIEW_ID
} from './deck-utils';
import {DeckWidgetControl} from './deck-widget-control';

import type {Map, IControl, MapMouseEvent, ControlPosition} from './types';
import type {MjolnirGestureEvent, MjolnirPointerEvent} from 'mjolnir.js';
import type {DeckProps, LayersList, Viewport, Widget} from '@deck.gl/core';

import {resolveLayerGroups} from './resolve-layer-groups';

export type MapboxOverlayProps = Omit<
  DeckProps,
  | 'width'
  | 'height'
  | 'gl'
  | 'parent'
  | 'canvas'
  | '_customRender'
  | 'viewState'
  | 'initialViewState'
  | 'controller'
> & {
  /**
   * deck.gl layers are inserted into mapbox-gl's layer stack, and share the same WebGL2RenderingContext as the base map.
   */
  interleaved?: boolean;
};

/**
 * Implements Mapbox [IControl](https://docs.mapbox.com/mapbox-gl-js/api/markers/#icontrol) interface
 * Renders deck.gl layers over the base map and automatically synchronizes with the map's camera
 */
export default class MapboxOverlay implements IControl {
  private _props: MapboxOverlayProps;
  /**
   * The Deck that draws the layers. Private on purpose: the overlay owns its props, and keeps
   * them in sync with the map's camera, canvas and lifecycle, so a public Deck would be a second
   * way to set props that bypasses the overlay. Expose what callers need by forwarding read-only
   * Deck methods, as the picking methods, `getCanvas` and `getViewports` do.
   */
  private _deck?: Deck<any>;
  private _map?: Map;
  private _container?: HTMLDivElement;
  /** Empty control-slot placeholder; the canvas is mounted separately in `_container`. */
  private _controlContainer?: HTMLDivElement;
  private _interleaved: boolean;
  private _lastMouseDownPoint?: {x: number; y: number; clientX: number; clientY: number};
  /** IControl wrappers for widgets with viewId: 'mapbox' */
  private _widgetControls: DeckWidgetControl[] = [];

  constructor(props: MapboxOverlayProps) {
    const {interleaved = false} = props;
    this._interleaved = interleaved;
    this._props = this.filterProps(props);
  }

  /** Filter out props to pass to Deck **/
  filterProps(props: MapboxOverlayProps): MapboxOverlayProps {
    const {interleaved: _, useDevicePixels, ...deckProps} = props;
    // In interleaved mode the base map owns the WebGL context and the canvas drawing buffer size,
    // so useDevicePixels cannot be applied and is dropped here. Mapbox GL JS has no option for
    // the pixel ratio.
    if (!this._interleaved && useDevicePixels !== undefined) {
      (deckProps as MapboxOverlayProps).useDevicePixels = useDevicePixels;
    }
    return deckProps;
  }

  /** Update (partial) props of the underlying Deck instance. */
  setProps(props: MapboxOverlayProps): void {
    if (this._interleaved && props.layers) {
      this._resolveLayers(this._map, this._deck, this._props.layers, props.layers);
    }

    // Process widgets with viewId: 'mapbox' before updating props
    // This must happen before deck.setProps so _container is set
    if (props.widgets !== undefined) {
      this._processWidgets(props.widgets);
    }

    Object.assign(this._props, this.filterProps(props));

    if (this._deck && this._map) {
      this._deck.setProps({
        ...this._props,
        onViewStateChange: this._onViewStateChange,
        views: this._getViews(this._map),
        parameters: {
          ...getDefaultParameters(this._map, this._interleaved),
          ...this._props.parameters
        }
      });
    }
  }

  // The local Map type is for internal typecheck only. It does not necesarily satisefy mapbox types at runtime.
  // Do not restrict the argument type here to avoid type conflict.
  /**
   * Called when the control is added to a map
   * @throws If the map is a MapLibre GL JS map: use `MapLibreOverlay` from `@deck.gl/maplibre`.
   */
  onAdd(map: unknown): HTMLDivElement {
    assertMapboxMap(map as Map);
    this._map = map as Map;
    return this._interleaved ? this._onAddInterleaved(map as Map) : this._onAddOverlaid(map as Map);
  }

  private _onAddOverlaid(map: Map): HTMLDivElement {
    /* global document */
    const container = document.createElement('div');
    Object.assign(container.style, {
      position: 'absolute',
      left: 0,
      top: 0,
      textAlign: 'initial',
      pointerEvents: 'none'
    });
    this._container = container;

    // Process widgets with viewId: 'mapbox' BEFORE creating Deck
    // so _container is set when WidgetManager initializes
    this._processWidgets(this._props.widgets);

    this._deck = new Deck<any>({
      ...this._props,
      onViewStateChange: this._onViewStateChange,
      parent: container,
      deviceProps: {
        ...this._props.deviceProps,
        createCanvasContext: {
          ...(typeof this._props.deviceProps?.createCanvasContext === 'object'
            ? this._props.deviceProps.createCanvasContext
            : undefined),
          pixelSizeSource: 'css-dpr'
        }
      },
      parameters: {...getDefaultParameters(map, false), ...this._props.parameters},
      views: this._getViews(map),
      viewState: getViewState(map)
    });

    map.on('resize', this._updateContainerSize);
    map.on('render', this._updateViewState);
    map.on('mousedown', this._handleMouseEvent);
    map.on('dragstart', this._handleMouseEvent);
    map.on('drag', this._handleMouseEvent);
    map.on('dragend', this._handleMouseEvent);
    map.on('mousemove', this._handleMouseEvent);
    map.on('mouseout', this._handleMouseEvent);
    map.on('click', this._handleMouseEvent);
    map.on('dblclick', this._handleMouseEvent);

    this._updateContainerSize();
    // Directly after the map's canvas, so deck.gl draws above the map and below everything the
    // map adds later: markers, popups and controls. A canvas inside a control corner would cover
    // them, so the requested control slot gets an empty element. A later overlay goes after the
    // earlier ones, so it still draws on top of them.
    container.dataset.deckOverlaid = '';
    let previous: Element = map.getCanvas();
    while ((previous.nextElementSibling as HTMLElement | null)?.dataset.deckOverlaid === '') {
      previous = previous.nextElementSibling!;
    }
    previous.after(container);
    this._controlContainer = document.createElement('div');
    return this._controlContainer;
  }

  private _onAddInterleaved(map: Map): HTMLDivElement {
    // @ts-ignore non-public map property
    const gl: WebGL2RenderingContext = map.painter.context.gl;
    if (gl instanceof WebGLRenderingContext) {
      log.warn(
        'Incompatible basemap library. See: https://deck.gl/docs/api-reference/mapbox/overview#compatibility'
      )();
    }

    // Process widgets with viewId: 'mapbox' BEFORE creating Deck
    // so _container is set when WidgetManager initializes
    this._processWidgets(this._props.widgets);

    this._deck = getDeckInstance({
      map,
      deck: new Deck({
        ...this._props,
        onViewStateChange: this._onViewStateChange,
        views: this._getViews(map),
        gl,
        parameters: {...getDefaultParameters(map, true), ...this._props.parameters}
      })
    });

    map.on('styledata', this._handleStyleChange);
    this._resolveLayers(map, this._deck, [], this._props.layers);

    return document.createElement('div');
  }

  private _resolveLayers(
    map: Map | undefined,
    _deck: Deck | undefined,
    prevLayers: LayersList | undefined,
    newLayers: LayersList | undefined
  ): void {
    resolveLayerGroups(map, prevLayers, newLayers);
  }

  /**
   * Process widgets and wrap those with viewId: 'mapbox' as IControls.
   * This enables deck widgets to be positioned in Mapbox's control container
   * alongside native map controls, preventing overlap.
   *
   * Matches widgets by id (like WidgetManager) to handle new instances with same id.
   * Only recreates controls when placement changes to avoid orphaning the widget's
   * rootElement when the container is removed from the DOM.
   */
  private _processWidgets(widgets: Widget<any>[] | undefined): void {
    const map = this._map;
    if (!map) return;

    const mapboxWidgets = widgets?.filter(w => w && w.viewId === 'mapbox') ?? [];

    // Build a map of existing controls by widget id
    const existingControlsById = new Map<string, DeckWidgetControl>();
    for (const control of this._widgetControls) {
      existingControlsById.set(control.widget.id, control);
    }

    const newControls: DeckWidgetControl[] = [];

    for (const widget of mapboxWidgets) {
      const existingControl = existingControlsById.get(widget.id);

      if (existingControl && existingControl.widget.placement === widget.placement) {
        // Same id and placement - reuse existing control to preserve container
        // Set _container on the new widget instance so WidgetManager uses it
        widget.props._container = existingControl.widget.props._container;
        // Update the control's widget reference to the new instance
        existingControl.setWidget(widget);
        newControls.push(existingControl);
        existingControlsById.delete(widget.id);
      } else {
        // New widget or placement changed - need a new control
        if (existingControl) {
          // Placement changed - remove old control first
          map.removeControl(existingControl);
          existingControlsById.delete(widget.id);
        }
        const control = new DeckWidgetControl(widget);
        // Add to map - this calls onAdd() synchronously, setting _container
        map.addControl(control, control.getDefaultPosition());
        newControls.push(control);
      }
    }

    // Remove controls for widgets that are no longer present
    for (const control of existingControlsById.values()) {
      map.removeControl(control);
    }

    this._widgetControls = newControls;
  }

  /** Called when the control is removed from a map */
  onRemove(): void {
    const map = this._map;

    if (map) {
      // Mapbox/MapLibre remove the overlay from their control list before calling
      // onRemove(), except during map.remove(), which iterates the list directly.
      // Do not mutate that list while it is being iterated.
      if (!map.hasControl(this)) {
        for (const control of this._widgetControls) {
          map.removeControl(control);
        }
      }
      this._widgetControls = [];

      if (this._interleaved) {
        this._onRemoveInterleaved(map);
      } else {
        this._onRemoveOverlaid(map);
      }
    }

    this._deck = undefined;
    this._map = undefined;
    this._container = undefined;
  }

  private _onRemoveOverlaid(map: Map): void {
    map.off('resize', this._updateContainerSize);
    map.off('render', this._updateViewState);
    map.off('mousedown', this._handleMouseEvent);
    map.off('dragstart', this._handleMouseEvent);
    map.off('drag', this._handleMouseEvent);
    map.off('dragend', this._handleMouseEvent);
    map.off('mousemove', this._handleMouseEvent);
    map.off('mouseout', this._handleMouseEvent);
    map.off('click', this._handleMouseEvent);
    map.off('dblclick', this._handleMouseEvent);
    this._deck?.finalize();
    // Mapbox leaves removing the element to the control. A canvas that Deck does not own, such
    // as the `device` prop's, would otherwise stay in this container and stop resizing with the map.
    this._container?.remove();
    this._controlContainer?.remove();
    this._controlContainer = undefined;
  }

  private _onRemoveInterleaved(map: Map): void {
    map.off('styledata', this._handleStyleChange);
    this._resolveLayers(map, this._deck, this._props.layers, []);
    removeDeckInstance(map);
  }

  /**
   * Moves the map when deck.gl is asked to change the map view's camera, as navigation widgets
   * do. The map owns the camera, so deck.gl's own view state would be overwritten on the next
   * map render. The app's `onViewStateChange` runs first and can change the view state.
   */
  private _onViewStateChange: NonNullable<DeckProps['onViewStateChange']> = params => {
    const viewState = this._props.onViewStateChange?.(params) || params.viewState;
    if (this._map && params.viewId === MAPBOX_VIEW_ID) {
      moveMapToViewState(this._map, viewState as Parameters<typeof moveMapToViewState>[1]);
    }
    return viewState;
  };

  getDefaultPosition(): ControlPosition {
    return 'top-left';
  }

  /** Forwards the Deck.pickObject method */
  pickObject(params: Parameters<Deck['pickObject']>[0]): ReturnType<Deck['pickObject']> {
    assert(this._deck);
    return this._deck.pickObject(params);
  }

  /** Forwards the Deck.pickMultipleObjects method */
  pickMultipleObjects(
    params: Parameters<Deck['pickMultipleObjects']>[0]
  ): ReturnType<Deck['pickMultipleObjects']> {
    assert(this._deck);
    return this._deck.pickMultipleObjects(params);
  }

  /** Forwards the Deck.pickObjects method */
  pickObjects(params: Parameters<Deck['pickObjects']>[0]): ReturnType<Deck['pickObjects']> {
    assert(this._deck);
    return this._deck.pickObjects(params);
  }

  /** Remove from map and releases all resources */
  finalize() {
    if (this._map) {
      this._map.removeControl(this);
    }
  }

  /**
   * Forwards `Deck.getViewports`: the viewports of the last render, such as the map's view.
   * @param rect Optional rectangle, to return only the viewports under it.
   * @returns The viewports, or an empty list before the overlay has drawn.
   */
  getViewports(rect?: Parameters<Deck['getViewports']>[0]): Viewport[] {
    return this._deck?.isInitialized ? this._deck.getViewports(rect) : [];
  }

  /** If interleaved: true, returns base map's canvas, otherwise forwards the Deck.getCanvas method. */
  getCanvas(): HTMLCanvasElement | null {
    if (!this._map) {
      return null;
    }
    return this._interleaved ? this._map.getCanvas() : this._deck!.getCanvas();
  }

  private _handleStyleChange = () => {
    this._resolveLayers(this._map, this._deck, this._props.layers, this._props.layers);
    if (!this._map) return;

    // getProjection() returns undefined before style is loaded
    const projection = getProjection(this._map);
    if (projection) {
      // Update views to match new projection (MapView vs GlobeView)
      this._deck?.setProps({views: this._getViews(this._map)});
    }
  };

  private _updateContainerSize = () => {
    if (this._map && this._container) {
      const {clientWidth, clientHeight} = this._map.getContainer();
      Object.assign(this._container.style, {
        width: `${clientWidth}px`,
        height: `${clientHeight}px`
      });
    }
  };

  private _getViews(map: Map) {
    if (!this._props.views) {
      return getDefaultView(map);
    }
    // Check if custom views already include a 'mapbox' view
    const views = Array.isArray(this._props.views) ? this._props.views : [this._props.views];
    const hasMapboxView = views.some((v: any) => v.id === MAPBOX_VIEW_ID);
    if (hasMapboxView) {
      return this._props.views;
    }
    // Add default 'mapbox' view to custom views for consistency with interleaved mode
    return [getDefaultView(map), ...views];
  }

  private _updateViewState = () => {
    const deck = this._deck;
    const map = this._map;
    if (deck && map) {
      deck.setProps({
        views: this._getViews(map),
        viewState: getViewState(map)
      });
      // Redraw immediately if view state has changed
      if (deck.isInitialized) {
        deck.redraw();
      }
    }
  };

  // eslint-disable-next-line complexity
  private _handleMouseEvent = (event: MapMouseEvent) => {
    const deck = this._deck;
    if (!deck || !deck.isInitialized) {
      return;
    }

    const mockEvent: {
      type: string;
      deltaX?: number;
      deltaY?: number;
      offsetCenter: {x: number; y: number};
      srcEvent: MapMouseEvent;
      tapCount?: number;
    } = {
      type: event.type,
      offsetCenter: event.point,
      srcEvent: event
    };

    const lastDown = this._lastMouseDownPoint;
    if (!event.point && lastDown) {
      // drag* events do not contain a `point` field
      mockEvent.deltaX = event.originalEvent.clientX - lastDown.clientX;
      mockEvent.deltaY = event.originalEvent.clientY - lastDown.clientY;
      mockEvent.offsetCenter = {
        x: lastDown.x + mockEvent.deltaX,
        y: lastDown.y + mockEvent.deltaY
      };
    }

    switch (mockEvent.type) {
      case 'mousedown':
        deck._onPointerDown(mockEvent as unknown as MjolnirPointerEvent);
        this._lastMouseDownPoint = {
          ...event.point,
          clientX: event.originalEvent.clientX,
          clientY: event.originalEvent.clientY
        };
        break;

      case 'dragstart':
        mockEvent.type = 'panstart';
        deck._onEvent(mockEvent as unknown as MjolnirGestureEvent);
        break;

      case 'drag':
        mockEvent.type = 'panmove';
        deck._onEvent(mockEvent as unknown as MjolnirGestureEvent);
        break;

      case 'dragend':
        mockEvent.type = 'panend';
        deck._onEvent(mockEvent as unknown as MjolnirGestureEvent);
        break;

      case 'click':
        mockEvent.tapCount = 1;
        deck._onEvent(mockEvent as unknown as MjolnirGestureEvent);
        break;

      case 'dblclick':
        mockEvent.type = 'click';
        mockEvent.tapCount = 2;
        deck._onEvent(mockEvent as unknown as MjolnirGestureEvent);
        break;

      case 'mousemove':
        mockEvent.type = 'pointermove';
        deck._onPointerMove(mockEvent as unknown as MjolnirPointerEvent);
        break;

      case 'mouseout':
        mockEvent.type = 'pointerleave';
        deck._onPointerMove(mockEvent as unknown as MjolnirPointerEvent);
        break;

      default:
        return;
    }
  };
}
