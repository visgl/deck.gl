// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect, vi} from 'vitest';
import {Layer, type Deck} from '@deck.gl/core';
import {SelectionWidget, type SelectionWidgetProps} from '@deck.gl/widgets';

type SelectionOptions = ConstructorParameters<SelectionWidgetProps['SelectionLayer']>[0];

class TestSelectionLayer extends Layer<SelectionOptions> {
  static override layerName = 'TestSelectionLayer';

  override initializeState() {}
}

test('SelectionWidget calls back and removes only its own selection layer', () => {
  const existingLayer = new TestSelectionLayer({id: 'content'});
  const deck = {
    props: {layers: [existingLayer]},
    setProps({layers}: {layers: TestSelectionLayer[]}) {
      this.props.layers = layers;
    }
  };
  const onSelect = vi.fn();
  const widget = new SelectionWidget({SelectionLayer: TestSelectionLayer, onSelect});
  const root = document.createElement('div');
  widget.deck = deck as unknown as Deck;
  widget.rootElement = root;
  widget.onRenderHTML(root);

  root.querySelector('button')!.click();
  const [, selection] = deck.props.layers;
  expect(selection.id).toBe('selection-layer');
  const result = {
    polygon: [
      [0, 0],
      [1, 1]
    ]
  };
  selection.props.onSelect(result);
  expect(onSelect).toHaveBeenCalledWith(result, result.polygon);
  expect(deck.props.layers).toEqual([existingLayer]);

  root.querySelector('button')!.click();
  widget.onRemove();
  expect(deck.props.layers).toEqual([existingLayer]);
  expect(root.childElementCount).toBe(0);
});
