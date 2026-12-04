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

export type TooltipContent =
  | null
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
  /** The pick the shown tooltip came from, to refresh it when `getTooltip` changes. */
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
    if (viewport.id === this.lastViewport?.id && !viewport.equals(this.lastViewport)) {
      // Camera has moved, clear tooltip. Its pick no longer matches the screen, so a refresh skips it.
      if (this.isVisible) {
        this.setTooltip(null);
      }
      this.lastInfo = null;
    }
    // Always update lastViewport from the render loop to ensure consistent
    // viewport source for comparisons (avoids mismatches with picking viewports)
    this.lastViewport = viewport;
  }

  /** Shows the tooltip for the hovered pick and remembers the pick for `refresh`. */
  onHover(info: PickingInfo) {
    const {deck} = this;
    const getTooltip = deck && deck.props.getTooltip;
    if (!getTooltip) {
      this.lastInfo = null;
      return;
    }
    this.lastInfo = info;
    const displayInfo = getTooltip(info);
    const canvasBounds = this.widgetManager?.getCanvasBounds(info.viewport);
    const x = info.x + (canvasBounds?.x || 0);
    const y = info.y + (canvasBounds?.y || 0);
    this.setTooltip(displayInfo, x, y);
  }

  /** Runs `getTooltip` again on the last pick, as after a new one, to show, update or hide. */
  refresh(): void {
    if (!this.lastInfo) {
      return;
    }
    if (this.deck?.props.getTooltip) {
      this.onHover(this.lastInfo);
    } else {
      this.setTooltip(null);
      this.lastInfo = null;
    }
  }

  setTooltip(displayInfo: TooltipContent, x?: number, y?: number): void {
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
        // The same element across hovers stays attached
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
