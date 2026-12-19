// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  type Effect,
  type Layer,
  LightingEffect,
  log,
  MapView,
  PostProcessEffect,
  type View,
  type Widget
} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import * as fc from 'fast-check';
import React from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {createTestRoot} from './test-renderer';
import {TestWidget} from './test-widget';

/** Keys that look like the format's own syntax, or like another key once escaped. */
const AWKWARD_KEYS = [
  '',
  '/',
  '#',
  ':',
  '%',
  '-',
  '0',
  '1',
  '#0',
  '#1',
  'a/b',
  'a-b',
  '%2F',
  '%2D',
  '%23',
  '#1/x',
  'ScatterplotLayer',
  'a b',
  'é'
];

const keyArbitrary = fc.oneof(fc.constantFrom(...AWKWARD_KEYS), fc.string({unit: 'grapheme'}));

type Segment = {key: string} | {index: number};

/** Reads an id back into its base and segments, or returns `null` for any other string. */
function parseId(id: string): {base: string; segments: Segment[]} | null {
  const [encodedBase, ...rest] = id.split('/');
  try {
    const base = decodeURIComponent(encodedBase);
    if (encodeURIComponent(base) !== encodedBase) {
      return null;
    }
    const segments: Segment[] = [];
    for (const segment of rest) {
      if (segment.startsWith('#')) {
        if (!/^#\d+$/.test(segment)) {
          return null;
        }
        segments.push({index: Number(segment.slice(1))});
      } else {
        const key = decodeURIComponent(segment);
        // Only the escaped form of a key is a segment, so `-` and other escapable text is not.
        if (encodeURIComponent(key).replaceAll('-', '%2D') !== segment) {
          return null;
        }
        segments.push({key});
      }
    }
    return {base, segments};
  } catch {
    return null;
  }
}

/** A random tree of components, fragments, views and layers, none of them with an id. */
type TreeNode = {
  kind: 'component' | 'fragment' | 'layer' | 'view';
  key: string | null;
  children: TreeNode[];
};

const {children: forestArbitrary} = fc.letrec<{tree: TreeNode; children: TreeNode[]}>(tie => ({
  children: fc.array(tie('tree'), {maxLength: 3}).map(children => {
    // React keys must be unique among siblings, so a repeated key is dropped.
    const seen = new Set<string>();
    return children.map(child => {
      if (child.key !== null && seen.has(child.key)) {
        return {...child, key: null};
      }
      if (child.key !== null) {
        seen.add(child.key);
      }
      return child;
    });
  }),
  tree: fc.record({
    children: fc.oneof(
      {depthSize: 'small', withCrossShrink: true},
      fc.constant([]),
      tie('children')
    ),
    key: fc.option(keyArbitrary, {freq: 2, nil: null}),
    kind: fc.constantFrom<TreeNode['kind']>('component', 'fragment', 'layer', 'view')
  }) as fc.Arbitrary<TreeNode>
}));

function Group({children}: {children?: React.ReactNode}) {
  return React.createElement(React.Fragment, null, children);
}

function renderTree(node: TreeNode, insideView: boolean): React.ReactElement {
  const children = node.children.map(child =>
    renderTree(child, insideView || node.kind === 'view')
  );
  const key = node.key ?? undefined;
  switch (node.kind) {
    case 'component':
      return React.createElement(Group, {key}, ...children);
    case 'fragment':
      return React.createElement(React.Fragment, {key}, ...children);
    case 'layer':
      return React.createElement(
        'deckLayer',
        {key, type: ScatterplotLayer, props: {data: []}},
        ...children
      );
    case 'view':
      // deck.gl does not nest views, so a view inside a view becomes a component.
      return insideView
        ? React.createElement(Group, {key}, ...children)
        : React.createElement('deckView', {key, type: MapView, props: {}}, ...children);
  }
}

describe('element ids in a rendered tree', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gives every layer and view a distinct id that stays the same between renders', async () => {
    const warnSpy = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    const errorSpy = vi.spyOn(console, 'error');

    await fc.assert(
      fc.asyncProperty(forestArbitrary, async trees => {
        const {root, deck, unmount} = createTestRoot();
        const render = () =>
          React.act(async () => {
            root.render(
              React.createElement(React.Fragment, null, ...trees.map(t => renderTree(t, false)))
            );
          });
        const getIds = (descriptors: (Layer | View)[]) => descriptors.map(({id}) => id);

        try {
          await render();
          const layerIds = getIds(deck.layers);
          const viewIds = getIds(deck.views);
          expect(new Set(layerIds).size).toBe(layerIds.length);
          expect(new Set(viewIds).size).toBe(viewIds.length);
          for (const id of [...layerIds, ...viewIds]) {
            expect(parseId(id)).not.toBeNull();
          }

          // New instances at the same positions get the same ids, so deck.gl matches them.
          await render();
          expect(getIds(deck.layers)).toEqual(layerIds);
          expect(getIds(deck.views)).toEqual(viewIds);
        } finally {
          React.act(() => unmount());
        }
      }),
      {numRuns: 150}
    );

    expect(
      warnSpy.mock.calls.filter(([message]) => String(message).includes('share the id'))
    ).toEqual([]);
    // React reports duplicate keys with console.error; the generator never makes them.
    expect(errorSpy.mock.calls.filter(([message]) => String(message).includes('key'))).toEqual([]);
  });
});

describe('element ids across roots', () => {
  // A server-rendered page and its client are separate processes, and a remount is a fresh root.
  // Generated ids come only from each element's class and position, so every one of them must
  // give the same ids for the same tree.
  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function renderIds(element: React.ReactElement) {
    const {root, deck, unmount} = createTestRoot();
    try {
      await React.act(async () => {
        root.render(element);
      });
      const ids = (descriptors: {id: string}[]) => descriptors.map(({id}) => id);
      return {
        layers: ids(deck.layers),
        views: ids(deck.views),
        widgets: ids(deck.widgets),
        effects: ids(deck.effects)
      };
    } finally {
      React.act(() => unmount());
    }
  }

  it('gives the same ids for the same tree in a separate root and after a remount', async () => {
    vi.spyOn(log, 'warn').mockReturnValue(() => {});

    await fc.assert(
      fc.asyncProperty(forestArbitrary, async trees => {
        const tree = () =>
          React.createElement(React.Fragment, null, ...trees.map(t => renderTree(t, false)));
        const first = await renderIds(tree());
        // A second root stands in for the other process; a third for a remount.
        expect(await renderIds(tree())).toEqual(first);
        expect(await renderIds(tree())).toEqual(first);
      }),
      {numRuns: 100}
    );
  });

  it('gives the same ids to nested, escaped and generated keys of every kind', async () => {
    vi.spyOn(log, 'warn').mockReturnValue(() => {});
    const tree = () =>
      React.createElement(
        Group,
        {key: 'outer/a-b'},
        React.createElement(
          Group,
          {key: '#1'},
          React.createElement('deckLayer', {
            key: 'é %2F',
            type: ScatterplotLayer,
            props: {data: []}
          }),
          React.createElement('deckLayer', {type: ScatterplotLayer, props: {data: []}})
        ),
        React.createElement('deckView', {key: 'main', type: MapView, props: {}}),
        React.createElement('deckView', {key: 'mini:map', type: MapView, props: {}}),
        React.createElement('deckWidget', {
          key: 'zoom',
          type: TestWidget,
          idBase: 'test-widget',
          props: {}
        }),
        React.createElement('deckWidget', {
          key: '',
          type: TestWidget,
          idBase: 'test-widget',
          props: {}
        }),
        React.createElement('deckEffect', {
          key: 'night',
          type: LightingEffect,
          props: []
        })
      );

    const first = await renderIds(tree());
    expect(first.layers).toHaveLength(2);
    expect(new Set(first.layers).size).toBe(2);
    expect(new Set(first.widgets).size).toBe(2);
    expect(first.effects).toEqual(['lighting-effect/outer%2Fa%2Db/night']);
    expect(await renderIds(tree())).toEqual(first);
    expect(await renderIds(tree())).toEqual(first);
  });
});

describe('explicit ids', () => {
  it('leaves a native widget untouched when its sibling suspends', () => {
    const widget = new TestWidget({});
    const {root, deck, unmount} = createTestRoot();
    const pending = new Promise<void>(() => {});
    function Wait(): never {
      throw pending;
    }
    try {
      root.renderSync(
        React.createElement(
          React.Suspense,
          {fallback: null},
          React.createElement('deckWidget', {key: 'candidate', widget}),
          React.createElement(Wait)
        )
      );
      expect(deck.widgets).toHaveLength(0);
      expect(widget.id).toBe('test-widget');
      expect(widget.props.id).toBe('test-widget');
    } finally {
      React.act(() => unmount());
    }
  });

  it('keeps an explicit id equal to the class default in a keyed list next to a sibling', async () => {
    const warnSpy = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    const {root, deck, unmount} = createTestRoot();
    const keyed = (key: string, type: string, props: object) =>
      React.createElement(type, {key, ...props});
    const rawEffect = new LightingEffect();
    try {
      await React.act(async () => {
        root.render(
          React.createElement(
            React.Fragment,
            null,
            keyed('main', 'deckView', {view: new MapView({id: 'MapView'})}),
            keyed('minimap', 'deckView', {type: MapView, props: {x: '75%', width: '25%'}}),
            keyed('roads', 'deckLayer', {
              layer: new ScatterplotLayer({data: [], id: 'ScatterplotLayer'})
            }),
            keyed('rail', 'deckLayer', {type: ScatterplotLayer, props: {data: []}}),
            keyed('zoom', 'deckWidget', {widget: new TestWidget({id: 'test-widget'})}),
            keyed('legend', 'deckWidget', {type: TestWidget, idBase: 'test-widget', props: {}}),
            keyed('sun', 'deckEffect', {effect: rawEffect}),
            keyed('night', 'deckEffect', {type: LightingEffect, props: []})
          )
        );
      });
      expect(deck.views.map(({id}) => id)).toEqual(['MapView', 'MapView/minimap']);
      expect(deck.layers.map(({id}) => id)).toEqual(['ScatterplotLayer', 'ScatterplotLayer/rail']);
      expect(deck.widgets.map(({id}) => id)).toEqual(['test-widget', 'test-widget/legend']);
      // An effect passed in keeps its id; one a component built gets an id from its path.
      expect(deck.effects.map(({id}) => id)).toEqual(['lighting-effect', 'lighting-effect/night']);
      expect(rawEffect.id).toBe('lighting-effect');
      expect(
        warnSpy.mock.calls.filter(([message]) => String(message).includes('share the id'))
      ).toEqual([]);
    } finally {
      React.act(() => unmount());
      warnSpy.mockRestore();
    }
  });
});

describe('duplicate id warnings', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function renderAndCollectWarnings(
    element: React.ReactElement,
    configure: Parameters<ReturnType<typeof createTestRoot>['root']['configure']>[0] = {}
  ): Promise<string[]> {
    const warnSpy = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    const {root, unmount} = createTestRoot();
    try {
      root.configure(configure);
      await React.act(async () => {
        root.render(element);
      });
      return warnSpy.mock.calls.map(([message]) => String(message));
    } finally {
      React.act(() => unmount());
    }
  }

  it('warns when keyed native widgets share their default id and leaves both unchanged', async () => {
    const widgets = [new TestWidget({}), new TestWidget({})];
    const warnings = await renderAndCollectWarnings(
      React.createElement(
        React.Fragment,
        null,
        ...widgets.map((widget, key) => React.createElement('deckWidget', {key, widget}))
      )
    );
    expect(warnings).toContain(
      'Two widgets share the id "test-widget": TestWidget from <deckWidget> and TestWidget from <deckWidget>'
    );
    expect(widgets.map(widget => widget.id)).toEqual(['test-widget', 'test-widget']);
  });

  it('names an explicit id that equals a generated one', async () => {
    const warnings = await renderAndCollectWarnings(
      React.createElement(
        React.Fragment,
        null,
        React.createElement('deckLayer', {key: 'a', type: ScatterplotLayer, props: {data: []}}),
        React.createElement('deckLayer', {
          layer: new ScatterplotLayer({data: [], id: 'ScatterplotLayer/a'})
        })
      )
    );

    expect(warnings).toContain(
      'Two layers share the id "ScatterplotLayer/a": ScatterplotLayer from <deckLayer> and ' +
        'ScatterplotLayer from <deckLayer>'
    );
  });

  it('names a layers prop entry that shares an id with a JSX layer', async () => {
    const warnings = await renderAndCollectWarnings(
      React.createElement(
        React.Fragment,
        null,
        React.createElement('deckLayer', {layer: new ScatterplotLayer({data: [], id: 'points'})}),
        React.createElement('deckLayer', {type: ScatterplotLayer, props: {data: []}})
      ),
      {layers: [[new ScatterplotLayer({data: [], id: 'points'})], null]}
    );

    expect(warnings).toEqual([
      'Two layers share the id "points": ScatterplotLayer from <deckLayer> and ScatterplotLayer ' +
        'from the layers prop'
    ]);
  });

  it('names JSX views with one id, but not a prop view that replaces a JSX view', async () => {
    const warnings = await renderAndCollectWarnings(
      React.createElement(
        React.Fragment,
        null,
        React.createElement('deckView', {view: new MapView({id: 'main'})}),
        React.createElement('deckView', {view: new MapView({id: 'main'})}),
        React.createElement('deckView', {view: new MapView({id: 'minimap'})})
      ),
      {views: [new MapView({id: 'minimap'})]}
    );

    expect(warnings).toEqual([
      'Two views share the id "main": MapView from <deckView> and MapView from <deckView>'
    ]);
  });

  it('names a layers prop entry that a later configure adds beside a JSX layer', async () => {
    const warnSpy = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    const {root, deck, unmount} = createTestRoot();
    const warnings = () => warnSpy.mock.calls.map(([message]) => String(message));
    const message =
      'Two layers share the id "points": ScatterplotLayer from <deckLayer> and ScatterplotLayer ' +
      'from the layers prop';
    const jsx = React.createElement('deckLayer', {
      layer: new ScatterplotLayer({data: [], id: 'points'})
    });

    try {
      await React.act(async () => {
        root.render(jsx);
      });
      expect(warnings()).toEqual([]);

      // A prop-only update sends the committed JSX layers again, with the new prop layer.
      root.configure({layers: [new ScatterplotLayer({data: [], id: 'points'})]});
      expect(deck.getLayerIds()).toEqual(['points', 'points']);
      expect(warnings()).toEqual([message]);

      // The same collision, sent again by a configure and a commit, is reported once.
      root.configure({layers: [new ScatterplotLayer({data: [], id: 'points'})]});
      await React.act(async () => {
        root.render(jsx);
      });
      expect(warnings()).toEqual([message]);

      // Once it is gone, it is reported again if it comes back.
      root.configure({layers: []});
      root.configure({layers: [new ScatterplotLayer({data: [], id: 'points'})]});
      expect(warnings()).toEqual([message, message]);
    } finally {
      React.act(() => unmount());
    }
  });

  it('stays quiet in production builds', async () => {
    const env = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const warnings = await renderAndCollectWarnings(
        React.createElement(
          React.Fragment,
          null,
          React.createElement('deckLayer', {layer: new ScatterplotLayer({data: [], id: 'x'})}),
          React.createElement('deckLayer', {layer: new ScatterplotLayer({data: [], id: 'x'})})
        )
      );
      expect(warnings).toEqual([]);
    } finally {
      process.env.NODE_ENV = env;
    }
  });
});

describe('merging props with JSX elements that have generated ids', () => {
  function createInvert() {
    return new PostProcessEffect({name: 'invert', passes: []});
  }

  /** Renders `jsx` with `effects` and `widgets` props in a new test root. */
  async function renderWithProps(
    jsx: React.ReactElement[],
    props: {effects?: Effect[]; widgets?: Widget[]}
  ) {
    const test = createTestRoot();
    test.root.configure(props);
    await React.act(async () => {
      test.root.render(React.createElement(React.Fragment, null, ...jsx));
    });
    return test;
  }

  it('keeps every effect from props, in either order, after one has left JSX', async () => {
    const lighting = new LightingEffect();
    const first = await renderWithProps(
      [
        React.createElement('deckEffect', {effect: lighting}),
        React.createElement('deckEffect', {
          type: PostProcessEffect,
          props: [{name: 'invert', passes: []}]
        })
      ],
      {}
    );
    const reused = first.deck.effects[1];
    expect(reused.id).toBe('invert-pass/#1');
    React.act(() => first.unmount());

    for (const order of ['reused first', 'new first']) {
      const fresh = createInvert();
      const effects = order === 'reused first' ? [reused, fresh] : [fresh, reused];
      const test = await renderWithProps([React.createElement('deckEffect', {effect: lighting})], {
        effects
      });
      try {
        expect(new Set(test.deck.effects)).toEqual(new Set([lighting, reused, fresh]));
      } finally {
        React.act(() => test.unmount());
      }
    }
  });

  it('keeps every widget from props, in either order, after one has left JSX', async () => {
    const first = await renderWithProps(
      [
        React.createElement('deckWidget', {widget: new TestWidget({id: 'legend'})}),
        React.createElement('deckWidget', {type: TestWidget, idBase: 'test-widget', props: {}})
      ],
      {}
    );
    const reused = first.deck.widgets[1];
    expect(reused.id).toBe('test-widget/#1');
    React.act(() => first.unmount());

    for (const order of ['reused first', 'new first']) {
      const fresh = new TestWidget({});
      const widgets = order === 'reused first' ? [reused, fresh] : [fresh, reused];
      const legend = new TestWidget({id: 'legend'});
      const test = await renderWithProps([React.createElement('deckWidget', {widget: legend})], {
        widgets
      });
      try {
        expect(new Set(test.deck.widgets)).toEqual(new Set([legend, reused, fresh]));
      } finally {
        React.act(() => test.unmount());
      }
    }
  });

  it('lets a prop entry replace only the JSX element with its final id', async () => {
    const minimap = new MapView({id: 'minimap'});
    const test = await renderWithProps(
      [
        React.createElement('deckView', {key: 'a', type: MapView, props: {}}),
        React.createElement('deckView', {key: 'b', type: MapView, props: {}})
      ],
      {}
    );
    try {
      // A prop view with the class default id matches no generated id, so it is added.
      await React.act(async () => test.root.configure({views: [new MapView(), minimap]}));
      expect(test.deck.views.map(({id}) => id)).toEqual([
        'MapView/a',
        'MapView/b',
        'MapView',
        'minimap'
      ]);
      // A prop view with a generated id replaces that element only.
      const replacement = new MapView({id: 'MapView/b'});
      await React.act(async () => test.root.configure({views: [replacement]}));
      expect(test.deck.views.map(({id}) => id)).toEqual(['MapView/a', 'MapView/b']);
      expect(test.deck.views[1]).toBe(replacement);
    } finally {
      React.act(() => test.unmount());
    }
  });

  it('lets a prop entry replace a JSX element with the same id', async () => {
    // A <deckEffect> keeps its effect's id, `lighting-effect`, which the prop entry also has.
    const jsxLighting = new LightingEffect();
    const propLighting = new LightingEffect();
    const test = await renderWithProps(
      [
        React.createElement('deckEffect', {effect: createInvert()}),
        React.createElement('deckEffect', {effect: jsxLighting})
      ],
      {effects: [propLighting]}
    );
    try {
      expect(jsxLighting.id).toBe('lighting-effect');
      expect(test.deck.effects).toContain(propLighting);
      expect(test.deck.effects).not.toContain(jsxLighting);
    } finally {
      React.act(() => test.unmount());
    }
  });
});
