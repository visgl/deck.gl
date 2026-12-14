// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Widget} from '@deck.gl/core';
import type {Deck, PickingInfo, WidgetProps} from '@deck.gl/core';
import {render, type JSX} from 'preact';
import {SimpleMenu, type MenuItem} from './lib/components/dropdown-menu';
import {Popover, type PopoverProps} from './lib/components/popover';

export type ContextMenuWidgetProps = WidgetProps & {
  /** View to attach to and interact with. Required when using multiple views. */
  viewId?: string | null;
  /** Menu items for the menu. */
  menuItems?: MenuItem[];
  /** Callback to provide menu items for the menu given the picked object. Overrides `menuItems` */
  getMenuItems?: (info: PickingInfo, widget: ContextMenuWidget) => MenuItem[] | null;
  /** Callback when a menu item is selected */
  onMenuItemSelected?: (value: string, pickInfo: PickingInfo | null) => void;
  /** Position menu relative to the anchor.
   * @default 'bottom-start'
   */
  placement?: PopoverProps['placement'];
  /** Pixel offset
   * @default 10
   */
  offset?: PopoverProps['offset'];
  /**
   * Show an arrow pointing at the anchor. Optionally accepts a pixel size.
   * @default false
   */
  arrow?: PopoverProps['arrow'];
};

export class ContextMenuWidget extends Widget<ContextMenuWidgetProps> {
  static defaultProps: Required<ContextMenuWidgetProps> = {
    ...Widget.defaultProps,
    id: 'context',
    viewId: null,
    menuItems: [],
    getMenuItems: undefined!,
    onMenuItemSelected: () => {},
    placement: 'bottom-start',
    offset: 10,
    arrow: false
  };

  className = 'deck-widget-context-menu';
  placement = 'fill' as const;

  /** Canvas that owns the listener, retained for removal even after Deck detaches. */
  private canvas: HTMLCanvasElement | null = null;
  /** Marks stale pick results and removes the temporary dismissal listener on abort. */
  private pendingPick: AbortController | null = null;

  menu: {
    items: MenuItem[];
    pickInfo: PickingInfo;
  } | null = null;

  constructor(props: ContextMenuWidgetProps) {
    super(props);
    this.setProps(this.props);
  }

  /** Listen on the canvas for the lifetime of this widget. */
  onAdd({deck}: {deck: Deck<any>}): void {
    this.canvas = deck.getCanvas();
    this.canvas?.addEventListener('contextmenu', this.onContextMenu);
  }

  /** Detach the canvas listener and discard any pending menu. */
  onRemove(): void {
    this.canvas?.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas = null;
    this.hide();
  }

  /** Stable callback shared by canvas registration and removal. */
  private onContextMenu = (event: MouseEvent) => this.handleContextMenu(event);

  /** Suppress the browser menu immediately while picking the object under the pointer. */
  handleContextMenu(srcEvent: MouseEvent): void {
    srcEvent.preventDefault();
    this.hide();
    const targetRect = (srcEvent.target as HTMLElement).getBoundingClientRect();
    const x = srcEvent.clientX - targetRect.x;
    const y = srcEvent.clientY - targetRect.y;

    const deck = this.deck;
    if (!deck) return;

    const request = new AbortController();
    this.pendingPick = request;
    // A click elsewhere can dismiss the menu before the GPU readback completes.
    this.canvas?.ownerDocument.addEventListener('mousedown', () => this.hide(), {
      signal: request.signal
    });
    deck
      .pickObjectAsync({x, y})
      .then(info => {
        if (!request.signal.aborted) this.showMenu(info, x, y);
      })
      .catch(error => {
        if (!request.signal.aborted) deck.props.onError?.(error);
      })
      .finally(() => {
        if (this.pendingPick === request) this.cancelPendingPick();
      });
  }

  /** Ignore late results and remove the temporary document listener. */
  private cancelPendingPick(): void {
    this.pendingPick?.abort();
    this.pendingPick = null;
  }

  /** Resolve items for the picked object or an empty canvas location. */
  private showMenu(info: PickingInfo | null, x: number, y: number): void {
    const pickInfo = info ?? {
      x,
      y,
      picked: false,
      layer: null,
      color: null,
      index: -1,
      pixelRatio: 1
    };
    const menuItems = this.props.getMenuItems?.(pickInfo, this) || this.props.menuItems;
    this.menu =
      menuItems.length > 0
        ? {
            items: menuItems,
            pickInfo
          }
        : null;
    this.updateHTML();
  }

  onRenderHTML(rootElement: HTMLElement): void {
    if (!this.menu) {
      render(null, rootElement);
      return;
    }
    const {items, pickInfo} = this.menu;

    const style = {
      pointerEvents: 'auto',
      position: 'static',
      ...this.props.style
    };

    const ui = (
      <Popover
        x={pickInfo.x}
        y={pickInfo.y}
        placement={this.props.placement}
        arrow={this.props.arrow}
        arrowColor="var(--menu-background, #fff)"
        offset={this.props.offset}
      >
        <SimpleMenu
          menuItems={items}
          onSelect={value => this.props.onMenuItemSelected(value, pickInfo)}
          style={style}
          isOpen
          onClose={() => this.hide()}
        />
      </Popover>
    );
    render(ui, rootElement);
  }

  /** Dismiss the menu, including one still waiting for a pick. */
  hide(): void {
    this.cancelPendingPick();
    this.menu = null;
    this.updateHTML();
  }
}
