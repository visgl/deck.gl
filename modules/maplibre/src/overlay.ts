// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Deck, assert} from '@deck.gl/core';
import {
  createMapLibreInterleavedDeck,
  getMapLibreDefaultParameters,
  getMapLibreDefaultView,
  getMapLibreViewState,
  MAPLIBRE_VIEW_ID,
  moveMapToViewState,
  removeMapLibreDeckInstance
} from './deck-utils';
import {getMapLibreProjection} from './compatibility';
import {resolveMapLibreLayerGroups} from './resolve-layer-groups';
import {DeckWidgetControl} from './deck-widget-control';

import type {DeckProps, LayersList, Viewport, Widget, WidgetPlacement} from '@deck.gl/core';
import type {MjolnirGestureEvent, MjolnirPointerEvent} from 'mjolnir.js';
import type {ControlPosition, IControl, Map as MapLibreMap} from 'maplibre-gl';

type MapLibreInputEvent = {
  type: string;
  originalEvent?: Event;
  point?: {x: number; y: number};
};

/**
 * Class of the element that holds every widget of an overlay. ThemeWidget in `@deck.gl/widgets`
 * applies its theme to the closest such element.
 */
const WIDGET_THEME_ROOT_CLASS = 'deck-widget-theme-root';

/** The number of overlays on each map container that mark it as the widget theme root. */
const themeRootCounts = new WeakMap<HTMLElement, number>();

/** Marks a map container as the widget theme root for one more overlay. */
function addThemeRoot(container: HTMLElement): void {
  themeRootCounts.set(container, (themeRootCounts.get(container) ?? 0) + 1);
  container.classList.add(WIDGET_THEME_ROOT_CLASS);
}

/**
 * Drops one overlay's mark on a map container. The class stays while another overlay on the map
 * still has widgets that ThemeWidget must reach.
 */
function removeThemeRoot(container: HTMLElement): void {
  const count = (themeRootCounts.get(container) ?? 1) - 1;
  if (count > 0) {
    themeRootCounts.set(container, count);
  } else {
    themeRootCounts.delete(container);
    container.classList.remove(WIDGET_THEME_ROOT_CLASS);
  }
}

/** Properties for MapLibreOverlay. */
export type MapLibreOverlayProps = Omit<
  DeckProps,
  | 'width'
  | 'height'
  | 'parent'
  | 'canvas'
  | '_customRender'
  | 'viewState'
  | 'initialViewState'
  | 'controller'
> & {
  /**
   * If true, deck.gl layers are inserted into MapLibre's layer stack and share its WebGL2 context.
   * @default false
   */
  interleaved?: boolean;
};

/**
 * How many frames deck.gl waits for a map whose camera moved. The map's frame is requested during a
 * frame and can run after deck.gl in the next one, so a map that draws needs two.
 */
const MAX_DEFERRED_FRAMES = 2;

/** Renders deck.gl layers over a MapLibre map and synchronizes with its camera. */
export default class MapLibreOverlay implements IControl {
  private _props: MapLibreOverlayProps;
  /**
   * The Deck that draws the layers. Private on purpose: the overlay owns its props, and keeps
   * them in sync with the map's camera, canvas and lifecycle, so a public Deck would be a second
   * way to set props that bypasses the overlay. Expose what callers need by forwarding read-only
   * Deck methods, as the picking methods, `getCanvas` and `getViewports` do.
   */
  private _deck?: Deck<any>;
  private _map?: MapLibreMap;
  private _container?: HTMLDivElement;
  /** Empty MapLibre control-slot placeholder; the canvas is mounted separately in `_container`. */
  private _controlContainer?: HTMLDivElement;
  /** Layers whose groups were last resolved into the map, while a newer resolve is deferred */
  private _appliedLayers?: LayersList;
  private readonly _interleaved: boolean;
  /**
   * The map controls that hold the widgets with `viewId: 'maplibre'`, one for each placement in
   * use. A control stays on the map until the overlay is removed, so its widgets keep their slot
   * among the map's controls when the widgets change.
   */
  private _widgetControls: Partial<Record<WidgetPlacement, DeckWidgetControl>> = {};
  /** The widgets whose `_container` prop this overlay set to one of its widget controls. */
  private _widgetsInControls = new Set<Widget<any>>();

  /** Whether the map's camera moved since the map last drew, so the map draws it next. */
  private _mapMoved = false;
  /** Whether the map's last frame moved the camera and a drag, zoom or transition continues. */
  private _mapKeepsMoving = false;
  /** Whether the map is drawing now, in overlaid mode. */
  private _isMapRendering = false;
  /** Why deck.gl needs to draw with the map's next frame, in overlaid mode. */
  private _deferredRedrawReason?: string;
  /** How many deck.gl frames have waited for the map's next frame, in overlaid mode. */
  private _deferredFrameCount = 0;

  private _lastMouseDownPoint?: {x: number; y: number; clientX: number; clientY: number};

  /** Creates a MapLibre overlay. */
  constructor(props: MapLibreOverlayProps) {
    const {interleaved = false} = props;
    this._interleaved = interleaved;
    this._props = this._filterProps(props);
  }

  private _filterProps(props: MapLibreOverlayProps): MapLibreOverlayProps {
    const {interleaved: _, useDevicePixels, device, ...deckProps} = props;
    if (!this._interleaved) {
      if (useDevicePixels !== undefined) {
        Object.assign(deckProps, {useDevicePixels});
      }
      if (device !== undefined) {
        Object.assign(deckProps, {device});
      }
    }
    return deckProps as MapLibreOverlayProps;
  }

  /** Updates partial properties of the underlying Deck instance. */
  setProps(props: MapLibreOverlayProps): void {
    if (this._interleaved && props.layers) {
      this._resolveLayerGroups(this._props.layers, props.layers);
    }

    // Before deck.setProps, so that WidgetManager mounts new widgets in the map's control corners
    if (props.widgets !== undefined) {
      this._processWidgets(props.widgets);
    }

    Object.assign(this._props, this._filterProps(props));

    if (this._deck && this._map) {
      this._deck.setProps({
        ...this._props,
        onViewStateChange: this._onViewStateChange,
        views: this._getViews(this._map),
        parameters: {
          ...getMapLibreDefaultParameters(this._map, this._interleaved),
          ...this._props.parameters
        }
      });
    }
  }

  /** Called when the control is added to a map. */
  onAdd(map: MapLibreMap): HTMLDivElement {
    this._map = map;
    // Widgets with viewId: 'maplibre' sit in the map's control corners, outside deck.gl's widget
    // container. ThemeWidget themes this element instead, as it holds every widget.
    addThemeRoot(map.getContainer());
    try {
      // Before Deck is created, so that WidgetManager mounts these widgets in the map's corners
      this._processWidgets(this._props.widgets);
      return this._interleaved ? this._onAddInterleaved(map) : this._onAddOverlaid(map);
    } catch (error) {
      this._removeWidgetControls(map);
      if (this._deck) {
        if (this._interleaved) {
          this._onRemoveInterleaved(map);
        } else {
          this._onRemoveOverlaid(map);
        }
      }
      this._deck = undefined;
      this._map = undefined;
      this._container = undefined;
      throw error;
    }
  }

  /** Called when the control is removed from a map. */
  onRemove(_map: MapLibreMap): void {
    const map = this._map;

    if (map) {
      this._removeWidgetControls(map);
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

  /**
   * Puts the widgets with `viewId: 'maplibre'` in the map's control corners. Sets the `_container`
   * prop of each to the control for its placement, so that WidgetManager mounts it there. The
   * control is added to the map the first time a widget uses its placement.
   */
  private _processWidgets(widgets: (Widget<any> | null | undefined)[] | undefined): void {
    const map = this._map;
    if (!map) return;

    const widgetsInControls = new Set<Widget<any>>();
    for (const widget of widgets ?? []) {
      if (widget?.viewId !== MAPLIBRE_VIEW_ID) {
        continue;
      }
      // WidgetManager's default placement
      const {placement = 'top-left'} = widget;
      let control = this._widgetControls[placement];
      if (!control) {
        control = new DeckWidgetControl(placement);
        // Calls control.onAdd, which creates the control's widget container
        map.addControl(control, control.getDefaultPosition());
        this._widgetControls[placement] = control;
      }
      widget.props._container = control.widgetContainer;
      widgetsInControls.add(widget);
    }

    // A widget that leaves the overlay must not mount in its controls if the app passes it to
    // another Deck. A live widget replaced by a new instance with its id gets the container back
    // from the new instance's props.
    for (const widget of this._widgetsInControls) {
      if (!widgetsInControls.has(widget)) {
        widget.props._container = null;
      }
    }
    this._widgetsInControls = widgetsInControls;
  }

  /**
   * Removes the widget controls from the map and this overlay's mark on the map container, and
   * releases the widgets that were mounted in the controls.
   */
  private _removeWidgetControls(map: MapLibreMap): void {
    // MapLibre removes the overlay from its control list before calling onRemove(), except during
    // map.remove(), which iterates the list directly and removes the widget controls itself. Do
    // not mutate that list while it is being iterated.
    const widgetControls = Object.values(this._widgetControls);
    if (widgetControls.length > 0 && !map.hasControl(this)) {
      for (const control of widgetControls) {
        map.removeControl(control);
      }
    }
    this._widgetControls = {};
    removeThemeRoot(map.getContainer());
    // The controls are gone, so a widget passed to another Deck later must not mount in them
    for (const widget of this._widgetsInControls) {
      widget.props._container = null;
    }
    this._widgetsInControls.clear();
  }

  /**
   * Moves the map when deck.gl is asked to change the map view's camera, as navigation widgets
   * do. The map owns the camera, so deck.gl's own view state would be overwritten on the next
   * map render. The app's `onViewStateChange` runs first and can change the view state.
   */
  private _onViewStateChange: NonNullable<DeckProps['onViewStateChange']> = params => {
    const viewState = this._props.onViewStateChange?.(params) || params.viewState;
    if (this._map && params.viewId === MAPLIBRE_VIEW_ID) {
      moveMapToViewState(this._map, viewState as Parameters<typeof moveMapToViewState>[1]);
    }
    return viewState;
  };

  /** Default control position. */
  getDefaultPosition(): ControlPosition {
    return 'top-left';
  }

  /** Forwards to Deck.pickObject. */
  pickObject(params: Parameters<Deck['pickObject']>[0]): ReturnType<Deck['pickObject']> {
    assert(this._deck);
    return this._deck.pickObject(params);
  }

  /** Forwards to Deck.pickMultipleObjects. */
  pickMultipleObjects(
    params: Parameters<Deck['pickMultipleObjects']>[0]
  ): ReturnType<Deck['pickMultipleObjects']> {
    assert(this._deck);
    return this._deck.pickMultipleObjects(params);
  }

  /** Forwards to Deck.pickObjects. */
  pickObjects(params: Parameters<Deck['pickObjects']>[0]): ReturnType<Deck['pickObjects']> {
    assert(this._deck);
    return this._deck.pickObjects(params);
  }

  /** Removes the control from its map and releases resources. */
  finalize(): void {
    this._map?.removeControl(this);
  }

  /**
   * Forwards `Deck.getViewports`: the viewports of the last render, such as the map's view.
   * @param rect Optional rectangle, to return only the viewports under it.
   * @returns The viewports, or an empty list before the overlay has drawn.
   */
  getViewports(rect?: Parameters<Deck['getViewports']>[0]): Viewport[] {
    return this._deck?.isInitialized ? this._deck.getViewports(rect) : [];
  }

  /** Returns the basemap canvas in interleaved mode and Deck's canvas otherwise. */
  getCanvas(): HTMLCanvasElement | null {
    if (!this._map) {
      return null;
    }
    return this._interleaved ? this._map.getCanvas() : this._deck!.getCanvas();
  }

  private _onAddOverlaid(map: MapLibreMap): HTMLDivElement {
    const container = document.createElement('div');
    Object.assign(container.style, {
      position: 'absolute',
      left: 0,
      top: 0,
      textAlign: 'initial',
      pointerEvents: 'none'
    });
    this._container = container;

    this._deck = new Deck<any>({
      ...this._props,
      onViewStateChange: this._onViewStateChange,
      parent: container,
      _customRender: this._drawOverlaid,
      deviceProps: {
        ...this._props.deviceProps,
        // Overlay picking APIs are synchronous.
        type: this._props.deviceProps?.type ?? 'webgl',
        createCanvasContext: {
          ...(typeof this._props.deviceProps?.createCanvasContext === 'object'
            ? this._props.deviceProps.createCanvasContext
            : undefined),
          pixelSizeSource: 'css-dpr'
        }
      },
      parameters: {
        ...getMapLibreDefaultParameters(map, false),
        ...this._props.parameters
      },
      views: this._getViews(map),
      viewState: getMapLibreViewState(map)
    });

    map.on('resize', this._updateContainerSize);
    map.on('move', this._onMapMove);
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
    // Directly after the map's canvas, so deck.gl draws above the map and below everything
    // MapLibre adds later: markers, popups and controls. A canvas inside a control corner would
    // cover them, so the requested control slot gets an empty element. A later overlay goes
    // after the earlier ones, so it still draws on top of them.
    container.dataset.deckOverlaid = '';
    let previous: Element = map.getCanvas();
    while ((previous.nextElementSibling as HTMLElement | null)?.dataset.deckOverlaid === '') {
      previous = previous.nextElementSibling!;
    }
    previous.after(container);
    this._controlContainer = document.createElement('div');
    return this._controlContainer;
  }

  private _onAddInterleaved(map: MapLibreMap): HTMLDivElement {
    this._deck = createMapLibreInterleavedDeck(map, {
      ...this._props,
      onViewStateChange: this._onViewStateChange,
      views: this._getViews(map),
      parameters: {
        ...getMapLibreDefaultParameters(map, true),
        ...this._props.parameters
      }
    });

    map.on('styledata', this._handleStyleChange);
    this._resolveLayerGroups([], this._props.layers);

    return document.createElement('div');
  }

  private _onRemoveOverlaid(map: MapLibreMap): void {
    map.off('resize', this._updateContainerSize);
    map.off('move', this._onMapMove);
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
    // MapLibre leaves removing the element to the control. A canvas that Deck does not own, such
    // as the `device` prop's, would otherwise stay in this container and stop resizing with the map.
    this._container?.remove();
    this._controlContainer?.remove();
    this._controlContainer = undefined;
  }

  private _onRemoveInterleaved(map: MapLibreMap): void {
    map.off('styledata', this._handleStyleChange);
    map.off('sourcedata', this._handleSourceData);
    const appliedLayers = this._appliedLayers ?? this._props.layers;
    this._appliedLayers = undefined;
    try {
      resolveMapLibreLayerGroups(map, appliedLayers, []);
    } finally {
      removeMapLibreDeckInstance(map);
    }
  }

  /** Resolves layer groups now, or once the style and its sources finish loading. */
  private _resolveLayerGroups(oldLayers?: LayersList, newLayers?: LayersList): void {
    const map = this._map;
    if (!map) {
      return;
    }

    map.off('sourcedata', this._handleSourceData);
    if (map.isStyleLoaded()) {
      resolveMapLibreLayerGroups(map, this._appliedLayers ?? oldLayers, newLayers);
      this._appliedLayers = undefined;
    } else {
      // `map.isStyleLoaded()` also waits for sources and tiles, so the last `styledata` event can
      // fire before layer groups can be added. Retry once a `sourcedata` event finds it loaded.
      this._appliedLayers ??= oldLayers;
      map.on('sourcedata', this._handleSourceData);
    }
  }

  private _handleSourceData = () => {
    if (this._map?.isStyleLoaded()) {
      this._resolveLayerGroups(this._props.layers, this._props.layers);
    }
  };

  private _handleStyleChange = () => {
    this._resolveLayerGroups(this._props.layers, this._props.layers);
    if (!this._map) {
      return;
    }

    if (getMapLibreProjection(this._map)) {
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

  private _getViews(map: MapLibreMap): any {
    if (!this._props.views) {
      return getMapLibreDefaultView(map);
    }

    const views = Array.isArray(this._props.views) ? this._props.views : [this._props.views];
    const hasMapLibreView = views.some((view: any) => view.id === MAPLIBRE_VIEW_ID);
    if (hasMapLibreView) {
      return this._props.views;
    }
    return [getMapLibreDefaultView(map), ...views];
  }

  /** Records that the camera moved. The map draws it in its next frame. */
  private _onMapMove = () => {
    this._mapMoved = true;
  };

  /**
   * Draws the overlaid Deck. While the map moves, both draw in the map's frame. A separate deck.gl
   * frame would use the last camera, and be drawn over before it is shown.
   */
  private _drawOverlaid = (redrawReason: string) => {
    const map = this._map;
    if (map && !this._isMapRendering && (this._mapMoved || this._mapKeepsMoving)) {
      if (this._deferredFrameCount < MAX_DEFERRED_FRAMES) {
        this._deferredFrameCount++;
        this._deferredRedrawReason = redrawReason;
        map.triggerRepaint();
        return;
      }
      // The map is not drawing, for example because it has no style
      this._mapMoved = false;
      this._mapKeepsMoving = false;
    }
    this._deferredFrameCount = 0;
    this._deck?._drawLayers(redrawReason);
  };

  /** Draws the overlaid Deck with the camera the map just drew, so the two stay aligned. */
  private _updateViewState = () => {
    const deck = this._deck;
    const map = this._map;
    if (deck && map) {
      // A map in a drag that is held still is moving, but draws no frames
      this._mapKeepsMoving = this._mapMoved && map.isMoving();
      this._mapMoved = false;
      deck.setProps({
        views: this._getViews(map),
        viewState: getMapLibreViewState(map)
      });
      if (deck.isInitialized) {
        const redrawReason = this._deferredRedrawReason;
        this._deferredRedrawReason = undefined;
        this._deferredFrameCount = 0;
        this._isMapRendering = true;
        try {
          deck.redraw(redrawReason);
        } finally {
          this._isMapRendering = false;
        }
      }
    }
  };

  // eslint-disable-next-line complexity
  private _handleMouseEvent = (event: MapLibreInputEvent) => {
    const deck = this._deck;
    if (!deck || !deck.isInitialized) {
      return;
    }

    const mockEvent: {
      type: string;
      deltaX?: number;
      deltaY?: number;
      offsetCenter: {x: number; y: number};
      srcEvent: MapLibreInputEvent;
      tapCount?: number;
    } = {
      type: event.type,
      offsetCenter: event.point || {x: 0, y: 0},
      srcEvent: event
    };

    const lastDown = this._lastMouseDownPoint;
    if (!event.point && lastDown && event.originalEvent instanceof MouseEvent) {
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
        if (!(event.originalEvent instanceof MouseEvent)) {
          return;
        }
        this._lastMouseDownPoint = {
          ...mockEvent.offsetCenter,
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
