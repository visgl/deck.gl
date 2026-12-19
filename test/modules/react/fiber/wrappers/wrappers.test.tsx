// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import * as deckAggregationLayers from '@deck.gl/aggregation-layers';
import * as deckCore from '@deck.gl/core';
import {AmbientLight, Layer, LightingEffect as DeckLightingEffect} from '@deck.gl/core';
import * as deckGeoLayers from '@deck.gl/geo-layers';
import * as deckLayers from '@deck.gl/layers';
import * as deckMeshLayers from '@deck.gl/mesh-layers';
import * as deckWidgets from '@deck.gl/widgets';
import type {EffectDefinition} from '@luma.gl/engine';
import {act, type ComponentType} from 'react';
import {afterEach, describe, expect, it} from 'vitest';

import {createTestRoot} from '../reconciler/test-renderer';
import * as aggregationLayers from '@deck.gl/react/wrappers/aggregation-layers';
import * as core from '@deck.gl/react/wrappers/core';
import {
  createEffectComponent,
  createLayerComponent,
  createViewComponent,
  createWidgetComponent
} from '@deck.gl/react/wrappers/factories';
import * as geoLayers from '@deck.gl/react/wrappers/geo-layers';
import * as layers from '@deck.gl/react/wrappers/layers';
import * as meshLayers from '@deck.gl/react/wrappers/mesh-layers';
import * as widgets from '@deck.gl/react/wrappers/widgets';

const tint = {name: 'tint', passes: []} satisfies EffectDefinition;

// Tells React that these tests wrap updates in `act`.
(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

/** Props a widget's constructor requires, in jsdom. */
const REQUIRED_WIDGET_PROPS: Record<string, object> = {
  // jsdom has no `matchMedia` for the default 'auto' mode.
  ThemeWidget: {initialThemeMode: 'light'},
  _SplitterWidget: {
    viewLayout: {
      orientation: 'horizontal',
      views: [new deckCore.MapView({id: 'left'}), new deckCore.MapView({id: 'right'})]
    }
  }
};

let unmountLast: (() => void) | undefined;

function unmountLastRoot() {
  if (unmountLast) {
    act(() => unmountLast?.());
    unmountLast = undefined;
  }
}

afterEach(unmountLastRoot);

/** Renders `element` in a new test root and returns its mock deck. It first unmounts the previous root, so one root is mounted at a time. */
async function render(element: React.ReactNode) {
  unmountLastRoot();
  const test = createTestRoot();
  unmountLast = test.unmount;
  await act(async () => {
    test.root.render(element);
    await test.flush();
  });
  return test.deck;
}

// Each subpath, the deck.gl module it mirrors, and the instances its components render.
const LAYER_MODULES = [
  ['layers', layers, deckLayers],
  ['geo-layers', geoLayers, deckGeoLayers],
  ['aggregation-layers', aggregationLayers, deckAggregationLayers],
  ['mesh-layers', meshLayers, deckMeshLayers]
] as const;

describe('built-in wrappers', () => {
  for (const [name, wrappers, deckModule] of LAYER_MODULES) {
    it(`wraps every public layer class of @deck.gl/${name} under the same name`, async () => {
      const publicLayerNames = Object.entries(deckModule)
        .filter(([key, value]) => {
          const isLayerClass = typeof value === 'function' && value.prototype instanceof Layer;
          // Underscored exports are sublayers and base classes, except the experimental _WMSLayer.
          return isLayerClass && (!key.startsWith('_') || key === '_WMSLayer');
        })
        .map(([key]) => key)
        .sort();
      expect(Object.keys(wrappers).sort()).toEqual(publicLayerNames);

      for (const [exportName, Wrapper] of Object.entries(wrappers)) {
        const LayerComponent = Wrapper as ComponentType<{id: string}>;
        const deck = await render(<LayerComponent id={exportName} />);
        const DeckLayer = deckModule[exportName as keyof typeof deckModule];
        expect(deck.layers[0]).toBeInstanceOf(DeckLayer);
        expect(deck.layers[0]?.id).toBe(exportName);
      }
    });
  }

  it('wraps every widget class of @deck.gl/widgets under the same name', async () => {
    const widgetNames = Object.entries(deckWidgets)
      .filter(
        ([, value]) => typeof value === 'function' && value.prototype instanceof deckCore.Widget
      )
      .map(([key]) => key)
      .sort();
    expect(Object.keys(widgets).sort()).toEqual(widgetNames);

    for (const [exportName, Wrapper] of Object.entries(widgets)) {
      const WidgetComponent = Wrapper as ComponentType<{id: string}>;
      const deck = await render(
        <WidgetComponent id={exportName} {...REQUIRED_WIDGET_PROPS[exportName]} />
      );
      // Checks the instance only: deck.gl's TimelineWidget overwrites the `id` prop with 'timeline'
      // through a class field. The fix is in progress upstream in deck.gl.
      expect(deck.widgets[0]).toBeInstanceOf(deckWidgets[exportName as keyof typeof deckWidgets]);
    }
  });

  it('wraps the views of @deck.gl/core and keeps their nested children', async () => {
    const viewNames = Object.entries(deckCore)
      .filter(
        ([key, value]) =>
          typeof value === 'function' && value.prototype instanceof deckCore.View && key !== 'View'
      )
      .map(([key]) => key);
    for (const viewName of viewNames) {
      expect(core).toHaveProperty(viewName);
    }

    const deck = await render(
      <core.MapView id="main">
        <layers.ScatterplotLayer id="points" data={[]} />
      </core.MapView>
    );
    expect(deck.views[0]).toBeInstanceOf(deckCore.MapView);
    expect(deck.views[0]?.id).toBe('main');
    expect(deck.getLayerIds()).toEqual(['points']);
  });

  it('wraps LightingEffect with its lights as props, and PostProcessEffect with its definition', async () => {
    const ambientLight = new AmbientLight({intensity: 0.5});
    const deck = await render(
      <>
        <core.LightingEffect ambientLight={ambientLight} />
        <core.PostProcessEffect definition={tint} uniforms={{tint: {amount: 0.2}}} />
      </>
    );

    const [lighting, postProcess] = deck.effects;
    expect(lighting).toBeInstanceOf(DeckLightingEffect);
    expect((lighting as DeckLightingEffect).ambientLight).toBe(ambientLight);
    expect(postProcess).toBeInstanceOf(deckCore.PostProcessEffect);
    // The effect's own id, `tint-pass`, plus its place among its siblings.
    expect(postProcess?.id).toBe('tint-pass/#1');
    expect((postProcess as deckCore.PostProcessEffect).props).toEqual({
      uniforms: {tint: {amount: 0.2}}
    });
  });
});

describe('ids of components without an id', () => {
  it('builds them from React keys, so a component keeps its id when the list changes', async () => {
    const renderList = (keys: string[]) =>
      render(keys.map(key => <layers.ScatterplotLayer key={key} data={[]} />));

    expect((await renderList(['roads', 'rivers'])).getLayerIds()).toEqual([
      'ScatterplotLayer/roads',
      'ScatterplotLayer/rivers'
    ]);
    // Reordering and inserting keep each keyed layer's id.
    expect((await renderList(['lakes', 'rivers', 'roads'])).getLayerIds()).toEqual([
      'ScatterplotLayer/lakes',
      'ScatterplotLayer/rivers',
      'ScatterplotLayer/roads'
    ]);
  });

  it('adds the place of a list among its siblings, and gives views and widgets ids too', async () => {
    const deck = await render(
      <>
        {['roads', 'rivers'].map(key => (
          <layers.ScatterplotLayer key={key} data={[]} />
        ))}
        <widgets.ZoomWidget key="zoom" />
        <core.MapView key="main" />
      </>
    );

    // The list is the first child of the fragment, so its items are under `#0`.
    expect(deck.getLayerIds()).toEqual(['ScatterplotLayer/#0/roads', 'ScatterplotLayer/#0/rivers']);
    expect(deck.widgets.map(widget => widget.id)).toEqual(['zoom/zoom']);
    expect(deck.views.map(view => view.id)).toEqual(['MapView/main']);
  });

  it('keeps an explicit id, and the default id of a lone component', async () => {
    expect((await render(<layers.ScatterplotLayer data={[]} />)).getLayerIds()).toEqual([
      'ScatterplotLayer'
    ]);
    expect((await render(<layers.ScatterplotLayer id="points" data={[]} />)).getLayerIds()).toEqual(
      ['points']
    );
  });
});

describe('component factories', () => {
  class TrackedLayer extends deckLayers.ScatterplotLayer {
    static layerName = 'TrackedLayer';
  }

  it('keeps the original widget ID base for React UI and explicit IDs for custom effects', async () => {
    const Zoom = createWidgetComponent(deckWidgets.ZoomWidget, {render: () => null});
    class CustomEffect extends DeckLightingEffect {
      constructor(props: {id: string}) {
        super();
        this.id = props.id;
      }
    }
    const Lighting = createEffectComponent(CustomEffect);
    const deck = await render(
      <>
        <Zoom key="left" />
        <Zoom key="right" id="zoom" />
        <Lighting key="night" id="sun" />
      </>
    );
    expect(deck.widgets.map(widget => widget.id)).toEqual(['zoom/left', 'zoom']);
    expect(deck.effects[0].id).toBe('sun');
  });

  it('wrap custom classes, named after the class for React DevTools', async () => {
    const Tracked = createLayerComponent(TrackedLayer);
    const Main = createViewComponent(deckCore.OrthographicView);
    const Zoom = createWidgetComponent(deckWidgets.ZoomWidget);
    const Lighting = createEffectComponent(DeckLightingEffect);

    expect((Tracked as {displayName?: string}).displayName).toBe('TrackedLayer');
    expect((Main as {displayName?: string}).displayName).toBe('OrthographicView');

    const deck = await render(
      <>
        <Main id="main">
          <Tracked id="tracked" data={[]} />
        </Main>
        <Zoom id="zoom" />
        <Lighting />
      </>
    );
    expect(deck.layers[0]).toBeInstanceOf(TrackedLayer);
    expect(deck.views[0]).toBeInstanceOf(deckCore.OrthographicView);
    expect(deck.widgets[0]).toBeInstanceOf(deckWidgets.ZoomWidget);
    expect(deck.effects[0]).toBeInstanceOf(DeckLightingEffect);
  });
});
