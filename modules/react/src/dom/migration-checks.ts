// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Layer, log, View, Widget} from '@deck.gl/core';
import {isValidElement, type ReactNode} from 'react';

import {MIGRATION_GUIDE} from '../shared/constants';

/** Props of the deck.gl 9 `DeckGL` that this renderer ignores, with what replaces each. */
const REMOVED_PROPS: Readonly<Record<string, string>> = {
  ContextProvider:
    'React context reaches DeckGL children and <Html> without it, so remove the prop',
  Deck: 'for a custom overlay, use createDeckGL'
};

/** Removed props already warned about, so each warns once per page. */
const warnedProps = new Set<string>();

/** What to do about a custom class, appended to the advice for classes that can be wrapped. */
const WRAP_ADVICE = 'or wrap a custom class with a create*Component factory.';

/**
 * Says what replaces a deck.gl class used as JSX, if `type` is one. Layers are split over
 * subpaths by the module they come from, which the class does not record.
 * @param type The type of a React element.
 * @returns The advice, or `null` if `type` is not a deck.gl layer, view or widget class.
 */
function getImportAdvice(type: unknown): string | null {
  /** Whether `type` is `Base` or a subclass of it. `Base.prototype` is not an instance of `Base`. */
  const isClass = (Base: {prototype: object}) =>
    typeof type === 'function' &&
    (type === Base || Base.prototype.isPrototypeOf((type as {prototype: object}).prototype));
  if (isClass(Layer)) {
    return (
      "Import the component from the '@deck.gl/react' subpath named after the layer's module, " +
      "such as '@deck.gl/react/layers' for '@deck.gl/layers' or '@deck.gl/react/geo-layers' for " +
      `'@deck.gl/geo-layers', ${WRAP_ADVICE}`
    );
  }
  if (type === View) {
    // The base class has no component: deck.gl 9 used it to place children in a view's area
    return (
      "Use a view component such as MapView from '@deck.gl/react/core', and put HTML for a " +
      "view's area in <Html viewId>."
    );
  }
  if (isClass(View)) {
    return `Import the component from '@deck.gl/react/core', ${WRAP_ADVICE}`;
  }
  if (isClass(Widget)) {
    return `Import the component from '@deck.gl/react/widgets', ${WRAP_ADVICE}`;
  }
  return null;
}

/**
 * Whether `node` is a collection of children that can be read more than once, such as an array
 * or a `Set`. An iterator, such as `map.values()` or a generator, is its own iterator: reading
 * it here would leave nothing for React to render, so it is left alone.
 * @param node A `children` value, or an entry of one.
 */
function isReadableCollection(node: unknown): node is Iterable<unknown> {
  if (!node || typeof node !== 'object' || isValidElement(node)) {
    return false;
  }
  /** The method that creates the collection's iterator, if it has one. */
  const createIterator = (node as Partial<Iterable<unknown>>)[Symbol.iterator];
  return typeof createIterator === 'function' && createIterator.call(node) !== node;
}

/**
 * Lists the children React would render from `node`: arrays and other collections hold children,
 * as they do for React, and anything else is one child.
 * @param node A `children` value, or an entry of one.
 * @param into The list to add to.
 * @returns `into`.
 */
function flattenChildren(node: unknown, into: unknown[] = []): unknown[] {
  if (isReadableCollection(node)) {
    for (const child of node) {
      flattenChildren(child, into);
    }
  } else {
    into.push(node);
  }
  return into;
}

/**
 * Reports deck.gl 9 usage that this renderer can't render, with a link to the migration guide.
 * Without it a function child is dropped, and a deck.gl class used as JSX fails inside React
 * with "Class constructor cannot be invoked without 'new'".
 * @throws If `children` is a function, or a direct child is a deck.gl layer, view or widget class.
 */
export function checkDeck9Usage(props: object, children: ReactNode): void {
  /** The direct children. React's `Children` helpers skip functions, so they are walked here. */
  const list = flattenChildren(children);
  if (list.some(child => typeof child === 'function')) {
    throw new Error(
      'DeckGL: a function child is not rendered. Move it into <Html>, whose function child ' +
        `receives the view state: <Html>{viewState => ...}</Html>. See ${MIGRATION_GUIDE}#replace-html-and-function-children`
    );
  }
  for (const child of list) {
    if (
      (typeof child === 'string' && child) ||
      typeof child === 'number' ||
      typeof child === 'bigint'
    ) {
      throw new Error(
        'Text nodes are not supported. DeckGL renders deck.gl components only; wrap text in <Html>. ' +
          `See ${MIGRATION_GUIDE}#replace-html-and-function-children`
      );
    }
    const advice = isValidElement(child) ? getImportAdvice(child.type) : null;
    if (advice) {
      const name = (child as {type: {layerName?: string; name: string}}).type;
      throw new Error(
        `DeckGL: <${name.layerName ?? name.name}> is a deck.gl class, not a component. ` +
          `${advice} See ${MIGRATION_GUIDE}#change-the-imports`
      );
    }
  }
  if (process.env.NODE_ENV !== 'production') {
    for (const [name, replacement] of Object.entries(REMOVED_PROPS)) {
      if (name in props && !warnedProps.has(name)) {
        warnedProps.add(name);
        log.warn(
          `DeckGL: the \`${name}\` prop is ignored; ${replacement}. See ${MIGRATION_GUIDE}`
        )();
      }
    }
  }
}
