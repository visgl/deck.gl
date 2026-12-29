// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Widget, type WidgetProps, type WidgetPlacement, type Layer} from '@deck.gl/core';
import {render} from 'preact';
import {IconButton} from './lib/components/icon-button';

/** Properties of a selection layer supplied by the application. */
type SelectionLayerProps = {
  /** Layer id scoped to the widget. */
  id: string;
  /** Shape of the selection region. */
  selectionType: 'rectangle' | 'lasso';
  /** Layers eligible for selection. */
  layerIds?: string[];
  /** Completes the selection. */
  onSelect: (info: SelectionInfo) => void;
};

/** Result reported by a selection layer. */
type SelectionInfo = {polygon?: number[][]};

/** Options for the experimental selection widget. */
export type SelectionWidgetProps = WidgetProps & {
  /** Widget positioning within the view. Default 'top-left'. */
  placement?: WidgetPlacement;
  /** Tooltip message */
  label?: string;
  /** Type of selection interaction. Defaults to 'rectangle'. */
  selectionType?: 'rectangle' | 'lasso';
  /** Layer ids to include in the selection. */
  layerIds?: string[];
  /** Called when the selection is completed. */
  onSelect?: (info: SelectionInfo, polygon?: number[][]) => void;
  /** The application’s selection layer constructor. */
  SelectionLayer: new (
    props: SelectionLayerProps
  ) => Layer;
};

/**
 * Adds a button that lets the user draw a selection region within the view.
 * Once a selection is made the layer is removed and {@link onSelect} is called.
 */
export class SelectionWidget extends Widget<SelectionWidgetProps> {
  static defaultProps: Required<SelectionWidgetProps> = {
    ...Widget.defaultProps,
    id: 'selection',
    placement: 'top-left',
    label: 'Select',
    selectionType: 'rectangle',
    layerIds: undefined!,
    onSelect: undefined!,
    SelectionLayer: undefined!
  };

  className = 'deck-widget-selection';
  placement: WidgetPlacement = 'top-left';
  private active = false;
  private selectionLayer: Layer | null = null;

  constructor(props: SelectionWidgetProps) {
    super(props);
    this.placement = props.placement ?? this.placement;
  }

  setProps(props: Partial<SelectionWidgetProps>): void {
    this.placement = props.placement ?? this.placement;
    super.setProps(props);
  }

  onRemove(): void {
    this.stopSelection();
    if (this.rootElement) render(null, this.rootElement);
  }

  onRenderHTML(rootElement: HTMLElement): void {
    render(
      <IconButton
        className={this.active ? 'deck-widget-selection-active' : 'deck-widget-selection'}
        label={this.props.label}
        onClick={this.handleClick}
      />,
      rootElement
    );
  }

  private handleClick = (): void => {
    if (this.active) {
      this.stopSelection();
    } else {
      this.startSelection();
    }
  };

  private startSelection(): void {
    const deck = this.deck;
    if (!deck || this.active) {
      return;
    }

    const layerId = `${this.id}-layer`;

    const selectionLayer = new this.props.SelectionLayer({
      id: layerId,
      selectionType: this.props.selectionType,
      layerIds: this.props.layerIds,
      onSelect: info => {
        if (this.selectionLayer !== selectionLayer) return;
        this.stopSelection();
        this.props.onSelect?.(info, info.polygon);
      }
    });

    this.active = true;
    this.selectionLayer = selectionLayer;
    deck.setProps({layers: [...(deck.props.layers || []), selectionLayer]});

    this.updateHTML();
  }

  private stopSelection(): void {
    const deck = this.deck;
    if (!deck || !this.selectionLayer) {
      this.active = false;
      this.updateHTML();
      return;
    }

    const layers = (deck.props.layers || []).filter(layer => layer !== this.selectionLayer);
    this.selectionLayer = null;
    this.active = false;
    deck.setProps({layers});
    this.updateHTML();
  }
}
