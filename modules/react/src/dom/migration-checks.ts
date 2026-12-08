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

/** The subpath of `@deck.gl/react` that has a component for a deck.gl class, if it is one. */
function getClassKind(type: unknown): 'layers' | 'core' | 'widgets' | null {
  const prototype = typeof type === 'function' ? (type as {prototype?: unknown}).prototype : null;
  if (prototype instanceof Layer) {
    return 'layers';
  }
  if (prototype instanceof View) {
    return 'core';
  }
  if (prototype instanceof Widget) {
    return 'widgets';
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
    const kind = isValidElement(child) ? getClassKind(child.type) : null;
    if (kind) {
      const name = (child as {type: {layerName?: string; name: string}}).type;
      throw new Error(
        `DeckGL: <${name.layerName ?? name.name}> is a deck.gl class, not a component. ` +
          `Import the component from '@deck.gl/react/${kind}', or wrap a custom class with ` +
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
