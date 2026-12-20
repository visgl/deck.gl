// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

import {log} from '@deck.gl/core';
import type {RendererAdapter, Props, Type} from '@vis.gl/react-fiber';
import {MIGRATION_GUIDE, RENDERER_PACKAGE_NAME, RENDERER_VERSION} from '../shared/constants';
import {HtmlNode, type ChildSet, type Container, type DeckNode} from './types';
import {
  prepareRootUpdate,
  flattenTree,
  isLayer,
  isView,
  isEffect,
  isWidget,
  organizeList
} from './utils';
import {withEffectId, withLayerId, withViewId, withWidgetId} from './element-ids';

/** Names a value for an error message: its class name, or `undefined` / `null`. */
function describeValue(value: unknown): string {
  return (value as object | null | undefined)?.constructor?.name ?? String(value);
}

/** The prop that carries each element's descriptor. */
const DESCRIPTOR_PROPS: Record<string, string> = {
  deckEffect: 'effect',
  deckLayer: 'layer',
  deckView: 'view',
  deckWidget: 'widget'
};

function createNode(type: Type, props: Props, path: string[]): DeckNode {
  if (type === 'fiberDom' && props.node) {
    return new HtmlNode(props.node as HtmlNode['declaration']);
  }

  if (type === 'deckView') {
    const view = props.view;
    if (!isView(view)) {
      throw new Error(`<deckView> needs a View, got ${describeValue(view)}`);
    }
    return withViewId(view, path);
  }

  if (type === 'deckLayer') {
    const layer = props.layer;
    if (!isLayer(layer)) {
      throw new Error(`<deckLayer> needs a Layer, got ${describeValue(layer)}`);
    }
    return withLayerId(layer, path);
  }

  if (type === 'deckWidget') {
    const widget = props.widget;
    if (!isWidget(widget)) {
      throw new Error(`<deckWidget> needs a Widget, got ${describeValue(widget)}`);
    }
    return withWidgetId(widget, path);
  }

  if (type === 'deckEffect') {
    const effect = props.effect;
    if (!isEffect(effect)) {
      throw new Error(`<deckEffect> needs a deck.gl effect, got ${describeValue(effect)}`);
    }
    return withEffectId(effect, path);
  }

  throw new Error(
    `Unsupported element <${type}>. DeckGL renders deck.gl components only; wrap HTML in <Html>. ` +
      `See ${MIGRATION_GUIDE}#replace-html-and-function-children`
  );
}

function commit(container: Container, newChildren: ChildSet): void {
  const {deckgl} = container.store.getState();
  const previous = container.htmlRoots;
  let next: Container['htmlRoots'];
  const nodes = flattenTree(newChildren, ({declaration}, view, hidden) => {
    const {id} = declaration;
    if (!container.createHtmlRoot) {
      throw new Error('DOM content requires a DeckGL component');
    }
    const root = previous?.get(id) ?? (hidden ? undefined : container.createHtmlRoot());
    if (root) {
      (next ??= new Map()).set(id, root);
      if (hidden) {
        root.hide();
      } else {
        root.update(declaration, view?.id);
      }
    }
  });
  // Suspense keeps hidden entries in the tree. Only absent entries have unmounted.
  previous?.forEach((root, id) => {
    if (!next?.has(id)) {
      root.unmount();
    }
  });
  container.htmlRoots = next;
  const descriptors = organizeList(nodes);

  // The initial commit precedes Deck construction. Prop-only updates also reuse this tree.
  container.jsxDescriptors = descriptors;
  if (deckgl) {
    const propsUpdate = prepareRootUpdate(container, descriptors);
    log.log(3, 'DeckGL commit', propsUpdate)();
    deckgl.setProps(propsUpdate);
  }
}

export const deckAdapter: RendererAdapter<DeckNode, Container> = {
  name: RENDERER_PACKAGE_NAME,
  version: RENDERER_VERSION,
  createNode,
  shouldReuseNode(type, oldProps, newProps) {
    // Keep the descriptor with its generated id when a memoized child survives an update.
    const prop = DESCRIPTOR_PROPS[type];
    return Boolean(prop && oldProps[prop] === newProps[prop]);
  },
  prepareForCommit(container) {
    // Runs the `configure` that `DeckGL` deferred with `configureOnCommit`, so its props reach
    // deck.gl before the children rendered with them, in the same commit. The shared renderer
    // skips this for the teardown commit, which has already reported `null`.
    const pendingConfigure = container.pendingConfigure;
    container.pendingConfigure = null;
    pendingConfigure?.();
  },
  commit,
  onError(error) {
    log.error('DeckGL error', error)();
  }
};
