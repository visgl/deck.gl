// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Widget, WidgetProps} from './widget';
import type {WidgetPlacement} from './widget-manager';
import type {PickingInfo} from './picking/pick-info';
import type Viewport from '../viewports/viewport';

/* global document */
const defaultStyle: Partial<CSSStyleDeclaration> = {
  zIndex: '1',
  position: 'absolute',
  pointerEvents: 'none',
  color: '#a0a7b4',
  backgroundColor: '#29323c',
  padding: '10px',
  top: '0',
  left: '0',
  display: 'none'
};

/**
 * What `getTooltip` returns: text, an object with text, HTML or an element and its styles, or
 * `null` or `undefined` for no tooltip.
 */
export type DeckTooltipContent =
  | null
  | undefined
  | string
  | {
      text?: string;
      html?: string;
      /** An element to show. Replaces `text` and `html`. */
      element?: HTMLElement | null;
      className?: string;
      style?: Partial<CSSStyleDeclaration>;
    };

export type TooltipWidgetProps = WidgetProps;

export class TooltipWidget extends Widget<TooltipWidgetProps> {
  static defaultProps: Required<TooltipWidgetProps> = {
    ...Widget.defaultProps,
    id: 'default-tooltip'
  };

  placement: WidgetPlacement = 'fill';
  className = 'deck-tooltip';

  isVisible: boolean = false;
  lastViewport?: Viewport;
  /** The last viewport drawn for each view, to tell when that view's camera moves. */
  private lastViewports: Record<string, Viewport> = {};
  /** The picked view's viewport when the pick was made, to tell later if its camera moved. */
  private pickViewport: Viewport | null = null;
  /** The most recent pick, so the tooltip can be updated when `getTooltip` changes. */
  private lastInfo: PickingInfo | null = null;

  constructor(props: TooltipWidgetProps = {}) {
    super(props);
    this.setProps(props);
  }

  // TODO(ib) - does this really need to be overridden?
  onCreateRootElement() {
    const el = document.createElement('div');
    el.className = this.className;
    Object.assign(el.style, defaultStyle);
    return el;
  }

  onRenderHTML(rootElement: HTMLElement): void {}

  onViewportChange(viewport: Viewport) {
    // Views are drawn one after another, so compare each viewport with the same view's last one
    const previous = this.lastViewports[viewport.id];
    this.lastViewports[viewport.id] = viewport;
    const pickViewId = this.lastInfo?.viewport?.id;
    /** Whether the pick was made with this camera. Deck picks before it draws, so it can be. */
    const pickedWithThisCamera = Boolean(this.pickViewport && viewport.equals(this.pickViewport));
    if (
      previous &&
      !viewport.equals(previous) &&
      (!pickViewId || pickViewId === viewport.id) &&
      !pickedWithThisCamera
    ) {
      // The camera of the picked view moved, so hide the tooltip and forget the pick, which is
      // now out of date
      if (this.isVisible) {
        this.setTooltip(null);
      }
      this.lastInfo = null;
    }
    // Always update lastViewport from the render loop to ensure consistent
    // viewport source for comparisons (avoids mismatches with picking viewports)
    this.lastViewport = viewport;
  }

  /** Shows the tooltip for the hovered object, and saves the pick for `refresh`. */
  onHover(info: PickingInfo) {
    const {deck} = this;
    const getTooltip = deck && deck.props.getTooltip;
    if (!getTooltip) {
      this.lastInfo = null;
      return;
    }
    this.lastInfo = info;
    // From the same source as `isPickCurrent`, since Deck can pick before it draws a view
    const viewId = info.viewport?.id;
    this.pickViewport = viewId
      ? deck?.getViewports?.().find(v => v.id === viewId) || this.lastViewports[viewId] || null
      : null;
    const displayInfo = getTooltip(info);
    const canvasBounds = this.widgetManager?.getCanvasBounds(info.viewport);
    const x = info.x + (canvasBounds?.x || 0);
    const y = info.y + (canvasBounds?.y || 0);
    this.setTooltip(displayInfo, x, y);
  }

  /** Calls the current `getTooltip` with the last pick, and shows, updates or hides the tooltip. */
  refresh(): void {
    if (!this.lastInfo) {
      return;
    }
    if (this.deck?.props.getTooltip && this.isPickCurrent()) {
      this.onHover(this.lastInfo);
    } else {
      this.setTooltip(null);
      this.lastInfo = null;
    }
  }

  /** Whether the last pick's view still exists and its camera hasn't moved since the pick. */
  private isPickCurrent(): boolean {
    const viewId = this.lastInfo?.viewport?.id;
    const viewports = this.deck?.getViewports?.();
    if (!viewId || !viewports) {
      return true;
    }
    const viewport = viewports.find(v => v.id === viewId);
    if (!viewport) {
      return false;
    }
    return !this.pickViewport || viewport.equals(this.pickViewport);
  }

  setTooltip(displayInfo: DeckTooltipContent, x?: number, y?: number): void {
    const el = this.rootElement;
    if (!el) {
      return;
    }

    if (typeof displayInfo === 'string') {
      el.innerText = displayInfo;
    } else if (!displayInfo) {
      this.isVisible = false;
      el.style.display = 'none';
      return;
    } else {
      if (displayInfo.element) {
        // Leave the element in place if it is already showing
        if (el.childNodes.length !== 1 || el.firstChild !== displayInfo.element) {
          el.replaceChildren(displayInfo.element);
        }
      } else {
        if (displayInfo.text) {
          el.innerText = displayInfo.text;
        }
        if (displayInfo.html) {
          el.innerHTML = displayInfo.html;
        }
      }
      if (displayInfo.className) {
        el.className = displayInfo.className;
      }
    }
    this.isVisible = true;
    el.style.display = 'block';
    el.style.transform = `translate(${x}px, ${y}px)`;

    if (displayInfo && typeof displayInfo === 'object' && 'style' in displayInfo) {
      Object.assign(el.style, displayInfo.style);
    }
  }
}
