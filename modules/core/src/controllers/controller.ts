// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/* eslint-disable max-statements, complexity */
import TransitionManager, {TransitionProps, type TransitionTarget} from './transition-manager';
import LinearInterpolator from '../transitions/linear-interpolator';
import {IViewState, type ConstraintContext} from './view-state';
import type {MaxBoundsPadding} from './utils';
import {ConstructorOf} from '../types/types';
import {deepEqual} from '../utils/deep-equal';

import type Viewport from '../viewports/viewport';

import type {
  EventManager,
  MjolnirEvent,
  MjolnirGestureEvent,
  MjolnirWheelEvent,
  MjolnirKeyEvent
} from 'mjolnir.js';
import type {Timeline} from '@luma.gl/engine';
import {worldToPixels} from '@math.gl/geospatial/web-mercator';

const NO_TRANSITION_PROPS = {
  transitionDuration: 0
} as const;

const DEFAULT_INERTIA = 300;
const REBOUND_DURATION = 300;
const INERTIA_EASING = (t: number): number => 1 - (1 - t) * (1 - t);
const EASE_OUT_EXPONENTIAL = (t: number): number => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
const EVENT_TYPES = {
  WHEEL: ['wheel'],
  PAN: ['panstart', 'panmove', 'panend'],
  PINCH: ['pinchstart', 'pinchmove', 'pinchend'],
  MULTI_PAN: ['multipanstart', 'multipanmove', 'multipanend'],
  DOUBLE_CLICK: ['dblclick'],
  DOUBLE_CLICK_DRAG: [
    'dblclickdragstart',
    'dblclickdragmove',
    'dblclickdragend',
    'dblclickdragcancel'
  ],
  KEYBOARD: ['keydown']
} as const;

/** Configuration of how user input is handled */
export type ControllerOptions = {
  /** Enable zooming with mouse wheel. Default `true`. */
  scrollZoom?:
    | boolean
    | {
        /** Scaler that translates wheel delta to the change of viewport scale. Default `0.01`. */
        speed?: number;
        /** Smoothly transition to the new zoom. If enabled, will provide a slightly lagged but smoother experience. Default `false`. */
        smooth?: boolean;
      };
  /** Enable panning with pointer drag. Default `true` */
  dragPan?: boolean;
  /** Enable rotating with pointer drag. Default `true` */
  dragRotate?: boolean;
  /** Enable zooming with double click. Default `false`. Enabling adds ~300ms latency to click events. */
  doubleClickZoom?: boolean;
  /** Enable zooming with double click/tap and drag. Default `false`. Enabling adds ~300ms latency to click events. */
  doubleClickDragZoom?: boolean;
  /** Enable zooming with multi-touch pinch. Default `true` */
  touchZoom?: boolean;
  /** Enable rotating with multi-touch. Default `false`.
   * @deprecated Use `multiTouchDrag: 'rotate'`.
   */
  touchRotate?: boolean;
  /** Behavior of two-pointer translation gestures. Default disabled. */
  multiTouchDrag?: 'pan' | 'rotate' | null;
  /** Enable gestures synthesized from trackpad input. Default `false`. */
  trackpadGesture?: boolean;
  /** Enable interaction with keyboard. Default `true`. */
  keyboard?:
    | boolean
    | {
        /** Speed of zoom using +/- keys. Default `2` */
        zoomSpeed?: number;
        /** Speed of movement using arrow keys, in pixels. */
        moveSpeed?: number;
        /** Speed of rotation using shift + left/right arrow keys, in degrees. Default 15. */
        rotateSpeedX?: number;
        /** Speed of rotation using shift + up/down arrow keys, in degrees. Default 10. */
        rotateSpeedY?: number;
      };
  /** Drag behavior without pressing function keys, one of `pan` and `rotate`. */
  dragMode?: 'pan' | 'rotate';
  /**
   * Globe navigation behavior. `'map'` preserves bearing while panning and zooming.
   * `'ball'` rotates the camera frame freely through the poles. Default `'map'`.
   * Only used by GlobeController. Explicit rotation gestures are unchanged.
   */
  navigation?: 'map' | 'ball';
  /** Screen position that remains fixed while zooming. Default `'pointer'`. */
  zoomAround?: 'center' | 'pointer';
  /** Enable inertia after panning/pinching. If a number is provided, indicates the duration of time over which the velocity reduces to zero, in milliseconds. Default `false`. */
  inertia?: boolean | number;
  /** Bounding box of content that the controller is constrained in */
  maxBounds?:
    | [min: [number, number], max: [number, number]]
    | [min: [number, number, number], max: [number, number, number]]
    | null;
  /**
   * Padding inside the viewport when fitting `maxBounds`, in the shape of
   * `{left, right, top, bottom}` where each value is either a relative (e.g. `'50%'`)
   * or absolute pixels. These values support the same CSS-style expressions
   * (numbers/percentages/`px` with parentheses and `calc()` addition/subtraction)
   * as view `x`, `y`, `width`, `height`, and `padding`. This can be used to move
   * the target rectangle away from the center of the viewport. Default `0`.
   */
  maxBoundsPadding?: MaxBoundsPadding;
  /** Enables elastic constraints during continuous interaction. Default `false`. */
  rubberBand?: boolean;
};

/**
 * The controller options that controller states keep beside the camera. `ViewManager` leaves them
 * out of the view state it reports to the app, unless the app's view state has them.
 *
 * When a controller state starts to keep another option, add it here. The "controller states add
 * only known keys" test fails until the new key is listed here or as view state.
 */
export const CONTROLLER_STATE_OPTIONS = [
  'maxBounds',
  'maxBoundsPadding',
  'navigation',
  'rubberBand'
] as const satisfies readonly (keyof ControllerOptions)[];

export type ControllerProps = {
  /** Identifier of the controller */
  id: string;
  /** Viewport x position */
  x: number;
  /** Viewport y position */
  y: number;
  /** Viewport width */
  width: number;
  /** Viewport height */
  height: number;
} & ControllerOptions &
  TransitionProps;

/** The state of a controller */
export type InteractionState = {
  /** If the view state is in transition */
  inTransition?: boolean;
  /** If the user is dragging */
  isDragging?: boolean;
  /** If the view is being panned, either from user input or transition */
  isPanning?: boolean;
  /** If the view is being rotated, either from user input or transition */
  isRotating?: boolean;
  /** If the view is being zoomed, either from user input or transition */
  isZooming?: boolean;
  /** World coordinate [lng, lat, altitude] of rotation pivot point when rotating */
  rotationPivotPosition?: [number, number, number];
};

/** Parameters passed to the onViewStateChange callback */
export type ViewStateChangeParameters<ViewStateT = any> = {
  viewId: string;
  /** The next view state, either from user input or transition */
  viewState: ViewStateT;
  /** Object describing the nature of the view state change */
  interactionState: InteractionState;
  /** The current view state */
  oldViewState?: ViewStateT;
};

const pinchEventWorkaround: any = {};

export default abstract class Controller<ControllerState extends IViewState<ControllerState>> {
  abstract get ControllerState(): ConstructorOf<ControllerState>;
  abstract get transition(): TransitionProps;

  // @ts-expect-error (2564) - not assigned in the constructor
  protected props: ControllerProps;
  protected state: Record<string, any> = {};

  protected transitionManager: TransitionManager<ControllerState>;
  protected eventManager: EventManager;
  protected onViewStateChange: (params: ViewStateChangeParameters) => void;
  protected onStateChange: (state: InteractionState) => void;
  protected makeViewport: (opts: Record<string, any>) => Viewport;
  protected pickPosition?: (x: number, y: number) => {coordinate?: number[] | null} | null;

  private _controllerState?: ControllerState;
  private _events: Record<string, boolean> = {};
  private _interactionState: InteractionState = {
    isDragging: false
  };
  private _customEvents: string[] = [];
  private _eventStartBlocked: any = null;
  private _panMove: boolean = false;
  private _multiPanMode: 'pan' | 'rotate' | null = null;
  private _multiPanStartCenter: {x: number; y: number} | null = null;
  private _doubleClickDragAnchor: [number, number] | null = null;
  private _suppressDoubleClickUntil: number = 0;

  protected invertPan: boolean = false;
  protected dragMode: 'pan' | 'rotate' = 'rotate';
  protected inertia: number = 0;
  protected scrollZoom: boolean | {speed?: number; smooth?: boolean} = true;
  protected dragPan: boolean = true;
  protected dragRotate: boolean = true;
  protected doubleClickZoom: boolean = true;
  protected doubleClickDragZoom: boolean = true;
  protected touchZoom: boolean = true;
  protected touchRotate: boolean = false;
  protected multiTouchDrag: 'pan' | 'rotate' | null = null;
  protected trackpadGesture: boolean = false;
  protected zoomAround: 'center' | 'pointer' = 'pointer';
  protected keyboard:
    | boolean
    | {
        zoomSpeed?: number; //  speed of zoom using +/- keys. Default 2.
        moveSpeed?: number; //  speed of movement using arrow keys, in pixels.
        rotateSpeedX?: number; //  speed of rotation using shift + left/right arrow keys, in degrees. Default 15.
        rotateSpeedY?: number; //  speed of rotation using shift + up/down arrow keys, in degrees. Default 10.
      } = true;

  constructor(opts: {
    timeline: Timeline;
    eventManager: EventManager;
    makeViewport: (opts: Record<string, any>) => Viewport;
    onViewStateChange: (params: ViewStateChangeParameters) => void;
    onStateChange: (state: InteractionState) => void;
    pickPosition?: (x: number, y: number) => {coordinate?: number[] | null} | null;
  }) {
    this.transitionManager = new TransitionManager<ControllerState>({
      ...opts,
      getControllerState: (props, constraintContext) =>
        new this.ControllerState({
          ...props,
          constraintContext,
          makeViewport: opts.makeViewport
        }),
      onViewStateChange: this._onTransition.bind(this),
      onStateChange: this._setInteractionState.bind(this)
    });

    this.handleEvent = this.handleEvent.bind(this);

    this.eventManager = opts.eventManager;
    this.onViewStateChange = opts.onViewStateChange || (() => {});
    this.onStateChange = opts.onStateChange || (() => {});
    this.makeViewport = opts.makeViewport;
    this.pickPosition = opts.pickPosition;
  }

  set events(customEvents) {
    this.toggleEvents(this._customEvents, false);
    this.toggleEvents(customEvents, true);
    this._customEvents = customEvents;
    // Make sure default events are not overwritten
    if (this.props) {
      this.setProps(this.props);
    }
  }

  finalize() {
    for (const eventName in this._events) {
      if (this._events[eventName]) {
        // @ts-ignore (2345) event type string cannot be assifned to enum
        // eslint-disable-next-line @typescript-eslint/unbound-method
        this.eventManager?.off(eventName, this.handleEvent);
      }
    }
    this.transitionManager.finalize();
  }

  /**
   * Callback for events
   */
  handleEvent(event: MjolnirEvent) {
    // Force recalculate controller state
    this._controllerState = undefined;
    const eventStartBlocked = this._eventStartBlocked;

    switch (event.type) {
      case 'panstart':
        return eventStartBlocked ? false : this._onPanStart(event);
      case 'panmove':
        return this._onPan(event);
      case 'panend':
        return this._onPanEnd(event);
      case 'pinchstart':
        return eventStartBlocked || !this._isTrackpadGestureAllowed(event)
          ? false
          : this._onPinchStart(event);
      case 'pinchmove':
        return this._isTrackpadGestureAllowed(event) ? this._onPinch(event) : false;
      case 'pinchend':
        return this._isTrackpadGestureAllowed(event) ? this._onPinchEnd(event) : false;
      case 'multipanstart':
        return eventStartBlocked ? false : this._onMultiPanStart(event);
      case 'multipanmove':
        return this._onMultiPan(event);
      case 'multipanend':
        return this._onMultiPanEnd(event);
      case 'dblclick':
        return this._onDoubleClick(event);
      case 'dblclickdragstart':
        return eventStartBlocked ? false : this._onDoubleClickDragStart(event);
      case 'dblclickdragmove':
        return this._onDoubleClickDrag(event);
      case 'dblclickdragend':
      case 'dblclickdragcancel':
        return this._onDoubleClickDragEnd(event);
      case 'wheel':
        return this._onWheel(event as MjolnirWheelEvent);
      case 'keydown':
        return this._onKeyDown(event as MjolnirKeyEvent);
      default:
        return false;
    }
  }

  /* Event utils */
  // Event object: http://hammerjs.github.io/api/#event-object
  get controllerState(): ControllerState {
    this._controllerState =
      this._controllerState ||
      new this.ControllerState({
        makeViewport: this.makeViewport,
        ...this.props,
        ...this.state,
        // An interrupted elastic transition starts from a displayed frame. Resolve
        // its overshoot on the same edge, as on release, before the next input.
        constraintContext:
          this.props.rubberBand && this._interactionState.inTransition
            ? {mode: 'rebound'}
            : undefined
      });
    return this._controllerState;
  }

  getCenter(event: MjolnirGestureEvent | MjolnirWheelEvent): [number, number] {
    const {x, y} = this.props;
    const {offsetCenter} = event;
    return [offsetCenter.x - x, offsetCenter.y - y];
  }

  /** Resolves the zoom anchor for pointer-based controls. */
  protected getZoomPosition(position: [number, number]): [number, number] {
    if (this.zoomAround === 'pointer') {
      return position;
    }

    const viewport = this.makeViewport(this.controllerState.getViewportProps());
    const [centerX, centerY] = worldToPixels(viewport.center, viewport.pixelProjectionMatrix);
    return [centerX, centerY];
  }

  isPointInBounds(pos: [number, number], event: MjolnirEvent): boolean {
    const {width, height} = this.props;
    if (event && event.handled) {
      return false;
    }

    const inside = pos[0] >= 0 && pos[0] <= width && pos[1] >= 0 && pos[1] <= height;
    if (inside && event) {
      event.stopPropagation();
    }
    return inside;
  }

  isFunctionKeyPressed(event: MjolnirEvent): boolean {
    const {srcEvent} = event;
    return Boolean(srcEvent.metaKey || srcEvent.altKey || srcEvent.ctrlKey || srcEvent.shiftKey);
  }

  isDragging(): boolean {
    return this._interactionState.isDragging || false;
  }

  // When a multi-touch event ends, e.g. pinch, not all pointers are lifted at the same time.
  // This triggers a brief `pan` event.
  // Calling this method will temporarily disable *start events to avoid conflicting transitions.
  blockEvents(timeout: number): void {
    /* global setTimeout */
    const timer = setTimeout(() => {
      if (this._eventStartBlocked === timer) {
        this._eventStartBlocked = null;
      }
    }, timeout);
    this._eventStartBlocked = timer;
  }

  /**
   * Extract interactivity options
   */
  setProps(props: ControllerProps) {
    if (props.maxBoundsPadding === undefined) {
      props.maxBoundsPadding = null;
    }
    if (props.dragMode) {
      this.dragMode = props.dragMode;
    }
    const oldProps = this.props;
    this.props = props;

    if (!('transitionInterpolator' in props)) {
      // Add default transition interpolator
      props.transitionInterpolator = this._getTransitionProps().transitionInterpolator;
    }

    this.transitionManager.processViewStateChange(props);

    const {inertia} = props;
    this.inertia = Number.isFinite(inertia)
      ? (inertia as number)
      : inertia === true
        ? DEFAULT_INERTIA
        : 0;

    // TODO - make sure these are not reset on every setProps
    const {
      scrollZoom = true,
      dragPan = true,
      dragRotate = true,
      doubleClickZoom = true,
      doubleClickDragZoom = false,
      touchZoom = true,
      touchRotate = false,
      multiTouchDrag = touchRotate ? 'rotate' : null,
      trackpadGesture = false,
      zoomAround = 'pointer',
      keyboard = true
    } = props;

    // Register/unregister events
    const isInteractive = Boolean(this.onViewStateChange);
    this.toggleEvents(EVENT_TYPES.WHEEL, isInteractive && scrollZoom);
    // We always need the pan events to set the correct isDragging state, even if dragPan & dragRotate are both false
    this.toggleEvents(EVENT_TYPES.PAN, isInteractive);
    this.toggleEvents(
      EVENT_TYPES.PINCH,
      isInteractive && (touchZoom || multiTouchDrag === 'rotate')
    );
    this.toggleEvents(EVENT_TYPES.MULTI_PAN, isInteractive && Boolean(multiTouchDrag));
    this.toggleEvents(EVENT_TYPES.DOUBLE_CLICK, isInteractive && doubleClickZoom);
    this.toggleEvents(EVENT_TYPES.DOUBLE_CLICK_DRAG, isInteractive && doubleClickDragZoom);
    this.toggleEvents(EVENT_TYPES.KEYBOARD, isInteractive && keyboard);

    // Interaction toggles
    this.scrollZoom = scrollZoom;
    this.dragPan = dragPan;
    this.dragRotate = dragRotate;
    this.doubleClickZoom = doubleClickZoom;
    this.doubleClickDragZoom = doubleClickDragZoom;
    this.touchZoom = touchZoom;
    this.touchRotate = multiTouchDrag === 'rotate';
    this.multiTouchDrag = multiTouchDrag;
    this.trackpadGesture = trackpadGesture;
    this.zoomAround = zoomAround;
    this.keyboard = keyboard;

    // Normalize view state if maxBounds is defined
    const constraintChanged =
      !oldProps ||
      oldProps.height !== props.height ||
      oldProps.width !== props.width ||
      oldProps.maxBounds !== props.maxBounds ||
      oldProps.maxBoundsPadding !== props.maxBoundsPadding;
    if (constraintChanged && props.maxBounds) {
      // Constraint inputs changed, try re-normalize the props
      const controllerState = new this.ControllerState({...props, makeViewport: this.makeViewport});
      const normalizedProps = controllerState.getViewportProps();
      const changed = Object.keys(normalizedProps).some(
        key => !deepEqual(normalizedProps[key], props[key], 1)
      );
      if (changed) {
        // some props are updated after normalization
        this.updateViewport(controllerState);
      }
    }
  }

  updateTransition() {
    this.transitionManager.updateTransition();
  }

  /** Cancel active gestures and inertia before changing navigation behavior. */
  protected _cancelInteraction(): void {
    this.state = {};
    this._controllerState = undefined;
    this._panMove = false;
    this._resetMultiPan();
    this._doubleClickDragAnchor = null;
    if (this._eventStartBlocked) {
      clearTimeout(this._eventStartBlocked);
      this._eventStartBlocked = null;
    }
    this.transitionManager.finalize();
    this._setInteractionState({
      isDragging: false,
      isPanning: false,
      isRotating: false,
      isZooming: false
    });
  }

  /** Experimental. Returns the destination and remaining time of the active transition, or null. */
  _getTransitionTarget(): TransitionTarget | null {
    // Honor overrides of the method shipped in v10 alpha.
    return this.getTransitionTarget();
  }

  /** @deprecated Use _getTransitionTarget() to read the active transition destination. */
  getTransitionTarget(): TransitionTarget | null {
    return this.transitionManager.getTransitionTarget();
  }

  toggleEvents(eventNames, enabled) {
    if (this.eventManager) {
      eventNames.forEach(eventName => {
        if (this._events[eventName] !== enabled) {
          this._events[eventName] = enabled;
          if (enabled) {
            // eslint-disable-next-line @typescript-eslint/unbound-method
            this.eventManager.on(eventName, this.handleEvent);
          } else {
            // eslint-disable-next-line @typescript-eslint/unbound-method
            this.eventManager.off(eventName, this.handleEvent);
          }
        }
      });
    }
  }

  // Private Methods

  /**
   * Format viewport state and invoke the change callback.
   * @param oldViewState - Optional snapshot from before a controller configuration change.
   */
  protected updateViewport(
    newControllerState: ControllerState,
    extraProps: Record<string, any> | null = null,
    interactionState: InteractionState = {},
    oldViewState?: Record<string, any>
  ) {
    const viewState = {...newControllerState.getViewportProps(), ...extraProps};

    // TODO - to restore diffing, we need to include interactionState
    const changed = this.controllerState !== newControllerState;
    // const oldViewState = this.controllerState.getViewportProps();
    // const changed = Object.keys(viewState).some(key => oldViewState[key] !== viewState[key]);

    this.state = newControllerState.getState();
    this._setInteractionState(interactionState);

    if (changed) {
      if (this.onViewStateChange) {
        this.onViewStateChange({
          viewState,
          interactionState: this._interactionState,
          oldViewState: oldViewState ?? this.controllerState.getViewportProps(),
          viewId: this.props.id
        });
      }
    }
  }

  private _onTransition(params: {
    viewState: Record<string, any>;
    oldViewState: Record<string, any>;
  }) {
    this.onViewStateChange({
      ...params,
      interactionState: this._interactionState,
      viewId: this.props.id
    });
  }

  private _setInteractionState(newStates: InteractionState) {
    Object.assign(this._interactionState, newStates);
    this.onStateChange(this._interactionState);
  }

  /** Maps a semantic input lifecycle to the constraint policy seen by controller state. */
  protected _getConstraintContext(
    _action: 'pan' | 'rotate' | 'zoom',
    phase: 'start' | 'update' | 'end'
  ): ConstraintContext {
    if (!this.props.rubberBand) {
      return {mode: 'hard'};
    }
    return {mode: phase === 'update' ? 'elastic' : phase === 'end' ? 'rebound' : 'hard'};
  }

  /** Returns a rebound transition when hard resolution changed the displayed viewport props. */
  protected _getReboundTransition(
    constraintContext: ConstraintContext,
    nextControllerState: ControllerState
  ): TransitionProps | null {
    if (constraintContext.mode !== 'rebound') {
      return null;
    }

    const nextViewportProps = nextControllerState.getViewportProps();
    // At interaction end controllerState is reconstructed without the preceding elastic context.
    // Compare the hard-resolved destination with the displayed props to detect visible overshoot.
    const shouldRebound = Object.keys(nextViewportProps).some(
      key => !deepEqual(this.props[key], nextViewportProps[key], 1)
    );
    return shouldRebound
      ? {
          ...this._getTransitionProps(),
          transitionDuration: REBOUND_DURATION,
          transitionEasing: EASE_OUT_EXPONENTIAL
        }
      : null;
  }

  /* Event handlers */
  // Default handler for the `panstart` event.
  protected _onPanStart(event: MjolnirGestureEvent): boolean {
    const pos = this.getCenter(event);
    if (!this.isPointInBounds(pos, event)) {
      return false;
    }
    let alternateMode = this.isFunctionKeyPressed(event) || event.rightButton || false;
    if (this.invertPan || this.dragMode === 'pan') {
      // invertPan is replaced by props.dragMode, keeping for backward compatibility
      alternateMode = !alternateMode;
    }

    const action = alternateMode ? 'pan' : 'rotate';
    const constraintContext = this._getConstraintContext(action, 'start');
    const newControllerState = alternateMode
      ? this.controllerState.panStart({pos}, constraintContext)
      : this.controllerState.rotateStart({pos}, constraintContext);
    this._panMove = alternateMode;
    this.updateViewport(newControllerState, NO_TRANSITION_PROPS, {isDragging: true});
    return true;
  }

  // Default handler for the `panmove` and `panend` event.
  protected _onPan(event: MjolnirGestureEvent): boolean {
    if (!this.isDragging()) {
      return false;
    }
    return this._panMove ? this._onPanMove(event) : this._onPanRotate(event);
  }

  protected _onPanEnd(event: MjolnirGestureEvent): boolean {
    if (!this.isDragging()) {
      return false;
    }
    return this._panMove ? this._onPanMoveEnd(event) : this._onPanRotateEnd(event);
  }

  // Default handler for panning to move.
  // Called by `_onPan` when panning without function key pressed.
  protected _onPanMove(event: MjolnirGestureEvent): boolean {
    if (!this.dragPan) {
      return false;
    }
    const pos = this.getCenter(event);
    const newControllerState = this.controllerState.pan(
      {pos},
      this._getConstraintContext('pan', 'update')
    );
    this.updateViewport(newControllerState, NO_TRANSITION_PROPS, {
      isDragging: true,
      isPanning: true
    });
    return true;
  }

  protected _onPanMoveEnd(event: MjolnirGestureEvent): boolean {
    const {inertia} = this;
    if (this.dragPan && inertia && event.velocity) {
      const pos = this.getCenter(event);
      const endPos: [number, number] = [
        pos[0] + (event.velocityX * inertia) / 2,
        pos[1] + (event.velocityY * inertia) / 2
      ];
      const newControllerState = this.controllerState.pan({pos: endPos}).panEnd();
      this.updateViewport(
        newControllerState,
        {
          ...this._getTransitionProps(),
          transitionDuration: inertia,
          transitionEasing: INERTIA_EASING
        },
        {
          isDragging: false,
          isPanning: true
        }
      );
    } else {
      const currentControllerState = this.controllerState;
      const constraintContext = this._getConstraintContext('pan', 'end');
      const newControllerState = currentControllerState.panEnd(constraintContext);
      const reboundTransition = this._getReboundTransition(constraintContext, newControllerState);
      this.updateViewport(newControllerState, reboundTransition, {
        isDragging: false,
        isPanning: Boolean(reboundTransition)
      });
    }
    return true;
  }

  // Default handler for panning to rotate.
  // Called by `_onPan` when panning with function key pressed.
  protected _onPanRotate(event: MjolnirGestureEvent): boolean {
    if (!this.dragRotate) {
      return false;
    }

    const pos = this.getCenter(event);
    const newControllerState = this.controllerState.rotate(
      {pos},
      this._getConstraintContext('rotate', 'update')
    );
    this.updateViewport(newControllerState, NO_TRANSITION_PROPS, {
      isDragging: true,
      isRotating: true
    });
    return true;
  }

  protected _onPanRotateEnd(event): boolean {
    const {inertia} = this;
    if (this.dragRotate && inertia && event.velocity) {
      const pos = this.getCenter(event);
      const endPos: [number, number] = [
        pos[0] + (event.velocityX * inertia) / 2,
        pos[1] + (event.velocityY * inertia) / 2
      ];
      const newControllerState = this.controllerState.rotate({pos: endPos}).rotateEnd();
      this.updateViewport(
        newControllerState,
        {
          ...this._getTransitionProps(),
          transitionDuration: inertia,
          transitionEasing: INERTIA_EASING
        },
        {
          isDragging: false,
          isRotating: true
        }
      );
    } else {
      const currentControllerState = this.controllerState;
      const constraintContext = this._getConstraintContext('rotate', 'end');
      const newControllerState = currentControllerState.rotateEnd(constraintContext);
      const reboundTransition = this._getReboundTransition(constraintContext, newControllerState);
      this.updateViewport(newControllerState, reboundTransition, {
        isDragging: false,
        isRotating: Boolean(reboundTransition)
      });
    }
    return true;
  }

  // Default handler for the `wheel` event.
  protected _onWheel(event: MjolnirWheelEvent): boolean {
    if (!this.scrollZoom) {
      return false;
    }
    if (this.trackpadGesture && event.device !== 'mouse') {
      return false;
    }

    const pos = this.getCenter(event);
    if (!this.isPointInBounds(pos, event)) {
      return false;
    }
    event.srcEvent.preventDefault();

    const {speed = 0.01, smooth = false} = this.scrollZoom === true ? {} : this.scrollZoom;
    const {delta} = event;

    // Map wheel delta to relative scale
    let scale = 2 / (1 + Math.exp(-Math.abs(delta * speed)));
    if (delta < 0 && scale !== 0) {
      scale = 1 / scale;
    }

    const zoomPosition = this.getZoomPosition(pos);
    const transitionProps = smooth
      ? {...this._getTransitionProps({around: zoomPosition}), transitionDuration: 250}
      : NO_TRANSITION_PROPS;

    const newControllerState = this.controllerState.zoom({pos: zoomPosition, scale});
    this.updateViewport(newControllerState, transitionProps, {
      isZooming: true,
      isPanning: true
    });

    // When there's no transition (duration = 0), immediately reset interaction state
    // since _onTransitionEnd callback won't fire
    if (!smooth) {
      this._setInteractionState({isZooming: false, isPanning: false});
    }
    return true;
  }

  protected _onMultiPanStart(event: MjolnirGestureEvent): boolean {
    const {multiTouchDrag} = this;
    if (!multiTouchDrag || !this._isMultiPanEventAllowed(event, multiTouchDrag)) {
      return false;
    }

    const currentCenter = event.offsetCenter;
    if (!this.isPointInBounds(this.getCenter(event), event)) {
      return false;
    }

    const isTrackpad = event.pointerType === 'trackpad';
    const startCenter = {
      x: currentCenter.x - (isTrackpad ? 0 : event.deltaX),
      y: currentCenter.y - (isTrackpad ? 0 : event.deltaY)
    };
    const startEvent = {...event, offsetCenter: startCenter};
    const pos = this.getCenter(startEvent);
    const newControllerState =
      multiTouchDrag === 'pan'
        ? this.controllerState.panStart({pos}, this._getConstraintContext('pan', 'start'))
        : this.controllerState.rotateStart({pos}, this._getConstraintContext('rotate', 'start'));

    this._multiPanMode = multiTouchDrag;
    this._multiPanStartCenter = startCenter;
    this.updateViewport(newControllerState, NO_TRANSITION_PROPS, {isDragging: true});
    return true;
  }

  protected _onMultiPan(event: MjolnirGestureEvent): boolean {
    const {mode, event: panEvent} = this._getMultiPanEvent(event);
    if (!mode || !panEvent || !this.isDragging()) {
      return false;
    }

    return mode === 'pan' ? this._onPanMove(panEvent) : this._onPanRotate(panEvent);
  }

  protected _onMultiPanEnd(event: MjolnirGestureEvent): boolean {
    const {mode, event: panEvent} = this._getMultiPanEvent(event);
    if (!mode || !panEvent || !this.isDragging()) {
      this._resetMultiPan();
      return false;
    }

    const handled = mode === 'pan' ? this._onPanMoveEnd(panEvent) : this._onPanRotateEnd(panEvent);
    this._resetMultiPan();
    return handled;
  }

  private _isTrackpadGestureAllowed(event: MjolnirGestureEvent): boolean {
    return event.pointerType !== 'trackpad' || this.trackpadGesture;
  }

  private _isMultiPanEventAllowed(event: MjolnirGestureEvent, mode: 'pan' | 'rotate'): boolean {
    if (event.pointerType === 'trackpad') {
      return this.trackpadGesture && (mode === 'pan' ? this.dragPan : this.dragRotate);
    }
    return event.pointerType === 'touch' && (mode === 'pan' ? this.dragPan : this.dragRotate);
  }

  private _getMultiPanEvent(event: MjolnirGestureEvent): {
    mode: 'pan' | 'rotate' | null;
    event: MjolnirGestureEvent | null;
  } {
    const mode = this._multiPanMode;
    const startCenter = this._multiPanStartCenter;
    if (!mode || !startCenter) {
      return {mode: null, event: null};
    }
    return {
      mode,
      event: {
        ...event,
        offsetCenter: {
          x: startCenter.x + event.deltaX,
          y: startCenter.y + event.deltaY
        }
      }
    };
  }

  private _resetMultiPan(): void {
    this._multiPanMode = null;
    this._multiPanStartCenter = null;
  }

  // Default handler for the `pinchstart` event.
  protected _onPinchStart(event: MjolnirGestureEvent): boolean {
    this._doubleClickDragAnchor = null;
    const pos = this.getCenter(event);
    if (!this.isPointInBounds(pos, event)) {
      return false;
    }

    const newControllerState = this.controllerState
      .zoomStart({pos: this.getZoomPosition(pos)}, this._getConstraintContext('zoom', 'start'))
      .rotateStart({pos}, this._getConstraintContext('rotate', 'start'));
    // hack - hammer's `rotation` field doesn't seem to produce the correct angle
    pinchEventWorkaround._startPinchRotation = event.rotation;
    pinchEventWorkaround._lastPinchEvent = event;
    this.updateViewport(newControllerState, NO_TRANSITION_PROPS, {isDragging: true});
    return true;
  }

  // Default handler for the `pinchmove` and `pinchend` events.
  protected _onPinch(event: MjolnirGestureEvent): boolean {
    if (!this.touchZoom && !this.touchRotate) {
      return false;
    }
    if (!this.isDragging()) {
      return false;
    }

    let newControllerState = this.controllerState;
    if (this.touchZoom) {
      const {scale} = event;
      const pos = this.getCenter(event);
      newControllerState = newControllerState.zoom(
        {pos: this.getZoomPosition(pos), scale},
        this._getConstraintContext('zoom', 'update')
      );
    }
    if (this.touchRotate) {
      const {rotation} = event;
      newControllerState = newControllerState.rotate(
        {deltaAngleX: pinchEventWorkaround._startPinchRotation - rotation},
        this._getConstraintContext('rotate', 'update')
      );
    }

    this.updateViewport(newControllerState, NO_TRANSITION_PROPS, {
      isDragging: true,
      isPanning: this.touchZoom,
      isZooming: this.touchZoom,
      isRotating: this.touchRotate
    });
    pinchEventWorkaround._lastPinchEvent = event;
    return true;
  }

  protected _onPinchEnd(event: MjolnirGestureEvent): boolean {
    if (!this.isDragging()) {
      return false;
    }
    const {inertia} = this;
    const {_lastPinchEvent} = pinchEventWorkaround;
    if (this.touchZoom && inertia && _lastPinchEvent && event.scale !== _lastPinchEvent.scale) {
      const pos = this.getCenter(event);
      const zoomPosition = this.getZoomPosition(pos);
      let newControllerState = this.controllerState.rotateEnd();
      const z = Math.log2(event.scale);
      const velocityZ =
        (z - Math.log2(_lastPinchEvent.scale)) / (event.deltaTime - _lastPinchEvent.deltaTime);
      const endScale = Math.pow(2, z + (velocityZ * inertia) / 2);
      newControllerState = newControllerState.zoom({pos: zoomPosition, scale: endScale}).zoomEnd();

      this.updateViewport(
        newControllerState,
        {
          ...this._getTransitionProps({around: zoomPosition}),
          transitionDuration: inertia,
          transitionEasing: INERTIA_EASING
        },
        {
          isDragging: false,
          isPanning: this.touchZoom,
          isZooming: this.touchZoom,
          isRotating: false
        }
      );
      this.blockEvents(inertia);
    } else {
      const currentControllerState = this.controllerState;
      const zoomConstraintContext = this._getConstraintContext('zoom', 'end');
      const rotateConstraintContext = this._getConstraintContext('rotate', 'end');
      const newControllerState = currentControllerState
        .zoomEnd(zoomConstraintContext)
        .rotateEnd(rotateConstraintContext);
      const reboundTransition = this._getReboundTransition(
        this.touchZoom ? zoomConstraintContext : rotateConstraintContext,
        newControllerState
      );
      this.updateViewport(newControllerState, reboundTransition, {
        isDragging: false,
        isPanning: Boolean(reboundTransition) && this.touchZoom,
        isZooming: Boolean(reboundTransition) && this.touchZoom,
        isRotating: Boolean(reboundTransition) && this.touchRotate
      });
    }
    pinchEventWorkaround._startPinchRotation = null;
    pinchEventWorkaround._lastPinchEvent = null;
    return true;
  }

  // Default handler for the `dblclick` event.
  protected _onDoubleClick(event: MjolnirGestureEvent): boolean {
    if (!this.doubleClickZoom) {
      return false;
    }
    if (Date.now() < this._suppressDoubleClickUntil) {
      return false;
    }
    const pos = this.getCenter(event);
    if (!this.isPointInBounds(pos, event)) {
      return false;
    }

    const isZoomOut = this.isFunctionKeyPressed(event);
    const zoomPosition = this.getZoomPosition(pos);

    const newControllerState = this.controllerState.zoom({
      pos: zoomPosition,
      scale: isZoomOut ? 0.5 : 2
    });
    this.updateViewport(newControllerState, this._getTransitionProps({around: zoomPosition}), {
      isZooming: true,
      isPanning: true
    });
    this.blockEvents(100);
    return true;
  }

  protected _onDoubleClickDragStart(event: MjolnirGestureEvent): boolean {
    if (!this.doubleClickDragZoom) {
      this._doubleClickDragAnchor = null;
      return false;
    }

    const pos = this.getCenter(event);
    if (!this.isPointInBounds(pos, event)) {
      this._doubleClickDragAnchor = null;
      return false;
    }

    this._doubleClickDragAnchor = this.getZoomPosition(pos);
    let newControllerState = this.controllerState.zoomStart(
      {pos: this._doubleClickDragAnchor},
      this._getConstraintContext('zoom', 'start')
    );
    if (event.scale !== 1) {
      newControllerState = newControllerState.zoom(
        {pos: this._doubleClickDragAnchor, scale: event.scale},
        this._getConstraintContext('zoom', 'update')
      );
    }
    this.updateViewport(newControllerState, NO_TRANSITION_PROPS, {
      isDragging: true,
      isPanning: true,
      isZooming: true
    });
    return true;
  }

  protected _onDoubleClickDrag(event: MjolnirGestureEvent): boolean {
    const pos = this._doubleClickDragAnchor;
    if (!pos) {
      return false;
    }

    const newControllerState = this.controllerState.zoom(
      {pos, scale: event.scale},
      this._getConstraintContext('zoom', 'update')
    );
    this.updateViewport(newControllerState, NO_TRANSITION_PROPS, {
      isDragging: true,
      isPanning: true,
      isZooming: true
    });
    return true;
  }

  protected _onDoubleClickDragEnd(_event: MjolnirGestureEvent): boolean {
    const pos = this._doubleClickDragAnchor;
    if (!pos) {
      return false;
    }

    this._doubleClickDragAnchor = null;
    const currentControllerState = this.controllerState;
    const constraintContext = this._getConstraintContext('zoom', 'end');
    const newControllerState = currentControllerState.zoomEnd(constraintContext);
    const reboundTransition = this._getReboundTransition(constraintContext, newControllerState);
    this.updateViewport(newControllerState, reboundTransition, {
      isDragging: false,
      isPanning: Boolean(reboundTransition),
      isZooming: Boolean(reboundTransition)
    });
    this._suppressDoubleClickUntil = Date.now() + 100;
    this.blockEvents(100);
    return true;
  }

  // Default handler for the `keydown` event
  protected _onKeyDown(event: MjolnirKeyEvent): boolean {
    if (!this.keyboard) {
      return false;
    }
    const funcKey = this.isFunctionKeyPressed(event);
    // @ts-ignore
    const {zoomSpeed, moveSpeed, rotateSpeedX, rotateSpeedY} =
      this.keyboard === true ? {} : this.keyboard;
    const {controllerState} = this;
    let newControllerState;
    const interactionState: InteractionState = {};

    switch (event.srcEvent.code) {
      case 'Minus':
        newControllerState = funcKey
          ? controllerState.zoomOut(zoomSpeed).zoomOut(zoomSpeed)
          : controllerState.zoomOut(zoomSpeed);
        interactionState.isZooming = true;
        break;
      case 'Equal':
        newControllerState = funcKey
          ? controllerState.zoomIn(zoomSpeed).zoomIn(zoomSpeed)
          : controllerState.zoomIn(zoomSpeed);
        interactionState.isZooming = true;
        break;
      case 'ArrowLeft':
        if (funcKey) {
          newControllerState = controllerState.rotateLeft(rotateSpeedX);
          interactionState.isRotating = true;
        } else {
          newControllerState = controllerState.moveLeft(moveSpeed);
          interactionState.isPanning = true;
        }
        break;
      case 'ArrowRight':
        if (funcKey) {
          newControllerState = controllerState.rotateRight(rotateSpeedX);
          interactionState.isRotating = true;
        } else {
          newControllerState = controllerState.moveRight(moveSpeed);
          interactionState.isPanning = true;
        }
        break;
      case 'ArrowUp':
        if (funcKey) {
          newControllerState = controllerState.rotateUp(rotateSpeedY);
          interactionState.isRotating = true;
        } else {
          newControllerState = controllerState.moveUp(moveSpeed);
          interactionState.isPanning = true;
        }
        break;
      case 'ArrowDown':
        if (funcKey) {
          newControllerState = controllerState.rotateDown(rotateSpeedY);
          interactionState.isRotating = true;
        } else {
          newControllerState = controllerState.moveDown(moveSpeed);
          interactionState.isPanning = true;
        }
        break;
      default:
        return false;
    }
    this.updateViewport(newControllerState, this._getTransitionProps(), interactionState);
    return true;
  }

  protected _getTransitionProps(opts?: any): TransitionProps {
    const {transition} = this;

    if (!transition || !transition.transitionInterpolator) {
      return NO_TRANSITION_PROPS;
    }

    // Enables Transitions on double-click/tap and key-down events.
    return opts
      ? {
          ...transition,
          transitionInterpolator: new LinearInterpolator({
            ...opts,
            ...(transition.transitionInterpolator as LinearInterpolator).opts,
            makeViewport: this.controllerState.makeViewport
          })
        }
      : transition;
  }
}
