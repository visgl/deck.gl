// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type Deck from './deck';
import type Viewport from '../viewports/viewport';
import type {PickingInfo} from './picking/pick-info';
import type {MjolnirPointerEvent, MjolnirGestureEvent} from 'mjolnir.js';
import type Layer from './layer';
import type {WidgetManager, WidgetPlacement} from './widget-manager';
import type {ViewOrViews} from './view-manager';
import {deepEqual} from '../utils/deep-equal';
import {applyStyles, removeStyles} from '../utils/apply-styles';
import {createPropsWithDefaultId} from '../utils/props-with-default-id';

/**
 * Experimental. Content a widget renders into a container it owns: a string, an element, or a
 * function that renders into the container and returns an optional cleanup. Frameworks turn
 * their own content into such a function.
 */
export type _WidgetContent =
  | string
  | HTMLElement
  | ((container: HTMLElement) => void | (() => void));

export type WidgetProps = {
  id?: string;
  /** CSS inline style overrides. */
  style?: Partial<CSSStyleDeclaration>;
  /** Additional CSS class. */
  className?: string;
  /**
   * Selects the DOM container used for this widget. Defaults to `viewId`.
   * Deck-managed containers stay under one shared widget root. If set to `'root'`, the
   * widget is placed relative to that root. If set to a valid view id, the widget is placed
   * relative to that view, including its presentation-canvas offset in multi-canvas mode.
   * If set to an HTMLElement, `placement` is ignored and the widget is appended into the
   * given element.
   */
  _container?: string | HTMLDivElement | null;
  /**
   * Experimental. Renders the widget's UI in place of `onRenderHTML`. Called once with the root
   * element when the widget is added, and its returned cleanup when the widget is removed or
   * `_render` changes. A framework adapter uses it to render a custom widget's UI.
   */
  _render?: ((rootElement: HTMLElement, widget: Widget<any, any>) => void | (() => void)) | null;
};

export abstract class Widget<
  PropsT extends WidgetProps = WidgetProps,
  ViewsT extends ViewOrViews = null
> {
  static defaultProps: Required<WidgetProps> = {
    id: 'widget',
    style: {},
    _container: null,
    className: '',
    _render: null
  };

  /** Unique identifier of the widget. */
  id: string;
  /** Widget props, with defaults applied */
  props: Required<PropsT>;
  /**
   * The view id that this widget controls and is positioned relative to. Default `null`.
   * If assigned, this widget only responds to events inside the matching view. In multi-canvas
   * mode, the view's `canvasId` determines the positioning offset, but the widget DOM remains
   * under the shared widget root.
   */
  viewId?: string | null = null;

  /** Widget positioning within the view. Default 'top-left'. */
  abstract placement: WidgetPlacement;
  /** Class name for this widget */
  abstract className: string;

  // Populated by core when mounted
  widgetManager?: WidgetManager;
  deck?: Deck<ViewsT>;
  rootElement?: HTMLDivElement | null;

  /** The `_render` function that rendered the root element, and its cleanup. */
  private _rendered: {render: NonNullable<WidgetProps['_render']>; cleanup?: () => void} | null =
    null;

  constructor(props: PropsT) {
    // @ts-expect-error `defaultProps` may not exist on constructor
    const {id, ...defaultProps} = this.constructor.defaultProps as Required<PropsT>;
    // A falsy id means the class default, as for views. Read only an own `id`: props from another
    // widget keep their default on the prototype, and copying it would make it look app-supplied.
    const ownId = props && Object.prototype.hasOwnProperty.call(props, 'id') ? props.id : undefined;
    this.props = createPropsWithDefaultId<Required<PropsT>>(id, defaultProps, props, {
      id: ownId || undefined
    });
    // @ts-expect-error TODO(ib) - why is id considered optional even though we use Required<>
    this.id = this.props.id;
  }

  /** Called to update widget options */
  setProps(props: Partial<PropsT>): void {
    const oldProps = this.props;
    const el = this.rootElement;

    // Update className and style
    if (el && oldProps.className !== props.className) {
      if (oldProps.className) el.classList.remove(oldProps.className);
      if (props.className) el.classList.add(props.className);
    }

    // Update style
    if (el && !deepEqual(oldProps.style, props.style, 1)) {
      removeStyles(el, oldProps.style);
      applyStyles(el, props.style);
    }

    Object.assign(this.props, props);
    if (!this.props.id) {
      // As in the constructor, a falsy id falls back to the default on the prototype
      delete (this.props as {id?: string}).id;
    }

    // Update the HTML to match the new props
    this.updateHTML();
  }

  /** Update the HTML to reflect latest props and state */
  updateHTML(): void {
    if (!this.rootElement) {
      return;
    }
    const render = this.props._render;
    if (render) {
      // A renderer owns the root's contents and updates them itself, so it mounts once
      if (this._rendered?.render !== render) {
        this._cleanupRender();
        this._rendered = {render, cleanup: render(this.rootElement, this) || undefined};
      }
      return;
    }
    this._cleanupRender();
    this.onRenderHTML(this.rootElement);
  }

  /** Internal API called by `WidgetManager`: runs the cleanup of `_render`, if any. */
  _cleanupRender(): void {
    const rendered = this._rendered;
    this._rendered = null;
    rendered?.cleanup?.();
  }

  // VIEW STATE HELPERS
  protected get viewIds(): string[] {
    return this.viewId ? [this.viewId] : (this.deck?.getViews().map(v => v.id) ?? []);
  }

  /** Returns the current view state for the given view */
  protected getViewState(viewId: string): Record<string, unknown> {
    // @ts-ignore viewManager is private
    return this.deck?.viewManager?.getViewState(viewId) || {};
  }

  /** Updates the view state for the given view */
  protected setViewState(viewId: string, viewState: Record<string, unknown>): void {
    // @ts-ignore Using private method temporary until there's a public one
    this.deck?._onViewStateChange({viewId, viewState, interactionState: {}});
  }

  // @note empty method calls have an overhead in V8 but it is very low, ~1ns

  /**
   * Common utility to create the root DOM element for this widget
   * Configures the top-level styles and adds basic class names for theming
   * @returns an UI element that should be appended to the Deck container
   */
  protected onCreateRootElement(): HTMLDivElement {
    const CLASS_NAMES = [
      // Add class names for theming
      'deck-widget',
      this.className,
      // plus any app-supplied class name
      this.props.className
    ];

    const element = document.createElement('div');
    CLASS_NAMES.filter((cls): cls is string => typeof cls === 'string' && cls.length > 0).forEach(
      className => element.classList.add(className)
    );
    applyStyles(element, this.props.style);
    return element;
  }

  // WIDGET LIFECYCLE

  /** Called to render HTML into the root element */
  abstract onRenderHTML(rootElement: HTMLElement): void;

  /** Internal API called by Deck when the widget is first added to a Deck instance */
  _onAdd(params: {deck: Deck<any>; viewId: string | null}): HTMLDivElement {
    return this.onAdd(params) ?? this.onCreateRootElement();
  }

  /** Overridable by subclass - called when the widget is first added to a Deck instance
   * @returns an optional UI element that should be appended to the Deck container
   */
  onAdd(params: {
    /** The Deck instance that the widget is attached to */
    deck: Deck<any>;
    /** The id of the view that the widget is attached to */
    viewId: string | null;
  }): HTMLDivElement | void {}

  /** Called when the widget is removed */
  onRemove(): void {}

  // deck integration - Event hooks

  /** Called when the containing view is changed */
  onViewportChange(viewport: Viewport): void {}
  /** Called when the containing view is redrawn */
  onRedraw(params: {
    viewports: Viewport[];
    layers: Layer[];
    /** Drawable layers that passed the screen filters in each viewport. */
    renderedLayers?: ReadonlyMap<Viewport, ReadonlySet<Layer>>;
  }): void {}
  /** Called when a hover event occurs */
  onHover(info: PickingInfo, event: MjolnirPointerEvent): void {}
  /** Called when a click event occurs */
  onClick(info: PickingInfo, event: MjolnirGestureEvent): void {}
  /** Called when a drag event occurs */
  onDrag(info: PickingInfo, event: MjolnirGestureEvent): void {}
  /** Called when a dragstart event occurs */
  onDragStart(info: PickingInfo, event: MjolnirGestureEvent): void {}
  /** Called when a dragend event occurs */
  onDragEnd(info: PickingInfo, event: MjolnirGestureEvent): void {}
}
