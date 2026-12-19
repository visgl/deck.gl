// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {Effect, Layer, LayersList, View, Widget} from '@deck.gl/core';
import {log} from '@deck.gl/core';

/** Flattens a `layers` prop, which can nest arrays and hold empty entries. */
function flattenLayers(layers: LayersList, result: Layer[] = []): Layer[] {
  for (const layer of layers) {
    if (Array.isArray(layer)) {
      flattenLayers(layer, result);
    } else if (layer) {
      result.push(layer as Layer);
    }
  }
  return result;
}

type Described = {id: string; source: string; descriptor: object};

function findDuplicates(kind: string, entries: Described[], messages: Set<string>): void {
  const seen = new Map<string, Described>();
  for (const entry of entries) {
    const first = seen.get(entry.id);
    if (first) {
      const describe = ({descriptor, source}: Described) =>
        `${descriptor.constructor.name} from ${source}`;
      messages.add(
        `Two ${kind} share the id "${entry.id}": ${describe(first)} and ${describe(entry)}`
      );
    } else {
      seen.set(entry.id, entry);
    }
  }
}

/**
 * Warns, outside production builds, when two descriptors of one kind reach deck.gl with the same
 * id, naming both. Generated ids never collide with each other, but they can equal an explicit
 * id, and the `layers` prop is added to the JSX layers without merging. Views, widgets and
 * effects from props replace JSX elements with the same id by design, so only JSX elements are
 * compared for those.
 *
 * Every update sent to deck.gl is checked, whether a commit or a prop-only `configure` sends it.
 * One render can send both, so a collision is reported only when the previous update, whose
 * messages are passed as `reported`, did not have it.
 *
 * @returns The messages for this update, to pass as `reported` next time
 */
export function warnOnDuplicateIds(
  jsx: {effects: Effect[]; layers: Layer[]; views: View[]; widgets: Widget[]},
  passedLayers: LayersList,
  reported: ReadonlySet<string> = new Set()
): ReadonlySet<string> {
  const messages = new Set<string>();
  if (process.env.NODE_ENV === 'production') {
    return messages;
  }
  const fromJsx = (element: string) => (descriptor: {id: string}) => ({
    descriptor,
    id: descriptor.id,
    source: `<${element}>`
  });
  findDuplicates(
    'layers',
    [
      ...jsx.layers.map(fromJsx('deckLayer')),
      ...flattenLayers(passedLayers).map(layer => ({
        descriptor: layer,
        id: layer.id,
        source: 'the layers prop'
      }))
    ],
    messages
  );
  findDuplicates('views', jsx.views.map(fromJsx('deckView')), messages);
  findDuplicates('widgets', jsx.widgets.map(fromJsx('deckWidget')), messages);
  findDuplicates('effects', jsx.effects.map(fromJsx('deckEffect')), messages);
  for (const message of messages) {
    if (!reported.has(message)) {
      log.warn(message)();
    }
  }
  return messages;
}
