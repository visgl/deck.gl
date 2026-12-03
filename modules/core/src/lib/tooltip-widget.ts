// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Widget, WidgetProps} from './widget';
import type {_WidgetContent} from './widget';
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
      /** Experimental. Replaces `text` and `html`. */
      content?: _WidgetContent;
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

  /** The element or mount function in the tooltip, and its cleanup. */
  private mounted: {content: _WidgetContent; cleanup: void | (() => void)} | null = null;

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

  /** Cleans up mounted content when the tooltip is removed. */
  onRemove(): void {
    this.unmountContent();
  }

  onViewportChange(viewport: Viewport) {
    if (
      this.isVisible &&
      viewport.id === this.lastViewport?.id &&
      !viewport.equals(this.lastViewport)
    ) {
      // Camera has moved, clear tooltip
      this.setTooltip(null);
    }
    // Always update lastViewport from the render loop to ensure consistent
    // viewport source for comparisons (avoids mismatches with picking viewports)
    this.lastViewport = viewport;
  }

  onHover(info: PickingInfo) {
    const {deck} = this;
    const getTooltip = deck && deck.props.getTooltip;
    if (!getTooltip) {
      return;
    }
    const displayInfo = getTooltip(info);
    const canvasBounds = this.widgetManager?.getCanvasBounds(info.viewport);
    const x = info.x + (canvasBounds?.x || 0);
    const y = info.y + (canvasBounds?.y || 0);
    this.setTooltip(displayInfo, x, y);
  }

  setTooltip(displayInfo: TooltipContent, x?: number, y?: number): void {
    const el = this.rootElement;
    if (!el) {
      return;
    }

    if (typeof displayInfo === 'string') {
      this.unmountContent();
      el.innerText = displayInfo;
    } else if (!displayInfo) {
      this.unmountContent();
      this.isVisible = false;
      el.style.display = 'none';
      return;
    } else if (displayInfo.content !== undefined) {
      this.renderContent(el, displayInfo.content);
      if (displayInfo.className) {
        el.className = displayInfo.className;
      }
    } else {
      this.unmountContent();
      if (displayInfo.text) {
        el.innerText = displayInfo.text;
      }
      if (displayInfo.html) {
        el.innerHTML = displayInfo.html;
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

  /** Renders `content` into `el`, remounting an element or function only when it changes. */
  private renderContent(el: HTMLElement, content: _WidgetContent): void {
    if (this.mounted?.content === content) {
      return;
    }
    this.unmountContent();
    if (typeof content === 'string') {
      el.innerText = content;
    } else if (typeof content === 'function') {
      // A fresh container per function, so a root a framework unmounts later stays its own
      const container = document.createElement('div');
      el.replaceChildren(container);
      this.mounted = {content, cleanup: content(container)};
    } else {
      el.replaceChildren(content);
      this.mounted = {content, cleanup: undefined};
    }
  }

  /** Runs the cleanup of a mounted function, if any. */
  private unmountContent(): void {
    const mounted = this.mounted;
    this.mounted = null;
    if (typeof mounted?.cleanup === 'function') {
      mounted.cleanup();
    }
  }
}
