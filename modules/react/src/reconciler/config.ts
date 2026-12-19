// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

import {log, type Effect, type Layer, type View, type Widget} from '@deck.gl/core';
import {formatElementId} from '@vis.gl/react-fiber';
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

/** Component wrappers supply a class and its constructor props. Native elements supply an instance. */
type DescriptorDeclaration = {
  type: {
    new (props: Props): Layer | View | Widget;
    componentName?: string;
    displayName?: string;
  };
  props: Props;
  idBase?: string;
};

function isDeclaration(type: Type, props: Props): props is DescriptorDeclaration {
  if (typeof props.type !== 'function' || !props.props || typeof props.props !== 'object') {
    return false;
  }
  return (
    (type === 'deckView' && isView(props.type.prototype)) ||
    (type === 'deckLayer' && isLayer(props.type.prototype)) ||
    (type === 'deckWidget' && isWidget(props.type.prototype))
  );
}

function createNode(type: Type, props: Props, path: string[]): DeckNode {
  if (type === 'fiberDom' && props.node) {
    return new HtmlNode(props.node as HtmlNode['declaration']);
  }

  if (isDeclaration(type, props)) {
    const {type: Constructor, props: options} = props;
    // Only component declarations opt into path-based IDs.
    const base =
      type === 'deckView'
        ? Constructor.displayName || 'view'
        : type === 'deckWidget'
          ? props.idBase || Constructor.name
          : Constructor.componentName || Constructor.name;
    const id = options.id ?? formatElementId(base, path);
    return new Constructor({...options, id});
  }

  // Native elements preserve the application's instance and ID, including class defaults.
  if (type === 'deckView') {
    const view = props.view;
    if (!isView(view)) {
      throw new Error(`<deckView> needs a View, got ${describeValue(view)}`);
    }
    return view;
  }

  if (type === 'deckLayer') {
    const layer = props.layer;
    if (!isLayer(layer)) {
      throw new Error(`<deckLayer> needs a Layer, got ${describeValue(layer)}`);
    }
    return layer;
  }

  if (type === 'deckWidget') {
    const widget = props.widget;
    if (!isWidget(widget)) {
      throw new Error(`<deckWidget> needs a Widget, got ${describeValue(widget)}`);
    }
    return widget;
  }

  if (type === 'deckEffect') {
    const args = props.props;
    const Constructor = props.type;
    const construct = typeof Constructor === 'function' && Array.isArray(args);
    const effect: unknown = construct
      ? new (Constructor as new (...args: unknown[]) => Effect)(...args)
      : props.effect;
    if (!isEffect(effect)) {
      throw new Error(`<deckEffect> needs a deck.gl effect, got ${describeValue(effect)}`);
    }
    // Built-in effects derive their base ID during construction. A custom effect can
    // accept an explicit ID in its props, which belongs to the application.
    if (construct && !(args.length === 1 && typeof args[0]?.id === 'string')) {
      const id = formatElementId(effect.id || Constructor.name, path);
      if (id !== effect.id) {
        effect.id = id;
      }
    }
    return effect;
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
    if (oldProps.type !== undefined || newProps.type !== undefined) {
      return oldProps.type === newProps.type && oldProps.props === newProps.props;
    }
    const prop = DESCRIPTOR_PROPS[type];
    return Boolean(prop && oldProps[prop] === newProps[prop]);
  },
  commit,
  onError(error) {
    log.error('DeckGL error', error)();
  }
};
