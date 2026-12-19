// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

import {LightingEffect, MapView} from '@deck.gl/core';
import {ScatterplotLayer} from '@deck.gl/layers';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {deckAdapter} from '@deck.gl/react/reconciler/config';
import type {Props, Type} from '@vis.gl/react-fiber';
import {setupLogSpy} from './test-utils';
import {TestWidget} from './test-widget';

const {createNode} = deckAdapter;

describe('config-instance-creation', () => {
  let originalEnv: string | undefined;

  beforeEach(() => {
    originalEnv = process.env.NODE_ENV;
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.NODE_ENV = originalEnv;
    }
    vi.restoreAllMocks();
  });

  describe('createNode()', () => {
    it('retains explicitly identified descriptors of each kind', () => {
      const layer = new ScatterplotLayer({id: 'points', data: []});
      const view = new MapView({id: 'main'});
      const widget = new TestWidget({id: 'legend'});
      const effect = new LightingEffect();
      expect(createNode('deckLayer', {layer}, [])).toBe(layer);
      expect(createNode('deckView', {view}, [])).toBe(view);
      expect(createNode('deckWidget', {widget}, [])).toBe(widget);
      expect(createNode('deckEffect', {effect}, [])).toBe(effect);
    });

    it('throws when an element is missing its descriptor or gets another kind', () => {
      const layer = new ScatterplotLayer({data: [], id: 'points'});
      const view = new MapView({id: 'main'});
      const widget = new TestWidget({id: 'widget'});
      const cases: [Type, Props, string][] = [
        ['deckLayer', {}, '<deckLayer> needs a Layer, got undefined'],
        ['deckLayer', {layer: null as never}, '<deckLayer> needs a Layer, got null'],
        ['deckLayer', {layer: view as never}, '<deckLayer> needs a Layer, got MapView'],
        ['deckLayer', {layer: widget as never}, '<deckLayer> needs a Layer, got TestWidget'],
        ['deckLayer', {layer: {id: 'plain'} as never}, '<deckLayer> needs a Layer, got Object'],
        ['deckView', {}, '<deckView> needs a View, got undefined'],
        ['deckView', {view: layer as never}, '<deckView> needs a View, got ScatterplotLayer'],
        ['deckWidget', {}, '<deckWidget> needs a Widget, got undefined'],
        [
          'deckWidget',
          {widget: layer as never},
          '<deckWidget> needs a Widget, got ScatterplotLayer'
        ],
        ['deckEffect', {}, '<deckEffect> needs a deck.gl effect, got undefined'],
        [
          'deckEffect',
          {effect: layer as never},
          '<deckEffect> needs a deck.gl effect, got ScatterplotLayer'
        ],
        [
          'deckEffect',
          {effect: widget as never},
          '<deckEffect> needs a deck.gl effect, got TestWidget'
        ],
        [
          'deckEffect',
          {effect: {id: 'plain'} as never},
          '<deckEffect> needs a deck.gl effect, got Object'
        ],
        [
          'deckLayer',
          {layer: new LightingEffect() as never},
          '<deckLayer> needs a Layer, got LightingEffect'
        ],
        // Only the deck-prefixed names are elements; the unprefixed names are unknown.
        ['layer', {layer}, 'Unsupported element <layer>'],
        ['view', {view}, 'Unsupported element <view>'],
        ['widget', {widget}, 'Unsupported element <widget>'],
        ['effect', {effect: new LightingEffect()}, 'Unsupported element <effect>'],
        ['div', {}, 'Unsupported element <div>']
      ];

      // The check runs in every build, not only in development.
      for (const env of ['development', 'production']) {
        process.env.NODE_ENV = env;
        for (const [type, props, message] of cases) {
          expect(() => createNode(type, props, [])).toThrow(message);
        }
      }
    });

    it('throws when an update swaps in another kind of descriptor', () => {
      const layer = new ScatterplotLayer({data: [], id: 'points'});
      const view = new MapView({id: 'main'});
      expect(deckAdapter.shouldReuseNode?.('deckLayer', {layer}, {layer: view})).toBe(false);
      expect(() => createNode('deckLayer', {layer: view}, [])).toThrow(
        '<deckLayer> needs a Layer, got MapView'
      );
    });

    it('preserves each native instance and its default id across different paths', () => {
      const widget = new TestWidget({});
      const descriptors = {
        layer: new ScatterplotLayer({data: []}),
        view: new MapView(),
        widget,
        effect: new LightingEffect()
      };
      for (const [prop, instance] of Object.entries(descriptors)) {
        const type = `deck${prop[0].toUpperCase()}${prop.slice(1)}`;
        const id = instance.id;
        for (const path of [['a'], ['#1', 'b']]) {
          expect(createNode(type, {[prop]: instance}, path)).toBe(instance);
          expect(instance.id).toBe(id);
        }
      }
      expect(widget.props.id).toBe('test-widget');
    });

    it('generates ids for component declarations before constructing widgets', () => {
      const {warnSpy} = setupLogSpy();
      const path = ['#0', 'a%2Fb'];
      class TrackedWidget extends TestWidget {
        initialId = this.id;
      }
      const create = (type: Type, props: Props) => createNode(type, props, path);
      expect(create('deckLayer', {type: ScatterplotLayer, props: {data: []}})).toMatchObject({
        id: 'ScatterplotLayer/#0/a%2Fb'
      });
      expect(create('deckView', {type: MapView, props: {}})).toMatchObject({
        id: 'MapView/#0/a%2Fb'
      });
      const id = 'test-widget/#0/a%2Fb';
      expect(
        create('deckWidget', {type: TrackedWidget, props: {}, idBase: 'test-widget'})
      ).toMatchObject({id, initialId: id, props: {id}});
      const effect = create('deckEffect', {type: LightingEffect, props: []});
      expect(effect).toMatchObject({id: 'lighting-effect/#0/a%2Fb'});
      expect(createNode('deckEffect', {effect}, ['other'])).toBe(effect);
      expect(effect).toMatchObject({id: 'lighting-effect/#0/a%2Fb'});
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('leaves empty id handling to the widget constructor', () => {
      class TrackedWidget extends TestWidget {
        constructor(props: {id?: string}) {
          expect(props.id).toBe('');
          super(props);
        }
      }
      const node = createNode('deckWidget', {type: TrackedWidget, props: {id: ''}}, ['a']);
      expect(node).toMatchObject({id: new TestWidget({id: ''}).id});
    });

    it("keeps an explicit id that equals the class's default id", () => {
      const path = ['#0', 'a'];
      const create = (type: Type, props: Props) => createNode(type, props, path);

      const layer = new ScatterplotLayer({data: [], id: 'ScatterplotLayer'});
      expect(create('deckLayer', {layer})).toBe(layer);
      const view = new MapView({id: 'MapView'});
      expect(create('deckView', {view})).toBe(view);
      const widget = new TestWidget({id: 'test-widget'});
      expect(create('deckWidget', {widget})).toBe(widget);
      expect(widget.id).toBe('test-widget');
      expect(widget.props.id).toBe('test-widget');
    });

    it('keeps the id of an effect passed in, which cannot say whether its id was chosen', () => {
      const path = ['#0', 'a'];
      const effect = new LightingEffect();
      expect(createNode('deckEffect', {effect}, path)).toBe(effect);
      expect(effect.id).toBe('lighting-effect');
      effect.id = 'sun';
      createNode('deckEffect', {effect}, path);
      expect(effect.id).toBe('sun');
    });
  });

  it('reuses a descriptor only while its source prop is unchanged', () => {
    for (const [type, prop] of Object.entries({
      deckLayer: 'layer',
      deckView: 'view',
      deckWidget: 'widget',
      deckEffect: 'effect'
    })) {
      const descriptor = {};
      const before = {[prop]: descriptor};
      expect(deckAdapter.shouldReuseNode?.(type, before, {...before, children: []})).toBe(true);
      expect(deckAdapter.shouldReuseNode?.(type, before, {[prop]: {}})).toBe(false);
      expect(deckAdapter.shouldReuseNode?.(type, before, {})).toBe(false);
    }
  });
});
