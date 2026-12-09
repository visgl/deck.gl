// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {Layer, log, View, Widget} from '@deck.gl/core';
import {Children, isValidElement, type ReactNode} from 'react';

import {MIGRATION_GUIDE} from '../shared/constants';

/** Props of the deck.gl 9 `DeckGL` that this renderer ignores, with what replaces each. */
const REMOVED_PROPS: Readonly<Record<string, string>> = {
  ContextProvider:
    'React context reaches DeckGL children and <Html> without it, so remove the prop',
  Deck: 'for a custom overlay, use createDeckGL'
};

/** Removed props already warned about, so each warns once per page. */
const warnedProps = new Set<string>();

/**
 * Says where the component for a deck.gl class is imported from, if `type` is one. Layers are
 * split over subpaths by the module they come from, which the class does not record.
 * @param type The type of a React element.
 * @returns The import advice, or `null` if `type` is not a deck.gl layer, view or widget class.
 */
function getImportAdvice(type: unknown): string | null {
  const prototype = typeof type === 'function' ? (type as {prototype?: unknown}).prototype : null;
  if (prototype instanceof Layer) {
    return (
      "the '@deck.gl/react' subpath named after the layer's module, such as " +
      "'@deck.gl/react/layers' for '@deck.gl/layers' or '@deck.gl/react/geo-layers' for " +
      "'@deck.gl/geo-layers'"
    );
  }
  if (prototype instanceof View) {
    return "'@deck.gl/react/core'";
  }
  if (prototype instanceof Widget) {
    return "'@deck.gl/react/widgets'";
  }
  return null;
}

/**
 * Reports deck.gl 9 usage that this renderer can't render, with a link to the migration guide.
 * Without it a function child is dropped, and a deck.gl class used as JSX fails inside React
 * with "Class constructor cannot be invoked without 'new'".
 * @throws If `children` is a function, or a direct child is a deck.gl layer, view or widget class.
 */
export function checkDeck9Usage(props: object, children: ReactNode): void {
  if (typeof children === 'function') {
    throw new Error(
      'DeckGL: a function child is not rendered. Move it into <Html>, whose function child ' +
        `receives the view state: <Html>{viewState => ...}</Html>. See ${MIGRATION_GUIDE}#replace-html-and-function-children`
    );
  }
  Children.forEach(children, child => {
    const advice = isValidElement(child) ? getImportAdvice(child.type) : null;
    if (advice) {
      const name = (child as {type: {layerName?: string; name: string}}).type;
      throw new Error(
        `DeckGL: <${name.layerName ?? name.name}> is a deck.gl class, not a component. ` +
          `Import the component from ${advice}, or wrap a custom class with ` +
          `a create*Component factory. See ${MIGRATION_GUIDE}#change-the-imports`
      );
    }
  });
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
