// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// `MapViewContext` from @vis.gl/react-fiber: `<Html>` shares its view with libraries such as
// React Map GL, and a map root attaches to an enclosing map that shares itself.
import {act, render} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {WebMercatorViewport, type Viewport} from '@deck.gl/core';
import {createDeckGL} from '@deck.gl/react/dom/components';
import {Html} from '@deck.gl/react/dom/html';
import {
  MapViewContext,
  useMapView,
  useMapViewState,
  type MapView
} from '@vis.gl/react-fiber/context';

/** The props `FakeOverlay` reads. */
type FakeOverlayProps = {onAfterRender?: (context: unknown) => void};

/** An overlay that keeps its `Deck` in `_deck`, like MapboxOverlay and MapLibreOverlay. */
class FakeOverlay {
  viewports: Viewport[] = [];
  props: FakeOverlayProps;
  viewStates: Record<string, {longitude: number; latitude: number; zoom: number}> = {};
  _deck = {viewManager: {getViewState: (viewId: string) => this.viewStates[viewId]}};
  canvas = document.createElement('canvas');

  constructor(props: FakeOverlayProps) {
    this.props = props;
  }

  setProps(props: FakeOverlayProps) {
    this.props = {...this.props, ...props};
  }

  finalize() {}

  getViewports(): Viewport[] {
    return this.viewports;
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  /** Ends a render with new viewports, calling `onAfterRender` as the overlay's `Deck` would. */
  draw(viewports: Viewport[]) {
    this.viewports = viewports;
    this.viewStates = Object.fromEntries(
      viewports.map(({id, longitude}) => [id, {longitude, latitude: 0, zoom: 1}])
    );
    act(() => this.props.onAfterRender?.({}));
  }
}

/** A map that a root can attach to. */
type FakeMap = {name: string};

/** Creates a map root that attaches to enclosing maps of `hostTypes`. */
function createFakeMapRoot(hostTypes?: string[]) {
  const overlays: FakeOverlay[] = [];
  const attached: {map: FakeMap; overlay: FakeOverlay}[] = [];
  const attach = vi.fn((map: FakeMap, overlay: FakeOverlay) => {
    attached.push({map, overlay});
    return () => {
      attached.splice(
        attached.findIndex(entry => entry.overlay === overlay && entry.map === map),
        1
      );
    };
  });
  const MapDeckGL = createDeckGL<FakeOverlayProps, FakeOverlay, FakeMap>({
    createExternalOverlay: props => {
      const overlay = new FakeOverlay(props);
      overlays.push(overlay);
      return overlay;
    },
    attach,
    hostTypes
  });
  return {MapDeckGL, overlays, attached, attach};
}

function viewport(id: string, longitude: number): Viewport {
  return new WebMercatorViewport({id, longitude, latitude: 0, zoom: 1, width: 100, height: 100});
}

/** A `MapView` of a map that never moves, as React Map GL's `<Map>` would provide. */
function mapView(hostType: string, host: FakeMap): MapView {
  const viewState = {longitude: 0, latitude: 0, zoom: 1, bearing: 0, pitch: 0};
  return {hostType, host, getViewState: () => viewState, subscribe: () => () => {}};
}

describe('<Html> shares its view in MapViewContext', () => {
  it('as a store: camera readers follow it, other view readers do not render', async () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    const parent = document.createElement('div');
    let stillRenders = 0;
    const hosts = new Set<unknown>();
    let lastView: MapView | null = null;
    function Camera() {
      const view = useMapView();
      const viewState = useMapViewState();
      if (!view || !viewState) return null;
      lastView = view;
      hosts.add(view.host);
      return (
        <output>
          {view.hostType}/{viewState.longitude}
        </output>
      );
    }
    // Reads the view but not its camera, so a camera move must not render it
    function Still() {
      useMapView();
      stillRenders++;
      return null;
    }
    const app = render(
      <MapDeckGL>
        <Html viewId="main" behind>
          <div className="main">
            <Camera />
            <Still />
          </div>
        </Html>
      </MapDeckGL>
    );
    const overlay = overlays[0];
    parent.append(overlay.canvas);
    document.body.append(parent);
    try {
      await act(async () => overlay.draw([viewport('main', 1)]));
      expect(parent.querySelector('.main')?.textContent).toBe('deck/1');
      expect([...hosts]).toEqual([overlay._deck]);

      const rendersBeforeMove = stillRenders;
      await act(async () => overlay.draw([viewport('main', 3)]));
      expect(parent.querySelector('.main')?.textContent).toBe('deck/3');
      expect(stillRenders, 'a view reader that reads no camera').toBe(rendersBeforeMove);

      // A map overlay removed from its map clears `_deck`
      (overlay as {_deck?: unknown})._deck = undefined;
      expect(lastView!.host, 'the overlay, once its Deck is gone').toBe(overlay);
    } finally {
      await act(async () => app.unmount());
      parent.remove();
    }
  });
});

describe('a map root without `map` attaches to an enclosing map', () => {
  const maplibreMap: FakeMap = {name: 'maplibre'};

  it('of a type it supports', () => {
    const {MapDeckGL, overlays, attached} = createFakeMapRoot(['maplibre']);
    const app = render(
      <MapViewContext.Provider value={mapView('maplibre', maplibreMap)}>
        <MapDeckGL />
      </MapViewContext.Provider>
    );
    expect(attached).toEqual([{map: maplibreMap, overlay: overlays[0]}]);
    app.unmount();
    expect(attached).toEqual([]);
  });

  it('not of another type, such as the view of an enclosing <Html>', () => {
    const {MapDeckGL, attach} = createFakeMapRoot(['maplibre']);
    const app = render(
      <MapViewContext.Provider value={mapView('deck', {name: 'deck'})}>
        <MapDeckGL />
      </MapViewContext.Provider>
    );
    expect(attach).not.toHaveBeenCalled();
    app.unmount();
  });

  it('not when the root has no host types', () => {
    const {MapDeckGL, attach} = createFakeMapRoot();
    const app = render(
      <MapViewContext.Provider value={mapView('maplibre', maplibreMap)}>
        <MapDeckGL />
      </MapViewContext.Provider>
    );
    expect(attach).not.toHaveBeenCalled();
    app.unmount();
  });

  it('unless `map` is passed, including `null`', () => {
    const other: FakeMap = {name: 'other'};
    const {MapDeckGL, overlays, attached, attach} = createFakeMapRoot(['maplibre']);
    const app = render(
      <MapViewContext.Provider value={mapView('maplibre', maplibreMap)}>
        <MapDeckGL map={other} />
      </MapViewContext.Provider>
    );
    expect(attached).toEqual([{map: other, overlay: overlays[0]}]);
    app.rerender(
      <MapViewContext.Provider value={mapView('maplibre', maplibreMap)}>
        <MapDeckGL map={null} />
      </MapViewContext.Provider>
    );
    expect(attached).toEqual([]);
    expect(attach.mock.calls.every(([map]) => map === other)).toBe(true);
    app.unmount();
  });
});
