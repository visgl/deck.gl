// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {WidgetPlacement} from '@deck.gl/core';
import type {ControlPosition, IControl, Map as MapLibreMap} from 'maplibre-gl';

/**
 * A MapLibre IControl that holds the deck.gl widgets of one widget placement.
 *
 * `MapLibreOverlay` adds one for each placement that its widgets with `viewId: 'maplibre'` use,
 * and sets the `_container` prop of those widgets to its `widgetContainer`. The widgets of a corner
 * then sit together in one slot of the map's control corner, next to native controls such as
 * `NavigationControl`, instead of overlapping them.
 *
 * @internal Used by MapLibreOverlay for widgets with `viewId: 'maplibre'`.
 */
export class DeckWidgetControl implements IControl {
  /** The placement of the widgets that this control holds. */
  readonly placement: WidgetPlacement;
  /** The control element that the map places in its corner. */
  private _container: HTMLDivElement | null = null;
  /**
   * For `placement: 'fill'`, a map-sized element that holds the widgets in place of the control
   * element, which stays empty and hidden.
   */
  private _fillContainer: HTMLDivElement | null = null;

  /** Creates a control for the widgets with `placement`. */
  constructor(placement: WidgetPlacement) {
    this.placement = placement;
  }

  /** The element that the widgets go in, or `null` while the control is not on a map. */
  get widgetContainer(): HTMLDivElement | null {
    return this._fillContainer || this._container;
  }

  /**
   * Called when the control is added to the map. Creates the element that the map places in the
   * control corner for this placement.
   *
   * Fill widgets, such as TimelineWidget, span the map. A control corner is only as large as its
   * controls, so fill widgets go in a map-sized element in the map's container instead, and the
   * control element stays empty and hidden. Like deck.gl's own widget container, that element
   * ignores pointer events, so only the widgets' interactive parts block the map.
   */
  onAdd(map: MapLibreMap): HTMLElement {
    this._container = document.createElement('div');
    this._container.className = `deck-widget-ctrl deck-widget-ctrl-${this.placement}`;

    if (this.placement === 'fill') {
      this._fillContainer = document.createElement('div');
      Object.assign(this._fillContainer.style, {
        position: 'absolute',
        inset: '0',
        pointerEvents: 'none',
        // Under the map's control corners (z-index 2) and deck.gl's own widget corners, so
        // widgets and popovers there stay on top
        zIndex: '1'
      });
      const mapContainer = map.getContainer();
      const controlContainer = mapContainer.querySelector(':scope > .maplibregl-control-container');
      if (controlContainer) {
        controlContainer.before(this._fillContainer);
      } else {
        mapContainer.append(this._fillContainer);
      }
    }

    return this._container;
  }

  /** Called when the control is removed from the map. Removes the elements it added. */
  onRemove(): void {
    this._container?.remove();
    this._container = null;
    this._fillContainer?.remove();
    this._fillContainer = null;
  }

  /**
   * Returns the map control corner for the placement. 'fill' is not a corner, and its control
   * element stays hidden, so it goes in the top-left corner.
   */
  getDefaultPosition(): ControlPosition {
    return this.placement === 'fill' ? 'top-left' : this.placement;
  }
}
