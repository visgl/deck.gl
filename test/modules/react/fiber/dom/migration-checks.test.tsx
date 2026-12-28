// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {log, MapView as DeckMapView, View as DeckView} from '@deck.gl/core';
import {TripsLayer as DeckTripsLayer} from '@deck.gl/geo-layers';
import {ScatterplotLayer as DeckScatterplotLayer} from '@deck.gl/layers';
import {ZoomWidget as DeckZoomWidget} from '@deck.gl/widgets';
import {createElement} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {checkDeck9Usage} from '@deck.gl/react/dom/migration-checks';
import {createInstance, createTextInstance} from '@deck.gl/react/reconciler/config';
import {MIGRATION_GUIDE} from '@deck.gl/react/shared/constants';
import {ScatterplotLayer} from '@deck.gl/react/wrappers/layers';

describe('deck.gl 9 usage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects a function child and points to <Html>', () => {
    const child = (() => null) as unknown as React.ReactNode;
    expect(() => checkDeck9Usage({}, child)).toThrow(
      `${MIGRATION_GUIDE}#replace-html-and-function-children`
    );
  });

  it.each([
    [DeckScatterplotLayer, 'ScatterplotLayer', 'layers'],
    // A layer outside @deck.gl/layers: the advice names its own subpath too
    [DeckTripsLayer, 'TripsLayer', 'geo-layers'],
    [DeckMapView, 'MapView', 'core'],
    // The base class itself, as in deck.gl 9's <View id="...">, which has no component
    [DeckView, 'View', 'core.*<Html viewId>'],
    [DeckZoomWidget, 'ZoomWidget', 'widgets']
  ])('rejects the deck.gl class %o as JSX and names its subpath', (DeckClass, name, subpath) => {
    // deck.gl 9 code such as <ScatterplotLayer /> with the class from @deck.gl/layers
    const child = createElement(DeckClass as unknown as React.FC);
    expect(() => checkDeck9Usage({}, [child])).toThrow(
      new RegExp(`<${name}> is a deck\\.gl class.*@deck\\.gl/react/${subpath}.*#change-the-imports`)
    );
  });

  it('rejects a function child that has siblings', () => {
    const children = [createElement(ScatterplotLayer, {key: 'a', id: 'a'}), [() => null]];
    expect(() => checkDeck9Usage({}, children as unknown as React.ReactNode)).toThrow(
      `${MIGRATION_GUIDE}#replace-html-and-function-children`
    );
  });

  it('checks children in an iterable that is not an array', () => {
    const children = new Set([createElement(DeckMapView as unknown as React.FC)]);
    expect(() => checkDeck9Usage({}, children as unknown as React.ReactNode)).toThrow(
      /<MapView> is a deck\.gl class/
    );
  });

  it('leaves a one-shot iterator of children for React to read', () => {
    const layers = new Map([['a', createElement(ScatterplotLayer, {key: 'a', id: 'a'})]]);
    const children = layers.values();
    expect(() => checkDeck9Usage({}, children as unknown as React.ReactNode)).not.toThrow();
    expect([...children], 'still holds its children').toHaveLength(1);
  });

  it('accepts components, fragments and empty children', () => {
    const children = [createElement(ScatterplotLayer, {id: 'points', key: 'points'}), null, false];
    expect(() => checkDeck9Usage({}, children)).not.toThrow();
    expect(() => checkDeck9Usage({}, undefined)).not.toThrow();
  });

  it('warns once about a prop the renderer ignores', () => {
    const warn = vi.spyOn(log, 'warn').mockReturnValue(() => {});
    checkDeck9Usage({ContextProvider: () => null}, null);
    checkDeck9Usage({ContextProvider: () => null}, null);
    checkDeck9Usage({layers: []}, null);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('`ContextProvider` prop is ignored');
    expect(warn.mock.calls[0][0]).toContain(MIGRATION_GUIDE);
  });

  it('points HTML and text children to <Html>', () => {
    expect(() => createInstance('div', {}, {} as never, {} as never, {} as never)).toThrow(
      `${MIGRATION_GUIDE}#replace-html-and-function-children`
    );
    expect(() => createTextInstance()).toThrow(
      `${MIGRATION_GUIDE}#replace-html-and-function-children`
    );
  });
});
