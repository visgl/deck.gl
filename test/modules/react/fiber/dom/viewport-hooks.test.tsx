// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The view hooks on a map root, with an overlay that forwards viewports and keeps its `Deck` in
// `_deck` like MapboxOverlay, MapLibreOverlay and GoogleMapsOverlay do. `viewport-hooks.spec.tsx` covers the standalone root.
import {act, render} from '@testing-library/react';
import {
  Activity,
  Component,
  createContext,
  StrictMode,
  useContext,
  useEffect,
  type ReactNode
} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {MapView as DeckMapView, WebMercatorViewport, type Viewport} from '@deck.gl/core';
import {Dom} from '@vis.gl/react-fiber';
import {useMapView, useMapViewState} from '@vis.gl/react-fiber/context';
import {MapView} from '@deck.gl/react/wrappers/core';
import {createDeckGL} from '@deck.gl/react/dom/components';
import {Html} from '@deck.gl/react/dom/html';
import {
  useDeck,
  useAfterRender,
  useProjection,
  useViewState,
  type Frame,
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
  it.each([
    {id: 'inset', viewportId: 'inset'},
    {id: undefined, viewportId: 'MapView/inset'}
  ])(
    'shares the underlying Deck and the camera of MapView $viewportId with nested DOM content',
    async ({id, viewportId}) => {
      const {MapDeckGL, overlays} = createFakeMapRoot();
      const parent = document.createElement('div');
      const canvas = document.createElement('canvas');
      parent.append(canvas);
      document.body.append(parent);
      const hosts = new Set<unknown>();
      let stillRenders = 0;
      function Camera() {
        const view = useMapView();
        const viewState = useMapViewState();
        if (!view || !viewState) return null;
        hosts.add(view.host);
        return (
          <output>
            {view.hostType}/{viewState.longitude}
          </output>
        );
      }
      // Reads the view but not its camera, so a camera move must not render it. Before the
      // view became a store, every reader rendered on every frame.
      function Still() {
        useMapView();
        stillRenders++;
        return null;
      }
      const app = render(
        <MapDeckGL>
          <MapView id="main">
            <Dom behind>
              <div className="main" style={{padding: 12, opacity: 0.5}}>
                <Camera />
                <Still />
              </div>
            </Dom>
          </MapView>
          <MapView key="inset" id={id}>
            <Dom>
              <Dom>
                <div className="inset">
                  <Camera />
                </div>
              </Dom>
            </Dom>
          </MapView>
        </MapDeckGL>
      );
      const overlay = overlays[0];
      Object.assign(overlay, {getCanvas: () => canvas});
      try {
        const inset = viewport(viewportId, 2);
        await act(async () => overlay.draw([viewport('main', 1), inset]));
        const main = parent.querySelector<HTMLElement>('.main');
        expect(main?.textContent).toBe('deck/1');
        expect(main?.style.padding).toBe('12px');
        expect(main?.style.opacity).toBe('0.5');
        expect(parent.querySelector('.inset')?.textContent).toBe('deck/2');
        expect(parent.querySelectorAll('[data-deck-html]')).toHaveLength(2);
        expect(canvas.previousElementSibling?.querySelector('.main')).toBeTruthy();
        expect(hosts.size).toBe(1);
        expect(hosts.has(overlay._deck)).toBe(true);

        const rendersBeforeMove = stillRenders;
        await act(async () => overlay.draw([viewport('main', 3), inset]));
        expect(parent.querySelector('.main')?.textContent).toBe('deck/3');
        expect(parent.querySelector('.inset')?.textContent).toBe('deck/2');
        expect(stillRenders, 'a view reader that reads no camera').toBe(rendersBeforeMove);
      } finally {
        await act(async () => app.unmount());
        parent.remove();
      }
    }
  );

  it.each([false, true])(
    'places a child renderer behind its MapView with one host (explicit Html: %s)',
    async explicit => {
      const {MapDeckGL, overlays} = createFakeMapRoot();
      const parent = document.body.appendChild(document.createElement('div'));
      const canvas = parent.appendChild(document.createElement('canvas'));

      // A child renderer owns its container and reads the camera inside the DOM boundary.
      function MapImpl() {
        return <div className="map">{useMapViewState()?.longitude}</div>;
      }
      function Map() {
        return (
          <Dom behind>
            <MapImpl />
          </Dom>
        );
      }
      const app = render(
        <MapDeckGL>
          <MapView id="inset">
            {explicit ? (
              <Html behind>
                <Map />
              </Html>
            ) : (
              <Map />
            )}
          </MapView>
        </MapDeckGL>
      );
      const overlay = overlays[0];
      Object.assign(overlay, {getCanvas: () => canvas});
      try {
        await act(async () => overlay.draw([viewport('main', 1), viewport('inset', 2)]));
        expect(parent.querySelectorAll('[data-deck-html]')).toHaveLength(1);
        const host = canvas.previousElementSibling;
        // Html owns one display:contents element. Dom must add no intermediate box.
        const map = host?.querySelector(':scope > div > .map');
        expect(map?.textContent).toBe('2');
        await act(async () => overlay.draw([viewport('main', 1), viewport('inset', 3)]));
        expect(parent.querySelector('.map')).toBe(map);
        expect(map?.textContent).toBe('3');
      } finally {
        await act(async () => app.unmount());
        parent.remove();
      }
      expect(parent.querySelector('[data-deck-html]')).toBeNull();
    }
  );

  it('waits for the generated view, follows a replacement and preserves a hidden child', async () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    const parent = document.body.appendChild(document.createElement('div'));
    const canvas = parent.appendChild(document.createElement('canvas'));
    const renderChild = vi.fn();
    function Child() {
      const longitude = useMapViewState()?.longitude;
      renderChild(longitude);
      return <output>{longitude}</output>;
    }
    // Keep this element identical so only the new descriptor can trigger placement.
    const content = (
      <Html>
        <Child />
      </Html>
    );
    const tree = (id?: string) => (
      <MapDeckGL>
        <MapView key="inset" id={id}>
          {content}
        </MapView>
      </MapDeckGL>
    );
    const app = render(tree());
    const overlay = overlays[0];
    Object.assign(overlay, {getCanvas: () => canvas});
    try {
      const main = viewport('main', 1);
      const inset = viewport('MapView/inset', 2);
      await act(async () => overlay.draw([main]));
      expect(renderChild).not.toHaveBeenCalled();
      await act(async () => overlay.draw([main, inset]));
      const output = parent.querySelector('output');
      expect(output?.textContent).toBe('2');
      expect(renderChild.mock.calls[0]).toEqual([2]);

      // The replacement view already has a viewport. No subsequent draw is needed.
      await act(async () => app.rerender(tree('main')));
      expect(output?.textContent).toBe('1');
      await act(async () => overlay.draw([inset]));
      expect(output?.closest('[data-deck-html]')?.hasAttribute('hidden')).toBe(true);
      await act(async () => overlay.draw([viewport('main', 3), inset]));
      expect(parent.querySelector('output')).toBe(output);
      expect(output?.textContent).toBe('3');
    } finally {
      await act(async () => app.unmount());
      parent.remove();
    }
  });

  it('resolves the nearest native view before the first mount without affecting siblings', async () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    const parent = document.body.appendChild(document.createElement('div'));
    const canvas = parent.appendChild(document.createElement('canvas'));
    const content = <Html className="inner">{state => state.longitude}</Html>;
    const tree = (id: string) => (
      <MapDeckGL>
        <MapView id="outer">
          <deckView view={new DeckMapView({id})}>{content}</deckView>
          <Html className="outer">{state => state.longitude}</Html>
        </MapView>
      </MapDeckGL>
    );
    const app = render(tree('missing'));
    const overlay = overlays[0];
    Object.assign(overlay, {getCanvas: () => canvas});
    try {
      await act(async () => overlay.draw([viewport('outer', 1), viewport('inner', 2)]));
      expect(parent.querySelector('.inner')?.textContent).toBeFalsy();
      expect(parent.querySelector('.outer')?.textContent).toBe('1');
      await act(async () => app.rerender(tree('inner')));
      expect(parent.querySelector('.inner')?.textContent).toBe('2');
      expect(parent.querySelector('.outer')?.textContent).toBe('1');
    } finally {
      await act(async () => app.unmount());
      parent.remove();
    }
  });

  it('updates bridged context in mounted HTML without a new frame or child element', async () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    const parent = document.body.appendChild(document.createElement('div'));
    const canvas = parent.appendChild(document.createElement('canvas'));
    const Label = createContext('default');
    function Child() {
      return <output>{useContext(Label)}</output>;
    }
    const child = (
      <Html>
        <Child />
      </Html>
    );
    const tree = (value: string) => (
      <Label.Provider value={value}>
        <MapDeckGL>{child}</MapDeckGL>
      </Label.Provider>
    );
    const app = render(tree('first'));
    const overlay = overlays[0];
    Object.assign(overlay, {getCanvas: () => canvas});
    try {
      await act(async () => overlay.draw([viewport('main', 1)]));
      const output = parent.querySelector('output');
      expect(output?.textContent).toBe('first');
      await act(async () => app.rerender(tree('second')));
      expect(parent.querySelector('output')).toBe(output);
      expect(output?.textContent).toBe('second');
    } finally {
      await act(async () => app.unmount());
      parent.remove();
    }
  });

  // `Activity` arrived in React 19.2; CI's React 19.0 job skips this test.
  it.skipIf(!Activity)(
    'retains HTML roots while the enclosing view is hidden and releases removed keys',
    async () => {
      const {MapDeckGL, overlays} = createFakeMapRoot();
      const parent = document.body.appendChild(document.createElement('div'));
      const canvas = parent.appendChild(document.createElement('canvas'));
      const tree = (mode: 'visible' | 'hidden', keys: string[]) => (
        <MapDeckGL>
          <Activity mode={mode}>
            <MapView id="main">
              {keys.map(key => (
                <Html key={key}>
                  <input name={key} defaultValue={key} />
                </Html>
              ))}
            </MapView>
          </Activity>
        </MapDeckGL>
      );
      const app = render(tree('visible', ['a', 'b']));
      const overlay = overlays[0];
      Object.assign(overlay, {getCanvas: () => canvas});
      const input = (name: string) =>
        parent.querySelector<HTMLInputElement>(`input[name="${name}"]`);
      try {
        await act(async () => overlay.draw([viewport('main', 1)]));
        const a = input('a')!;
        const b = input('b')!;
        b.value = 'edited';
        await act(async () => app.rerender(tree('hidden', ['a', 'b'])));
        await act(async () => overlay.draw([viewport('main', 2)]));
        expect(b.closest('[data-deck-html]')?.hasAttribute('hidden')).toBe(true);

        await act(async () => app.rerender(tree('visible', ['b', 'a'])));
        expect(input('a')).toBe(a);
        expect(input('b')).toBe(b);
        expect(b.value).toBe('edited');
        expect(b.closest('[data-deck-html]')?.hasAttribute('hidden')).toBe(false);

        await act(async () => app.rerender(tree('visible', ['b'])));
        await act(async () => overlay.draw([viewport('main', 3)]));
        expect(a.isConnected).toBe(false);
        expect(input('b')).toBe(b);
        expect(parent.querySelectorAll('[data-deck-html]')).toHaveLength(1);
        await act(async () => app.rerender(tree('visible', ['b', 'a'])));
        expect(input('a')).not.toBe(a);
        expect(input('a')?.value).toBe('a');
      } finally {
        await act(async () => app.unmount());
        parent.remove();
      }
      expect(parent.querySelector('[data-deck-html]')).toBeNull();
    }
  );

  it('places Html and Dom in the enclosing MapView and honors an explicit Html viewId', async () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    const parent = document.body.appendChild(document.createElement('div'));
    const canvas = parent.appendChild(document.createElement('canvas'));
    const app = render(
      <MapDeckGL>
        <MapView id="inset">
          <Html className="local">
            {state => (
              <Dom>
                <span className="label">{state.longitude}</span>
              </Dom>
            )}
          </Html>
          <Html viewId="main" className="other" behind>
            {state => state.longitude}
          </Html>
          <Dom>
            <span className="shared">Shared</span>
          </Dom>
        </MapView>
      </MapDeckGL>
    );
    const overlay = overlays[0];
    Object.assign(overlay, {getCanvas: () => canvas});
    try {
      const inset = new WebMercatorViewport({
        id: 'inset',
        x: 42,
        width: 60,
        height: 60,
        longitude: 2,
        latitude: 0,
        zoom: 1
      });
      await act(async () => overlay.draw([viewport('main', 1), inset]));
      const local = parent.querySelector<HTMLElement>('.local');
      const shared = parent.querySelector('.shared')?.closest<HTMLElement>('[data-deck-html]');
      expect(local?.style.left).toBe('42px');
      expect(shared?.style.left).toBe('42px');
      expect(local?.querySelector('.label')?.textContent).toBe('2');
      expect(canvas.previousElementSibling?.className).toBe('other');
      expect(canvas.previousElementSibling?.textContent).toBe('1');
      expect(parent.querySelectorAll('[data-deck-html]')).toHaveLength(3);
    } finally {
      await act(async () => app.unmount());
      parent.remove();
    }
    expect(parent.querySelectorAll('[data-deck-html]')).toHaveLength(0);
  });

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

  it('useViewState with a selector re-renders only when the selected value changes', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The selected value on each render. */
    const seen: (number | null)[] = [];
    /** How many times the selector ran. */
    let selected = 0;
    /** Reads the whole degree of longitude of the inset view. */
    function Probe() {
      seen.push(
        useViewState(viewState => {
          selected++;
          return Math.floor(viewState.longitude);
        }, 'inset')
      );
      return null;
    }

    const app = render(
      <MapDeckGL>
        <Probe />
      </MapDeckGL>
    );
    const overlay = overlays[0];
    expect(seen, 'null before the first frame').toEqual([null]);

    overlay.draw([viewport('main', 0), viewport('inset', 2.1)]);
    overlay.draw([viewport('main', 5), viewport('inset', 2.4)]);
    overlay.draw([viewport('main', 9), viewport('inset', 2.9)]);
    expect(seen, 'the camera moved inside one degree').toEqual([null, 2]);

    overlay.draw([viewport('main', 9), viewport('inset', 3.2)]);
    expect(seen).toEqual([null, 2, 3]);

    // A frame with the same viewports does not run the selector again
    const runs = selected;
    overlay.draw(overlay.viewports);
    expect(selected, 'once per camera change').toBe(runs);
    app.unmount();
  });

  it('useViewState with a selector reads again when the selector changes', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** Whether the camera was past the threshold on each render. */
    const seen: (boolean | null)[] = [];
    /** Compares the longitude with a threshold from props. */
    function Probe({threshold}: {threshold: number}) {
      seen.push(useViewState(viewState => viewState.longitude > threshold));
      return null;
    }

    const app = render(
      <MapDeckGL>
        <Probe threshold={1} />
      </MapDeckGL>
    );
    overlays[0].draw([viewport('main', 5)]);
    expect(seen.at(-1)).toBe(true);
    // The camera stays where it is, and the selector now closes over a new threshold
    app.rerender(
      <MapDeckGL>
        <Probe threshold={10} />
      </MapDeckGL>
    );
    expect(seen.at(-1), 'the new selector, without a camera change').toBe(false);
    app.unmount();
  });

  it('useAfterRender calls back after each frame without rendering the component', () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The longitude each callback received. */
    const frames: number[] = [];
    /** How many times the component rendered. */
    let renders = 0;
    /** Records the frames of the main view, and of another view once `viewId` is set. */
    function Probe({viewId, scale}: {viewId?: string; scale: number}) {
      renders++;
      useAfterRender(({viewport: drawn, viewState}: Frame) => {
        expect(drawn.id, 'the viewport of the same view').toBe(viewId ?? 'main');
        frames.push(viewState.longitude * scale);
      }, viewId);
      return null;
    }

    const app = render(
      <MapDeckGL>
        <Probe scale={1} />
      </MapDeckGL>
    );
    const overlay = overlays[0];
    expect(frames, 'not called before the first frame').toEqual([]);

    overlay.draw([viewport('main', 1), viewport('inset', 2)]);
    overlay.draw([viewport('main', 3), viewport('inset', 2)]);
    // deck.gl drew again with the same camera, such as for a layer animation
    overlay.draw(overlay.viewports);
    expect(frames, 'once per frame').toEqual([1, 3, 3]);
    expect(renders, 'no render for a frame').toBe(1);

    // A changed root prop configures the overlay again, which is not a frame
    app.rerender(
      <MapDeckGL pickingRadius={5}>
        <Probe scale={1} />
      </MapDeckGL>
    );
    expect(frames, 'not called without a frame').toEqual([1, 3, 3]);

    // A new callback is used without a frame in between, and a new view is read at once
    app.rerender(
      <MapDeckGL>
        <Probe scale={10} viewId="inset" />
      </MapDeckGL>
    );
    expect(frames.at(-1), 'called for the new view when it changes').toBe(20);
    overlay.draw([viewport('main', 4), viewport('inset', 5)]);
    expect(frames.at(-1), 'the latest callback').toBe(50);

    const count = frames.length;
    app.unmount();
    overlay.draw([viewport('main', 6), viewport('inset', 7)]);
    expect(frames.length, 'not called after unmount').toBe(count);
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

  it("useViewState includes the viewport's padding, as a base map needs", () => {
    const {MapDeckGL, overlays} = createFakeMapRoot();
    /** The padding on each render. */
    const paddings: unknown[] = [];
    /** Reads the main view's padding. */
    function Probe() {
      paddings.push(useViewState('main')?.padding);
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
        width: 100,
        height: 100,
        padding
      })
    ]);
    expect(paddings.at(-1)).toEqual(padding);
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
