// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The viewport hooks on a map root, with an overlay that forwards viewports like MapboxOverlay,
// MapLibreOverlay and GoogleMapsOverlay do. `viewport-hooks.spec.tsx` covers the standalone root.
import {act, render} from '@testing-library/react';
import {Component, StrictMode, useEffect, type ReactNode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {WebMercatorViewport, type Viewport} from '@deck.gl/core';
import {createDeckGL} from '@deck.gl/react/dom/components';
import {useDeck, useViewport, useViewportListener} from '@deck.gl/react/dom/viewport-hooks';

/** The props `FakeOverlay` reads. */
type FakeOverlayProps = {onAfterRender?: (context: unknown) => void};

/** An overlay that reports `viewports` and lets the test run a render. */
class FakeOverlay {
  /** What `getViewports` returns. */
  viewports: Viewport[] = [];
  /** The props the root gave the overlay. */
  props: FakeOverlayProps;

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

  /** Ends a render with new viewports, calling `onAfterRender` as the overlay's `Deck` would. */
  draw(viewports: Viewport[]) {
    this.viewports = viewports;
    act(() => this.props.onAfterRender?.({}));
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

/** A viewport with the given id and zoom. */
function zoomed(id: string, zoom: number): Viewport {
  return new WebMercatorViewport({id, longitude: 0, latitude: 0, zoom, width: 100, height: 100});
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

describe('viewport hooks on a map root', () => {
  it('read the overlay viewports, and useDeck returns the overlay', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** What the hooks returned on each render. */
    const seen: {deck: unknown; main: string | null; inset: string | null}[] = [];
    /** Records what the hooks return. */
    function Probe() {
      const deck = useDeck();
      const main = useViewport();
      const inset = useViewport('inset');
      seen.push({
        deck,
        main: main && `${main.id}:${main.longitude}`,
        inset: inset && `${inset.id}:${inset.longitude}`
      });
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
    expect(seen.at(-1)).toEqual({deck: overlay, main: 'main:1', inset: 'inset:2'});

    // A render with the same viewports doesn't re-render React
    const renders = seen.length;
    overlay.draw(overlay.viewports);
    expect(seen.length, 'same viewports').toBe(renders);

    overlay.draw([viewport('main', 3), overlay.viewports[1]]);
    expect(seen.at(-1)).toEqual({deck: overlay, main: 'main:3', inset: 'inset:2'});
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

  it('useViewportListener gets changed viewports, and runs the app onAfterRender too', async () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The app's own callback. */
    const onAfterRender = vi.fn();
    /** Each listener call, as `tag:longitude`. */
    const calls: string[] = [];
    /** Follows the main view, tagging each call. */
    function Follower({tag}: {tag: string}) {
      useViewportListener(vp => calls.push(`${tag}:${vp.longitude}`), 'main');
      return null;
    }

    const app = render(
      <MapDeckGL onAfterRender={onAfterRender}>
        <Follower tag="a" />
      </MapDeckGL>
    );
    const overlay = overlays[0];
    const main = viewport('main', 1);
    overlay.draw([main]);
    overlay.draw([main]);
    expect(calls, 'once per changed viewport').toEqual(['a:1']);
    expect(onAfterRender).toHaveBeenCalledTimes(2);

    // A later render, such as when a map loads, calls the new listener with the current viewport
    await new Promise(resolve => setTimeout(resolve, 0));
    app.rerender(
      <MapDeckGL onAfterRender={onAfterRender}>
        <Follower tag="b" />
      </MapDeckGL>
    );
    expect(calls.at(-1), 'called after the component renders').toBe('b:1');
    overlay.draw([viewport('main', 2)]);
    expect(calls.at(-1)).toBe('b:2');

    app.unmount();
    const count = calls.length;
    overlay.draw([viewport('main', 3)]);
    expect(calls.length, 'not after unmount').toBe(count);
  });

  it('useViewportListener mounted after a frame is not called twice for one viewport', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    const calls: string[] = [];
    /** Follows the main view. */
    function Follower() {
      useViewportListener(vp => calls.push(`${vp.longitude}`), 'main');
      return null;
    }

    const app = render(<MapDeckGL>{null}</MapDeckGL>);
    const overlay = overlays[0];
    overlay.draw([viewport('main', 1)]);
    // Mounts with a viewport already there, so it gets it on render
    app.rerender(
      <MapDeckGL>
        <Follower />
      </MapDeckGL>
    );
    expect(calls).toEqual(['1']);
    overlay.draw(overlay.viewports);
    expect(calls, 'not again on the next frame').toEqual(['1']);
    app.unmount();
  });

  it('useViewportListener runs with values computed from the new viewport', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The camera moves the follower applied. */
    const moved: number[] = [];
    /** Follows the camera only when zoomed in past 10. */
    function Follower() {
      const zoom = useViewport('main')?.zoom ?? 0;
      const follow = zoom > 10;
      useViewportListener(vp => {
        if (follow) moved.push(vp.zoom);
      }, 'main');
      return null;
    }
    const app = render(
      <MapDeckGL>
        <Follower />
      </MapDeckGL>
    );
    const overlay = overlays[0];
    overlay.draw([zoomed('main', 9)]);
    // One move from 9 to 11: the frame's call still has `follow` from zoom 9, the call after the
    // re-render has it from zoom 11
    overlay.draw([zoomed('main', 11)]);
    expect(moved).toEqual([11]);
    app.unmount();
  });

  it('works in StrictMode', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    const decks: unknown[] = [];
    const calls: number[] = [];
    /** Reads the instance and follows the main view. */
    function Probe() {
      decks.push(useDeck());
      useViewportListener(vp => calls.push(vp.longitude), 'main');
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
    expect(calls, 'once per frame, so no subscription was left behind').toEqual([1, 2]);
    // The overlay the replay replaced no longer reaches the hooks
    overlays[0].draw([viewport('main', 3)]);
    expect(calls).toEqual([1, 2]);
    app.unmount();
  });

  it('throw outside DeckGL', () => {
    /** Calls a hook outside `DeckGL`. */
    function Outside() {
      useViewport();
      return null;
    }
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = render(
      <Boundary>
        <Outside />
      </Boundary>
    );
    expect(app.container.textContent).toBe('useViewport must be used inside DeckGL');
    vi.restoreAllMocks();
    app.unmount();
  });
});
