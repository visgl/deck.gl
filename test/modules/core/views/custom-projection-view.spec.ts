// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {resolveCRS, WGS84_CRS} from '@deck.gl/core/utils/crs';
import {test, expect, vi} from 'vitest';
import ViewManager from '@deck.gl/core/lib/view-manager';
import * as core from '@deck.gl/core';
import * as deck from 'deck.gl';
import {
  _CustomProjectionView as CustomProjectionView,
  _CustomProjectionViewport as CustomProjectionViewport,
  _CustomProjectionController as CustomProjectionController
} from '@deck.gl/core';

const options = {crs: 'EPSG:3857'};
const viewState = {center: [0, 0, 0] as [number, number, number], zoom: 2};

test('CustomProjectionView uses the fixed Earth-circumference scale', async () => {
  const view = new CustomProjectionView(options);
  await view.initialize();
  const viewport = view.makeViewport({width: 800, height: 600, viewState})!;
  expect(viewport.projectPosition([0, 0])).toEqual([0, 0, 0]);
  expect(viewport.projectPosition([180, 0])[0]).toBeCloseTo(256, 8);
});

test('descriptor-based projection preserves camera, source CRS and inverse coordinates', async () => {
  const view = new CustomProjectionView(options);
  await view.initialize();
  const viewport = view.makeViewport({
    width: 800,
    height: 600,
    viewState: {...viewState, center: [12, 45, 0]}
  })!;
  const world = [12, 45, 123];
  const common = viewport.projectPosition(world);
  expect(viewport.center[0]).toBeCloseTo(common[0], 8);
  expect(viewport.center[1]).toBeCloseTo(common[1], 8);
  viewport.unprojectPosition(common).forEach((value, i) => expect(value).toBeCloseTo(world[i], 6));
  const target = viewport.crs.converter.WGS84.from(world);
  viewport
    .projectPosition(target, {sourceCrs: viewport.crs})
    .forEach((value, i) => expect(value).toBeCloseTo(common[i], 8));
});

test('projection descriptors normalize equivalent meter and foot target coordinates', async () => {
  const views = ['m', 'ft'].map(
    units => new CustomProjectionView({crs: `+proj=merc +a=6378137 +b=6378137 +units=${units}`})
  );
  await Promise.all(views.map(view => view.initialize()));
  const [meters, feet] = views.map(
    view => view.makeViewport({width: 800, height: 600, viewState})!
  );
  const point = [12, 45, 123];
  const expected = meters.projectPosition(point);
  feet.projectPosition(point).forEach((value, i) => expect(value).toBeCloseTo(expected[i], 7));
  feet.unprojectPosition(expected).forEach((value, i) => expect(value).toBeCloseTo(point[i], 6));
});

test('invalid inverse coordinates are reported consistently', async () => {
  const view = new CustomProjectionView(options);
  await view.initialize();
  const viewport = view.makeViewport({width: 800, height: 600, viewState})!;
  const crs = viewport.crs;
  const to = vi.spyOn(crs.converter.WGS84, 'to').mockReturnValue([Infinity, 0, 0]);
  try {
    expect(viewport.unprojectPosition([0, 0, 0]).every(Number.isNaN)).toBe(true);
    to.mockImplementation(() => {
      throw new Error('outside domain');
    });
    expect(viewport.unprojectPosition([0, 0, 0]).every(Number.isNaN)).toBe(true);
  } finally {
    to.mockRestore();
  }
});

test('Custom projection classes are exported only under experimental names', () => {
  for (const name of [
    'CustomProjectionView',
    'CustomProjectionViewport',
    'CustomProjectionController'
  ]) {
    expect(core[`_${name}`]).toBeTypeOf('function');
    expect(deck[`_${name}`]).toBe(core[`_${name}`]);
    expect(core).not.toHaveProperty(name);
    expect(deck).not.toHaveProperty(name);
  }
});

test('CustomProjectionView constructs its viewport with layout, state and projection options', async () => {
  const view = new CustomProjectionView({
    ...options,
    id: 'custom',
    x: '25%',
    y: 10,
    width: '50%',
    height: '75%',
    padding: {left: '10%', bottom: 20},
    resolution: 2,
    crs: options.crs
  });
  await view.initialize();
  const viewport = view.makeViewport({
    width: 800,
    height: 600,
    viewState: {...viewState, pitch: 40, bearing: -30}
  })!;
  expect(view.getViewportType()).toBe(CustomProjectionViewport);
  expect(viewport).toBeInstanceOf(CustomProjectionViewport);
  expect(viewport).toMatchObject({
    id: 'custom',
    x: 200,
    y: 10,
    width: 400,
    height: 450,
    pitch: 40,
    bearing: -30,
    zoom: 2,
    resolution: 2
  });
  expect(viewport.padding).toMatchObject({left: 80, bottom: 20});
  expect(viewport.getPreprojection(WGS84_CRS).preproject!([450, 100, 2])[2]).toBe(2);
  expect(viewport.projectPosition([450, 100, 2])[2]).toBe(2 * (512 / 40075016.6855));
});

test('CustomProjectionView clone, equality, state overrides and zero dimensions', async () => {
  const view = new CustomProjectionView({...options, viewState: {zoom: 4}});
  await view.initialize();
  expect(view.clone({}).equals(view)).toBe(true);
  expect(view.clone({crs: 'changed'}).equals(view)).toBe(false);
  expect(view.makeViewport({width: 800, height: 600, viewState})!.zoom).toBe(4);
  expect(view.makeViewport({width: 800, height: 600, viewState})!.pitch).toBe(0);
  expect(view.makeViewport({width: 0, height: 600, viewState})).toBeNull();
  expect(view.makeViewport({width: 800, height: 0, viewState})).toBeNull();
});

test('CustomProjectionView keeps its default id on viewports and in equality', async () => {
  const view = new CustomProjectionView(options);
  await view.initialize();
  expect(Object.hasOwn(view.props, 'id')).toBe(false);
  expect(view.makeViewport({width: 800, height: 600, viewState})!.id).toBe(view.id);
  expect(view.equals(new CustomProjectionView({...options, id: view.id}))).toBe(true);
  expect(view.equals(new CustomProjectionView({...options, id: 'other'}))).toBe(false);
});

test('CustomProjectionView configures its default and custom controllers', () => {
  expect(new CustomProjectionView(options).controller).toBeNull();
  expect(new CustomProjectionView({...options, controller: false}).controller).toBeNull();
  expect(new CustomProjectionView({...options, controller: true}).controller!.type).toBe(
    CustomProjectionController
  );
  expect(
    new CustomProjectionView({...options, controller: {keyboard: false}}).controller
  ).toMatchObject({type: CustomProjectionController, keyboard: false});
  class CustomController extends CustomProjectionController {}
  expect(
    new CustomProjectionView({...options, controller: {type: CustomController}}).controller!.type
  ).toBe(CustomController);
});

test('ViewManager immediately uses a loaded CRS and retains it across equal descriptors', async () => {
  const view = new CustomProjectionView({...options, id: 'custom'});
  const manager = new ViewManager({views: [view], viewState, width: 800, height: 600});
  try {
    expect(manager.getViewports()).toHaveLength(1);
    manager.setProps({views: [new CustomProjectionView({...options, id: 'custom'})]});
    await view.initialize();
    expect(manager.updateViewports()).toBe(false);
    expect(manager.getViewports()).toHaveLength(1);
    expect(manager.getViewports()[0]).toBeInstanceOf(CustomProjectionViewport);
  } finally {
    manager.finalize();
  }
});

test('removed custom views cannot rebuild the manager after CRS loading completes', async () => {
  const view = new CustomProjectionView(options);
  const manager = new ViewManager({views: [view], viewState, width: 800, height: 600});
  manager.setProps({views: []});
  manager.needsRedraw({clearRedrawFlags: true});
  await view.initialize();
  expect(manager.needsRedraw()).toBe(false);
  expect(manager.getViewports()).toHaveLength(0);
  manager.finalize();
});

test('invalid target CRS errors reach ViewManager onError', async () => {
  const view = new CustomProjectionView({crs: '+proj=not-a-projection'});
  const onError = vi.fn();
  const manager = new ViewManager({views: [view], viewState, onError});
  try {
    await expect(view.initialize()).rejects.toThrow();
    await Promise.resolve();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(manager.getViewports()).toHaveLength(0);
  } finally {
    manager.finalize();
  }
});

test('CustomProjectionView shares pending CRS resolution and initializes loaded CRS synchronously', async () => {
  const crs = '+proj=eqearth +lon_0=17 +datum=WGS84 +units=m';
  const first = new CustomProjectionView({crs});
  const pending = first.initialize();
  expect(pending).toBeInstanceOf(Promise);
  expect(first.initialize()).toBe(pending);
  expect(first.makeViewport({width: 800, height: 600, viewState})).toBeNull();
  const second = new CustomProjectionView({crs});
  await Promise.all([pending, second.initialize()]);
  expect(first.makeViewport({width: 800, height: 600, viewState})).toBeInstanceOf(
    CustomProjectionViewport
  );
  expect(second.makeViewport({width: 800, height: 600, viewState})).toBeInstanceOf(
    CustomProjectionViewport
  );
  const loaded = new CustomProjectionView({crs});
  expect(loaded.initialize()).toBeUndefined();
  expect(loaded.makeViewport({width: 800, height: 600, viewState})).toBeInstanceOf(
    CustomProjectionViewport
  );
});

test('prepared descriptors initialize synchronously and distinguish conversion backends', async () => {
  const base = (await resolveCRS('EPSG:3857'))!;
  const dimensions = {width: 800, height: 600, viewState};
  const prepared = (backend?: string) => ({
    ...base,
    executionIdentity: backend ? {backend, version: '1', operation: base.signature} : undefined
  });
  for (const crs of [prepared('native'), prepared()]) {
    const view = new CustomProjectionView({crs});
    expect(view.initialize()).toBeUndefined();
    expect(view.makeViewport(dimensions)!.crs).toBe(crs);
    expect(view.equals(new CustomProjectionView({crs}))).toBe(true);
    expect(view.equals(new CustomProjectionView({crs: {...crs}}))).toBe(
      Boolean(crs.executionIdentity)
    );
    expect(view.equals(new CustomProjectionView({crs: {...crs, signature: 'different'}}))).toBe(
      false
    );
    const other = new CustomProjectionView({crs: prepared('external')});
    other.initialize();
    expect(view.equals(other)).toBe(false);
    const viewport = view.makeViewport(dimensions)!;
    const replacement = other.makeViewport(dimensions)!;
    expect(viewport.projectionSignature).not.toBe(replacement.projectionSignature);
    expect(viewport.sizeScaleSignature).not.toBe(replacement.sizeScaleSignature);
  }
  expect(() => new CustomProjectionView({crs: WGS84_CRS}).initialize()).toThrow('projected CRS');
});

test('invalid prepared identities reach onError during initialization and replacement', async () => {
  const base = (await resolveCRS('EPSG:3857'))!;
  const invalid = () =>
    new CustomProjectionView({
      crs: {...base, executionIdentity: {backend: '', version: '1', operation: base.signature}}
    });
  const valid = new CustomProjectionView({crs: base});
  const onError = vi.fn();
  const manager = new ViewManager({
    views: [invalid()],
    width: 400,
    height: 300,
    viewState,
    onError
  });
  try {
    expect(onError).toHaveBeenCalledWith(expect.any(TypeError));
    expect(manager.getViewports()).toHaveLength(0);
    manager.setProps({views: [valid]});
    expect(manager.getViewports()).toHaveLength(1);
    manager.setProps({views: [invalid()]});
    expect(onError).toHaveBeenCalledTimes(2);
    expect(manager.getViewports()).toHaveLength(0);
  } finally {
    manager.finalize();
  }
});
