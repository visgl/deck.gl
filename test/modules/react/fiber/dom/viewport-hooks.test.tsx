// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The view hooks on a map root, with an overlay that forwards viewports and keeps its `Deck` in
// `_deck` like MapboxOverlay, MapLibreOverlay and GoogleMapsOverlay do. `viewport-hooks.spec.tsx` covers the standalone root.
import {act, render} from '@testing-library/react';
import {Component, StrictMode, useEffect, type ReactNode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {WebMercatorViewport, type Viewport} from '@deck.gl/core';
import {createDeckGL} from '@deck.gl/react/dom/components';
import {
  useDeck,
  useProjection,
  useViewState,
  type Projection
} from '@deck.gl/react/dom/viewport-hooks';

/** The props `FakeOverlay` reads. */
type FakeOverlayProps = {onAfterRender?: (context: unknown) => void};

/** An overlay that reports `viewports` and lets the test run a render. */
class FakeOverlay {
  /** What `getViewports` returns. */
  viewports: Viewport[] = [];
  /** The props the root gave the overlay. */
  props: FakeOverlayProps;
  /** The view states of the last render, by view id. A new object for each view on each render. */
  viewStates: Record<string, {longitude: number}> = {};
  /** Stands in for the overlay's `Deck`, which resolves the view states. */
  _deck = {viewManager: {getViewState: (viewId: string) => this.viewStates[viewId]}};

  constructor(props: FakeOverlayProps) {
    this.props = props;
  }

  /** Merges props, as the overlays do. */
  setProps(props: FakeOverlayProps) {
    this.props = {...this.props, ...props};
  }

  /** Does nothing: the fake holds no resources. */
  finalize() {}

  /** The viewports of the last render. */
  getViewports(): Viewport[] {
    return this.viewports;
  }

  /**
   * Ends a render with new viewports, calling `onAfterRender` as the overlay's `Deck` would.
   * @param viewports The viewports drawn.
   * @param next Viewports to move to right after drawing, before React renders, as `Deck` does
   * when it steps a camera transition.
   */
  draw(viewports: Viewport[], next?: Viewport[]) {
    this.show(viewports);
    act(() => {
      this.props.onAfterRender?.({});
      if (next) {
        this.show(next);
      }
    });
  }

  /** Sets the viewports and their view states. */
  private show(viewports: Viewport[]) {
    this.viewports = viewports;
    this.viewStates = Object.fromEntries(
      viewports.map(({id, longitude}) => [id, {longitude, latitude: 0, zoom: 1}])
    );
  }
}

/** Creates a map root backed by a `FakeOverlay`, and returns the overlays it creates. */
function createFakeMapRoot() {
  /** The overlays the root created, in order. */
  const overlays: FakeOverlay[] = [];
  /** A map root that creates a `FakeOverlay`. */
  const MapDeckGL = createDeckGL<FakeOverlayProps, FakeOverlay>({
    createExternalOverlay: props => {
      const overlay = new FakeOverlay(props);
      overlays.push(overlay);
      return overlay;
    }
  });
  return {MapDeckGL, overlays};
}

/** A viewport with the given id and longitude. */
function viewport(id: string, longitude: number): Viewport {
  return new WebMercatorViewport({id, longitude, latitude: 0, zoom: 1, width: 100, height: 100});
}

/** Catches an error from its children and shows its message. */
class Boundary extends Component<{children: ReactNode}, {message: string | null}> {
  /** The caught error's message, or `null`. */
  state = {message: null as string | null};

  /** Keeps the message, so the next render shows it. */
  static getDerivedStateFromError(error: Error) {
    return {message: error.message};
  }

  /** Renders the message once an error is caught. */
  render() {
    return this.state.message ?? this.props.children;
  }
}

describe('view hooks on a map root', () => {
  it("read the overlay's view states, and useDeck returns the overlay", () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** What the hooks returned on each render. */
    const seen: {deck: unknown; main: number | null; inset: number | null}[] = [];
    /** Records what the hooks return. */
    function Probe() {
      const deck = useDeck();
      const main = useViewState();
      const inset = useViewState('inset');
      seen.push({deck, main: main && main.longitude, inset: inset && inset.longitude});
      return null;
    }

    const app = render(
      <MapDeckGL>
        <Probe />
      </MapDeckGL>
    );
    const overlay = overlays[0];
    expect(seen.at(-1), 'the overlay, and no viewports before its first frame').toEqual({
      deck: overlay,
      main: null,
      inset: null
    });

    overlay.draw([viewport('main', 1), viewport('inset', 2)]);
    expect(seen.at(-1)).toEqual({deck: overlay, main: 1, inset: 2});

    // A render with the same viewports doesn't re-render React, though the view state objects are new
    const renders = seen.length;
    overlay.draw(overlay.viewports);
    expect(seen.length, 'same viewports').toBe(renders);

    overlay.draw([viewport('main', 3), overlay.viewports[1]]);
    expect(seen.at(-1)).toEqual({deck: overlay, main: 3, inset: 2});
    app.unmount();
  });

  it('useDeck returns the overlay before its first frame, so a component can add it to a map', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The overlays a component added to its map. */
    const added: FakeOverlay[] = [];
    /** Adds the root's overlay to a map, as an app might without `DeckGL`'s `map` prop. */
    function AddToMap() {
      const overlay = useDeck<FakeOverlay>();
      useEffect(() => {
        if (overlay) {
          added.push(overlay);
        }
      }, [overlay]);
      return null;
    }

    const app = render(
      <MapDeckGL>
        <AddToMap />
      </MapDeckGL>
    );
    expect(added, 'added without any frame').toEqual([overlays[0]]);
    app.unmount();
  });

  it('useProjection projects with the last frame, and re-renders on changed viewports', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The pixel of a fixed position on each render. */
    const pixels: (number[] | undefined)[] = [];
    /** The projection of the last render. */
    let last: Projection | null = null;
    /** Projects a fixed position in the main view. */
    function Probe() {
      last = useProjection('main');
      pixels.push(last?.project([1, 0]).map(Math.round));
      return null;
    }

    const app = render(
      <MapDeckGL>
        <Probe />
      </MapDeckGL>
    );
    const overlay = overlays[0];
    const main = viewport('main', 1);
    overlay.draw([main]);
    overlay.draw([main]);
    // The view is 100 pixels wide and centered on the position
    expect(pixels, 'once per changed viewport').toEqual([undefined, [50, 50]]);
    const position = last!.unproject([50, 50]);
    expect(position.map(value => Math.round(value * 1e6) / 1e6)).toEqual([1, 0]);
    app.unmount();
  });

  it("useViewState includes the viewport's size and padding, as a base map needs", () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The size and padding on each render. */
    const seen: unknown[] = [];
    /** Reads the main view's size and padding. */
    function Probe() {
      const viewState = useViewState('main');
      seen.push(
        viewState && {
          width: viewState.width,
          height: viewState.height,
          padding: viewState.padding
        }
      );
      return null;
    }

    const app = render(
      <MapDeckGL>
        <Probe />
      </MapDeckGL>
    );
    const padding = {top: 10, bottom: 0, left: 20, right: 0};
    overlays[0].draw([
      new WebMercatorViewport({
        id: 'main',
        longitude: 0,
        latitude: 0,
        zoom: 1,
        width: 120,
        height: 80,
        padding
      })
    ]);
    expect(seen.at(-1)).toEqual({width: 120, height: 80, padding});
    overlays[0].draw([viewport('main', 2)]);
    expect(seen.at(-1)).toEqual({width: 100, height: 100, padding: undefined});
    app.unmount();
  });

  it('the hooks read the drawn camera, not the next step of a transition', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The longitude and the pixel of a fixed position on each render. */
    const seen: {longitude?: number; x?: number}[] = [];
    /** Reads the main view. */
    function Probe() {
      const viewState = useViewState('main');
      const projection = useProjection('main');
      seen.push({longitude: viewState?.longitude, x: projection?.project([1, 0])[0]});
      return null;
    }

    const app = render(
      <MapDeckGL>
        <Probe />
      </MapDeckGL>
    );
    const overlay = overlays[0];
    overlay.draw([viewport('main', 1)], [viewport('main', 5)]);
    // The position is the drawn view's center, so it projects to the middle of the 100px view
    expect(seen.at(-1)).toEqual({longitude: 1, x: 50});
    app.unmount();
  });

  it('useViewState re-renders on changed viewports, and the app onAfterRender still runs', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The app's own callback. */
    const onAfterRender = vi.fn();
    /** The main view's longitude on each render. */
    const rendered: (number | undefined)[] = [];
    /** Reads the main view. */
    function Probe() {
      rendered.push(useViewState('main')?.longitude);
      return null;
    }

    const app = render(
      <MapDeckGL onAfterRender={onAfterRender}>
        <Probe />
      </MapDeckGL>
    );
    const overlay = overlays[0];
    const main = viewport('main', 1);
    overlay.draw([main]);
    overlay.draw([main]);
    expect(rendered, 'once per changed viewport').toEqual([undefined, 1]);
    expect(onAfterRender).toHaveBeenCalledTimes(2);

    app.unmount();
    overlay.draw([viewport('main', 2)]);
    expect(rendered, 'not after unmount').toEqual([undefined, 1]);
  });

  it('works in StrictMode', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    const decks: unknown[] = [];
    /** The main view's longitude on each render. */
    const rendered: (number | undefined)[] = [];
    /** Reads the instance and the main view. */
    function Probe() {
      decks.push(useDeck());
      rendered.push(useViewState('main')?.longitude);
      return null;
    }
    const app = render(
      <StrictMode>
        <MapDeckGL>
          <Probe />
        </MapDeckGL>
      </StrictMode>
    );
    // StrictMode replays the root's effects, which creates a second overlay; the hooks follow it
    expect(overlays).toHaveLength(2);
    const overlay = overlays[1];
    expect(decks.at(-1)).toBe(overlay);
    overlay.draw([viewport('main', 1)]);
    overlay.draw([viewport('main', 2)]);
    expect(rendered.at(-1)).toBe(2);
    // The overlay the replay replaced no longer reaches the hooks
    const count = rendered.length;
    overlays[0].draw([viewport('main', 3)]);
    expect(rendered.length, 'no subscription was left behind').toBe(count);
    app.unmount();
  });

  it.each([
    ['useViewState', () => useViewState()],
    ['useProjection', () => useProjection()]
  ])('%s throws outside DeckGL', (name, hook) => {
    /** Calls the hook outside `DeckGL`. */
    function Outside() {
      hook();
      return null;
    }
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = render(
      <Boundary>
        <Outside />
      </Boundary>
    );
    expect(app.container.textContent).toBe(`${name} must be used inside DeckGL`);
    vi.restoreAllMocks();
    app.unmount();
  });
});
