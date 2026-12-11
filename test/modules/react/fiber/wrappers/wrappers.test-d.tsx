// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {AmbientLight, OrthographicView as DeckOrthographicView} from '@deck.gl/core';
import {DataFilterExtension, type DataFilterExtensionProps} from '@deck.gl/extensions';
import {ScatterplotLayer as DeckScatterplotLayer} from '@deck.gl/layers';
import type {EffectDefinition} from '@luma.gl/engine';
import type {MapboxLayerProps} from '@deck.gl/mapbox';
import type {MapLibreLayerProps} from '@deck.gl/maplibre';
import {describe, expect, expectTypeOf, it} from 'vitest';

import '@deck.gl/react/types/jsx';
import {LightingEffect, MapView, PostProcessEffect} from '@deck.gl/react/wrappers/core';
import {
  createLayerComponent,
  createViewComponent,
  type MapLayerProps
} from '@deck.gl/react/wrappers/factories';
import {TileLayer} from '@deck.gl/react/wrappers/geo-layers';
import {GeoJsonLayer, ScatterplotLayer} from '@deck.gl/react/wrappers/layers';
import {
  _SplitterWidget as SplitterWidget,
  CompassWidget,
  InfoWidget,
  PopupWidget,
  ResetViewWidget,
  SelectorWidget,
  ToggleWidget,
  ZoomWidget
} from '@deck.gl/react/wrappers/widgets';

/** A data URL icon for widgets that require one. */
const ICON = 'data:image/svg+xml,<svg/>';

type Point = {position: [number, number]; size: number};
const points: Point[] = [{position: [0, 0], size: 1}];
const tint = {name: 'tint', passes: []} satisfies EffectDefinition;

describe('built-in wrapper types', () => {
  it('infers the data type from `data`, or takes it as a type argument', () => {
    const inferred = <ScatterplotLayer id="points" data={points} getPosition={d => d.position} />;
    const explicit = <ScatterplotLayer<Point> id="points" getRadius={d => d.size} />;

    // @ts-expect-error Accessors are checked against the inferred data type.
    const _wrongField = <ScatterplotLayer id="points" data={points} getRadius={d => d.missing} />;
    // @ts-expect-error Accessors are checked against the data type argument.
    const _wrongArgument = <ScatterplotLayer<Point> id="points" getPosition={d => d.missing} />;

    expect([inferred, explicit]).toBeDefined();
  });

  it('checks props against the layer props type', () => {
    // @ts-expect-error `getRadius` takes a number or an accessor.
    const _wrongType = <ScatterplotLayer id="points" getRadius="large" />;
    // @ts-expect-error The layer has no `radius` prop.
    const _unknownProp = <ScatterplotLayer id="points" radius={1} />;
    // @ts-expect-error `TileLayer` has no `getPosition` prop.
    const _otherLayersProp = <TileLayer id="tiles" getPosition={() => [0, 0]} />;
  });

  it('types extension props through the second type argument, as the layer class does', () => {
    const filtered = (
      <ScatterplotLayer<Point, DataFilterExtensionProps<Point>>
        id="points"
        data={points}
        extensions={[new DataFilterExtension()]}
        getFilterValue={d => d.size}
      />
    );
    // @ts-expect-error Extension props need the extension's props type.
    const _untyped = <ScatterplotLayer id="points" getFilterValue={() => 0} />;

    expect(filtered).toBeDefined();
  });

  it("takes the map overlays' layer props without a type argument", () => {
    const before = <ScatterplotLayer<Point> id="points" beforeId="labels" />;
    const slotted = <TileLayer id="tiles" slot="middle" />;
    // With extension props, the map props stay
    const both = (
      <ScatterplotLayer<Point, DataFilterExtensionProps<Point>>
        id="points"
        beforeId="labels"
        getFilterValue={d => d.size}
      />
    );
    // @ts-expect-error `slot` is one of Mapbox Standard's slots.
    const _wrongSlot = <ScatterplotLayer id="points" slot="above" />;

    // The type is declared here so the wrappers don't import the optional map packages
    expectTypeOf<MapLayerProps>().toEqualTypeOf<MapboxLayerProps>();
    expectTypeOf<Pick<MapLayerProps, 'beforeId'>>().toEqualTypeOf<MapLibreLayerProps>();

    expect([before, slotted, both]).toBeDefined();
  });

  it('types GeoJSON feature properties', () => {
    type Region = {population: number};
    const regions = (
      <GeoJsonLayer<Region> id="regions" getElevation={f => f.properties.population} />
    );
    // @ts-expect-error Feature properties are checked against the type argument.
    const _wrong = <GeoJsonLayer<Region> id="regions" getElevation={f => f.properties.area} />;

    expect(regions).toBeDefined();
  });

  it('types React content in widget slot props', () => {
    const compass = <CompassWidget tooltip={<b>North</b>} />;
    const popup = <PopupWidget position={[0, 0]} content={<b>Card</b>} marker={{text: 'Open'}} />;
    const info = (
      <InfoWidget
        mode="hover"
        getTooltip={({object}) => object && {element: <b>Card</b>, className: 'card'}}
      />
    );
    const infoNode = <InfoWidget mode="hover" getTooltip={() => <b>Card</b>} />;
    const infoText = <InfoWidget mode="hover" getTooltip={() => ({element: 'Card'})} />;
    // @ts-expect-error A plain string isn't a marker; wrap it as `{text}`.
    const _textMarker = <PopupWidget position={[0, 0]} content="Card" marker="Open" />;
    // @ts-expect-error Widgets can't wait for a promise.
    const _asyncTooltip = <InfoWidget mode="hover" getTooltip={async () => <b>Card</b>} />;
    // @ts-expect-error Widgets can't wait for a promise.
    const _asyncCompass = <CompassWidget tooltip={Promise.resolve(<b>North</b>)} />;

    expect([compass, popup, info, infoNode, infoText]).toBeDefined();
  });

  it("types React content in the other widgets' tooltip props", () => {
    const zoom = <ZoomWidget zoomInTooltip={<b>In</b>} zoomOutTooltip="Out" />;
    const toggle = <ToggleWidget icon={ICON} tooltip={<b>Off</b>} onTooltip={false} />;
    // Generic widget components keep their type arguments
    const reset = <ResetViewWidget<null> tooltip={<b>Reset</b>} />;
    const selector = (
      <SelectorWidget<number> tooltip={<b>Pick</b>} options={[{value: 1, icon: ICON}]} />
    );
    // @ts-expect-error Labels stay strings: they are also the buttons' accessible names.
    const _label = <ZoomWidget zoomInLabel={<b>In</b>} />;
    // @ts-expect-error Widgets can't wait for a promise.
    const _async = <ToggleWidget icon={ICON} tooltip={Promise.resolve(<b>Off</b>)} />;

    expect([zoom, toggle, reset, selector]).toBeDefined();
  });

  it('types views, widgets and effects', () => {
    const tree = (
      <MapView id="main" controller>
        <ScatterplotLayer id="points" data={points} getPosition={d => d.position} />
      </MapView>
    );
    const zoom = <ZoomWidget id="zoom" placement="top-right" />;
    const splitter = (
      <SplitterWidget
        id="split"
        viewLayout={{
          orientation: 'horizontal',
          views: [new DeckOrthographicView(), new DeckOrthographicView()]
        }}
      />
    );
    const lighting = <LightingEffect ambient={new AmbientLight({intensity: 1})} />;
    const postProcess = <PostProcessEffect definition={tint} uniforms={{tint: {amount: 0.5}}} />;

    // @ts-expect-error MapView has no `zoom` prop.
    const _wrongView = <MapView id="main" zoom={3} />;
    // @ts-expect-error `placement` is a fixed set of corners.
    const _wrongPlacement = <ZoomWidget placement="middle" />;
    // @ts-expect-error Lights are light instances.
    const _wrongLight = <LightingEffect ambient="bright" />;
    // @ts-expect-error Uniforms are grouped by shader module.
    const _wrongPassProp = <PostProcessEffect definition={tint} uniforms={{amount: 0.5}} />;
    // @ts-expect-error `definition` is required.
    const _missingModule = <PostProcessEffect uniforms={{tint: {amount: 0.5}}} />;

    expect([tree, zoom, splitter, lighting, postProcess]).toBeDefined();
  });
});

describe('component factory types', () => {
  class CustomLayer<DataT = unknown> extends DeckScatterplotLayer<DataT> {
    static layerName = 'CustomLayer';
  }
  const Custom = createLayerComponent(CustomLayer);
  const Orthographic = createViewComponent(DeckOrthographicView);

  it('keep the type parameters of a custom layer class', () => {
    const typed = <Custom<Point> id="custom" getPosition={d => d.position} />;
    // @ts-expect-error Accessors are checked against the data type argument.
    const _wrong = <Custom<Point> id="custom" getPosition={d => d.missing} />;

    const before = <Custom<Point> id="custom" beforeId="labels" />;

    const view = (
      <Orthographic id="main" flipY={false}>
        <Custom id="custom" />
      </Orthographic>
    );

    expect([typed, before, view]).toBeDefined();
  });
});
