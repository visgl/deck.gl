// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// `<Html>` in the standalone `DeckGL` root.
import {test, expect, onTestFinished, vi} from 'vitest';
import React, {
  Component,
  Suspense,
  act,
  createContext,
  useContext,
  useState,
  useLayoutEffect,
  useRef,
  type ReactNode
} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {
  MapView,
  OrthographicView,
  type MapViewState,
  type OrthographicViewState
} from '@deck.gl/core';
import {DeckGL, Html, useViewState} from '@deck.gl/react';
import {createPlaced, placeElement} from '../../../modules/react/src/dom/html';
import {createDeckConnection, readCanvasBox} from '../../../modules/react/src/dom/deck-connection';

/** Whether React has `Activity` (19.2 and later), which hides `<Html>` content's effects. */
const HAS_ACTIVITY = 'Activity' in React;

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

/** The camera the tests start from. */
const VIEW_STATE = {longitude: -122.45, latitude: 37.78, zoom: 12};
/** A context from above `DeckGL`, to check that it reaches the content. */
const AppContext = createContext('none');

/** A counter whose state shows whether its root was remounted. */
function Counter({label}: {label: string}) {
  const [count, setCount] = useState(0);
  const app = useContext(AppContext);
  return (
    <button id={`counter-${label}`} onClick={() => setCount(c => c + 1)}>
      {label}:{app}:{count}
    </button>
  );
}

/** An app rendered by `renderInto`. */
type App = {container: HTMLDivElement; root: Root};

/** The apps not cleaned up yet. */
const liveApps = new Set<App>();

/**
 * Renders into a new container and returns it with its root. The app is cleaned up when the test
 * ends, even if it fails, so no `DeckGL` or `<Html>` element is left in the page that later test
 * files share.
 */
function renderInto(element: ReactNode, size = 200): App {
  const container = document.createElement('div');
  Object.assign(container.style, {position: 'relative', width: `${size}px`, height: `${size}px`});
  document.body.append(container);
  const root = createRoot(container);
  const app = {container, root};
  liveApps.add(app);
  onTestFinished(() => cleanup(app));
  act(() => root.render(element));
  return app;
}

/** Unmounts the app, waits for deferred unmounts, and removes its container. Runs once per app. */
async function cleanup(app: App) {
  if (!liveApps.delete(app)) {
    return;
  }
  act(() => app.root.unmount());
  await new Promise(resolve => setTimeout(resolve, 0));
  app.container.remove();
}

test('Html#renders beside the canvas with context from above DeckGL', async () => {
  function App({label}: {label: string}) {
    return (
      <AppContext.Provider value="app">
        <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
          <Html>
            <Counter label={label} />
          </Html>
        </DeckGL>
      </AppContext.Provider>
    );
  }
  const app = renderInto(<App label="x" />);
  const button = () => document.querySelector<HTMLButtonElement>('#counter-x');
  await vi.waitUntil(() => button()?.textContent === 'x:app:0', {timeout: 5000});

  const element = button()!.closest<HTMLElement>('[data-deck-html]')!;
  const canvas = app.container.querySelector('canvas')!;
  expect(element.previousElementSibling, 'after the canvas').toBe(canvas);
  expect(element.style.pointerEvents, 'the element lets input through').toBe('none');
  expect(getComputedStyle(button()!).pointerEvents, 'the content takes input').toBe('auto');
  // The element covers the canvas, but only the content is hit.
  // The content is hidden until deck.gl has drawn the view
  await vi.waitUntil(() => button()!.offsetWidth > 0, {timeout: 5000});
  const box = button()!.getBoundingClientRect();
  const canvasBox = canvas.getBoundingClientRect();
  expect(
    document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
    'a click on the content reaches it'
  ).toBe(button());
  expect(
    document.elementFromPoint(canvasBox.right - 5, canvasBox.bottom - 5),
    'a click beside the content reaches the canvas'
  ).toBe(canvas);
  expect(element.style.width, "the canvas's width").toBe(`${canvas.offsetWidth}px`);

  act(() => button()!.click());
  await vi.waitUntil(() => button()?.textContent === 'x:app:1');
  act(() => app.root.render(<App label="x" />));
  await vi.waitUntil(() => button()?.textContent === 'x:app:1');

  await cleanup(app);
  await vi.waitUntil(() => !document.querySelector('#counter-x'));
});

test('Html#pointerEvents="none" lets input on the content through to the canvas', async () => {
  function App({pointerEvents}: {pointerEvents?: 'none'}) {
    return (
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        <Html pointerEvents={pointerEvents}>
          <div id="overlay" style={{width: '100%', height: '100%'}} />
        </Html>
      </DeckGL>
    );
  }
  const app = renderInto(<App />);
  const overlay = () => document.querySelector<HTMLElement>('#overlay');
  // The content is hidden until deck.gl has drawn the view
  await vi.waitUntil(() => overlay() && overlay()!.offsetWidth > 0, {timeout: 5000});
  const canvas = app.container.querySelector('canvas')!;
  const box = canvas.getBoundingClientRect();
  /** The element a click at the canvas's center reaches. */
  const hit = () => document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  expect(hit(), 'content that fills the view takes the input by default').toBe(overlay());

  act(() => app.root.render(<App pointerEvents="none" />));
  expect(getComputedStyle(overlay()!).pointerEvents, 'the content follows the prop').toBe('none');
  expect(hit(), 'the canvas gets the input').toBe(canvas);

  act(() => app.root.render(<App />));
  expect(hit(), 'and the content takes it again without the prop').toBe(overlay());
  await cleanup(app);
});

test('Html#places by viewId, position and behind', async () => {
  const views = [
    new MapView({id: 'main'}),
    new MapView({id: 'mini', x: 100, y: 20, width: 80, height: 60})
  ];
  let seen: MapViewState | null = null;
  function Probe() {
    seen = useViewState();
    return null;
  }
  const app = renderInto(
    <DeckGL
      views={views}
      initialViewState={{main: VIEW_STATE, mini: {...VIEW_STATE, zoom: 8}}}
      width={200}
      height={200}
    >
      <Html viewId="mini">
        <div id="in-mini" />
        <Probe />
      </Html>
      <Html position={[VIEW_STATE.longitude, VIEW_STATE.latitude]} center>
        <div id="pinned" />
      </Html>
      <Html behind viewId="main">
        <div id="behind" />
      </Html>
    </DeckGL>
  );
  // A failure must not leave this DeckGL in the page that later test files share
  try {
    await vi.waitUntil(() => document.querySelector('#in-mini') && seen, {timeout: 5000});
    const canvas = app.container.querySelector('canvas')!;

    const mini = document.querySelector('#in-mini')!.closest<HTMLElement>('[data-deck-html]')!;
    expect([mini.style.left, mini.style.top, mini.style.width, mini.style.height]).toEqual([
      '100px',
      '20px',
      '80px',
      '60px'
    ]);
    expect(seen!.zoom, 'useViewState inside Html reads its view').toBe(8);

    // The view's center projects to the middle of the 200 x 200 main view. A first frame can
    // still be at the canvas's default size, and placement follows on the next render.
    const pinned = document.querySelector('#pinned')!.closest<HTMLElement>('[data-deck-html]')!;
    await vi.waitUntil(
      () => pinned.style.transform === 'translate3d(100px, 100px, 0px) translate(-50%, -50%)',
      {timeout: 5000}
    );

    const behind = document.querySelector('#behind')!.closest<HTMLElement>('[data-deck-html]')!;
    expect(behind.nextElementSibling, 'before the canvas').toBe(canvas);
    expect(behind.style.zIndex, 'no stacking context, so map controls can rise above').toBe('');
  } finally {
    await cleanup(app);
  }
});

test('Html#fills its view from the first frame, also when DeckGL mounts again', async () => {
  // A map mounted inside takes its size from the element, and may not follow a later change
  /** The size the element has when its content mounts, once per mount. */
  const mountSizes: string[] = [];
  function Content() {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
      const {width, height} = ref.current!.closest<HTMLElement>('[data-deck-html]')!.style;
      mountSizes.push(`${width} ${height}`);
    }, []);
    return <div ref={ref} />;
  }
  function App({show}: {show: boolean}) {
    return show ? (
      <DeckGL views={new MapView({id: 'main'})} initialViewState={VIEW_STATE}>
        <Html behind viewId="main">
          <Content />
        </Html>
      </DeckGL>
    ) : null;
  }
  const app = renderInto(<App show />, 400);
  await vi.waitUntil(() => mountSizes.length === 1, {timeout: 5000});
  await act(async () => app.root.render(<App show={false} />));
  await act(async () => app.root.render(<App show />));
  await vi.waitUntil(() => mountSizes.length === 2, {timeout: 5000});

  expect(mountSizes).toEqual(['400px 400px', '400px 400px']);
  await cleanup(app);
});

test('Html#moves one mounted host across the canvas when behind toggles', async () => {
  function App({behind}: {behind: boolean}) {
    return (
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        <Html>
          <div id="first" />
        </Html>
        <Html behind={behind}>
          <Counter label="toggle" />
        </Html>
      </DeckGL>
    );
  }
  const app = renderInto(<App behind={false} />);
  const button = () => document.querySelector<HTMLButtonElement>('#counter-toggle');
  await vi.waitUntil(() => button() && document.querySelector('#first'), {timeout: 5000});
  const canvas = app.container.querySelector('canvas')!;
  const container = canvas.parentElement!;
  const host = button()!.closest<HTMLElement>('[data-deck-html]')!;
  const first = document.querySelector('#first')!.closest<HTMLElement>('[data-deck-html]')!;
  const order = () =>
    [...container.children].indexOf(host) - [...container.children].indexOf(canvas);

  act(() => button()!.click());
  await vi.waitUntil(() => button()?.textContent === 'toggle:none:1');
  expect(order(), 'foreground: after the canvas').toBeGreaterThan(0);

  act(() => app.root.render(<App behind />));
  await vi.waitUntil(() => order() < 0, {timeout: 5000});
  expect(host.nextElementSibling, 'behind: right before the canvas').toBe(canvas);

  act(() => app.root.render(<App behind={false} />));
  await vi.waitUntil(() => order() > 0, {timeout: 5000});
  expect(button()!.closest('[data-deck-html]'), 'the same host').toBe(host);
  expect(button()!.textContent, 'its state survives').toBe('toggle:none:1');

  // Later frames leave hosts that are already after the canvas in place
  const settled = [...container.children];
  await new Promise(resolve => setTimeout(resolve, 100));
  expect([...container.children], 'no reordering on later frames').toEqual(settled);
  expect(settled.indexOf(first), 'the other host stays after the canvas').toBeGreaterThan(
    settled.indexOf(canvas)
  );

  await cleanup(app);
});

test('Html#leaves placed behind elements in place across frames, keeping focus', async () => {
  /** The `Deck` the root created. */
  let deck: {redraw: (reason: string) => void} | null = null;
  /** How many frames deck.gl has drawn. */
  let frames = 0;
  const app = renderInto(
    <DeckGL
      initialViewState={VIEW_STATE}
      width={200}
      height={200}
      onDeckChange={instance => {
        deck = instance;
      }}
      onAfterRender={() => frames++}
    >
      <Html behind pointerEvents="auto">
        <input id="behind-a" />
      </Html>
      <Html behind>
        <i id="behind-b" />
      </Html>
    </DeckGL>
  );
  try {
    await vi.waitUntil(
      () =>
        document.querySelector('#behind-a') && document.querySelector('#behind-b') && frames > 0,
      {timeout: 5000}
    );
    const canvas = app.container.querySelector('canvas')!;
    const a = document.querySelector('#behind-a')!.closest<HTMLElement>('[data-deck-html]')!;
    const b = document.querySelector('#behind-b')!.closest<HTMLElement>('[data-deck-html]')!;
    expect(a.nextElementSibling, 'tree order').toBe(b);
    expect(b.nextElementSibling, 'both before the canvas').toBe(canvas);

    const input = document.querySelector<HTMLInputElement>('#behind-a')!;
    input.focus();
    const records: MutationRecord[] = [];
    const observer = new MutationObserver(list => records.push(...list));
    observer.observe(canvas.parentElement!, {childList: true});
    for (let i = 0; i < 3; i++) {
      const drawn = frames;
      deck!.redraw('test');
      await vi.waitUntil(() => frames > drawn, {timeout: 3000});
    }
    await Promise.resolve();
    observer.disconnect();
    expect(records, 'no element moved').toHaveLength(0);
    expect(document.activeElement, 'the input keeps focus').toBe(input);
  } finally {
    await cleanup(app);
  }
});

test('Html#keeps tree order for elements mounted in one commit, and clears removed styles', async () => {
  function App({background}: {background?: string}) {
    return (
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        <Html style={background ? {background} : {}}>
          <i id="order-a" />
        </Html>
        <Html>
          <i id="order-b" />
        </Html>
      </DeckGL>
    );
  }
  const app = renderInto(<App background="red" />);
  try {
    await vi.waitUntil(
      () => document.querySelector('#order-a') && document.querySelector('#order-b'),
      {
        timeout: 5000
      }
    );
    const canvas = app.container.querySelector('canvas')!;
    const a = document.querySelector('#order-a')!.closest<HTMLElement>('[data-deck-html]')!;
    const b = document.querySelector('#order-b')!.closest<HTMLElement>('[data-deck-html]')!;
    expect(canvas.nextElementSibling, 'first element right after the canvas').toBe(a);
    expect(a.nextElementSibling, 'then the second').toBe(b);
    expect(a.style.background).toBe('red');

    act(() => app.root.render(<App />));
    await vi.waitUntil(() => a.style.background === '', {timeout: 3000});
  } finally {
    await cleanup(app);
  }
});

test('Html#hands an error in its content to the error boundaries around DeckGL', async () => {
  class Boundary extends Component<{children?: ReactNode}, {error: unknown}> {
    state = {error: null as unknown};
    static getDerivedStateFromError(error: unknown) {
      return {error};
    }
    render() {
      return this.state.error ? (
        <p id="fallback">{String((this.state.error as Error).message)}</p>
      ) : (
        this.props.children
      );
    }
  }
  function Broken(): ReactNode {
    throw new Error('broken html content');
  }
  // React logs caught errors; keep the test output readable
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = renderInto(
    <Boundary>
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        <Html>
          <Broken />
        </Html>
      </DeckGL>
    </Boundary>
  );
  try {
    await vi.waitUntil(() => document.querySelector('#fallback'), {timeout: 5000});
    expect(document.querySelector('#fallback')!.textContent).toBe('broken html content');
  } finally {
    consoleError.mockRestore();
    await cleanup(app);
  }
});

test('Html#hides its element while a Suspense boundary shows its fallback', async () => {
  let resume = () => {};
  const pending = new Promise<void>(resolve => {
    resume = resolve;
  });
  /** Whether `Pending` suspends. */
  let suspended = false;
  /** Suspends on `pending` while `suspended` is set. */
  function Pending(): null {
    if (suspended) {
      throw pending;
    }
    return null;
  }
  /** What the layout effect of a child of `<Html>` saw, in order. */
  const layout: string[] = [];
  /** Measures its box in a layout effect, as content that sizes itself would. */
  function Measure() {
    const ref = useRef<HTMLElement>(null);
    useLayoutEffect(() => {
      layout.push(`mount ${ref.current!.getBoundingClientRect().width > 0}`);
      return () => void layout.push('cleanup');
    }, []);
    return <i ref={ref} style={{display: 'block', width: 10, height: 10}} />;
  }
  /** Renders the app, inside `act`. */
  const render = () =>
    act(() =>
      app.root.render(
        <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
          <Suspense fallback={null}>
            <Html>
              <Counter label="suspended" />
              <Measure />
            </Html>
            <Pending />
          </Suspense>
        </DeckGL>
      )
    );
  const app = renderInto(null);
  try {
    render();
    const button = () => document.querySelector<HTMLButtonElement>('#counter-suspended');
    await vi.waitUntil(() => button(), {timeout: 5000});
    const host = button()!.closest<HTMLElement>('[data-deck-html]')!;
    await vi.waitUntil(() => !host.hidden, {timeout: 5000});
    act(() => button()!.click());
    await vi.waitUntil(() => button()?.textContent === 'suspended:none:1');

    suspended = true;
    render();
    await vi.waitUntil(() => host.hidden, {timeout: 3000});
    if (HAS_ACTIVITY) {
      await vi.waitUntil(() => layout.at(-1) === 'cleanup', {timeout: 3000});
    }

    suspended = false;
    await act(async () => {
      resume();
      await pending;
    });
    await vi.waitUntil(() => !host.hidden, {timeout: 3000});
    expect(button()!.closest('[data-deck-html]'), 'the same element').toBe(host);
    expect(button()!.textContent, 'its state survives').toBe('suspended:none:1');
    if (HAS_ACTIVITY) {
      await vi.waitUntil(() => layout.length === 3, {timeout: 3000});
      expect(layout, "the content's effects run again on reveal, with a laid-out box").toEqual([
        'mount true',
        'cleanup',
        'mount true'
      ]);
    }
  } finally {
    await cleanup(app);
  }
});

test('Html#calls a render function with the camera of its view', async () => {
  const views = [
    new MapView({id: 'main'}),
    new MapView({
      id: 'mini',
      x: 100,
      y: 20,
      width: 80,
      height: 60,
      viewState: {id: 'main', zoom: 8, pitch: 0, bearing: 0}
    })
  ];
  function App({zoom}: {zoom: number}) {
    return (
      <DeckGL views={views} viewState={{...VIEW_STATE, zoom, pitch: 30}} width={200} height={200}>
        <Html behind>
          {viewState => (
            <i id="main-camera">
              {viewState.longitude},{viewState.latitude},{viewState.zoom},{viewState.pitch}
            </i>
          )}
        </Html>
        <Html viewId="mini">{viewState => <i id="mini-camera">{viewState.zoom}</i>}</Html>
      </DeckGL>
    );
  }
  const app = renderInto(<App zoom={12} />);
  const text = (id: string) => document.querySelector(`#${id}`)?.textContent;
  await vi.waitUntil(() => text('main-camera') && text('mini-camera'), {timeout: 5000});
  expect(text('main-camera')).toBe('-122.45,37.78,12,30');
  expect(text('mini-camera'), "the minimap's own zoom").toBe('8');

  act(() => app.root.render(<App zoom={13} />));
  await vi.waitUntil(() => text('main-camera') === '-122.45,37.78,13,30', {timeout: 5000});
});

test('Html#calls a render function with the view state of a view that is not geospatial', async () => {
  const app = renderInto(
    <DeckGL
      views={new OrthographicView({id: 'flat'})}
      initialViewState={{target: [0, 0, 0], zoom: 0}}
      width={200}
      height={200}
    >
      <Html>
        {(viewState: OrthographicViewState) => (
          <i id="flat-camera">
            {String(viewState.target)},{viewState.zoom}
          </i>
        )}
      </Html>
    </DeckGL>
  );
  await vi.waitUntil(() => document.querySelector('#flat-camera'), {timeout: 5000});
  expect(document.querySelector('#flat-camera')!.textContent).toBe('0,0,0,0');
  await cleanup(app);
});

test('placeElement#sizes the element to a canvas smaller than its parent', () => {
  const parent = document.createElement('div');
  Object.assign(parent.style, {position: 'relative', width: '800px', height: '600px'});
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {display: 'block', width: '400px', height: '300px'});
  parent.append(canvas);
  document.body.append(parent);
  const connection = {
    getCanvas: () => canvas,
    getCanvasBox: readCanvasBox,
    getViewports: () => []
  } as unknown as Parameters<typeof placeElement>[1];
  const element = document.createElement('div');
  try {
    expect(placeElement(element, connection, {})).toBe(true);
    expect([element.style.left, element.style.top]).toEqual(['0px', '0px']);
    expect([element.style.width, element.style.height]).toEqual(['400px', '300px']);
  } finally {
    parent.remove();
  }
});

test('placeElement#uses the canvas of the view and its offset in the parent', () => {
  const parent = document.createElement('div');
  Object.assign(parent.style, {position: 'relative', width: '300px', height: '200px'});
  const first = document.createElement('canvas');
  const second = document.createElement('canvas');
  Object.assign(second.style, {position: 'absolute', left: '40px', top: '30px'});
  const otherParent = document.createElement('div');
  otherParent.style.position = 'relative';
  otherParent.append(second);
  parent.append(first);
  document.body.append(parent, otherParent);
  const viewport = {id: 'side', x: 5, y: 6, width: 50, height: 40};
  // The part of `DeckGL`'s connection that placement reads
  const connection = {
    getCanvas: (viewId?: string) => (viewId === 'side' ? second : first),
    getCanvasBox: readCanvasBox,
    getViewports: () => [viewport]
  } as unknown as Parameters<typeof placeElement>[1];
  const element = document.createElement('div');
  try {
    expect(placeElement(element, connection, {viewId: 'side'})).toBe(true);
    expect(element.parentElement, "beside the view's canvas").toBe(otherParent);
    expect([element.style.left, element.style.top]).toEqual(['45px', '36px']);
  } finally {
    parent.remove();
    otherParent.remove();
  }
});

test('DeckConnection#reads a canvas box once per frame, and keeps nothing between frames', () => {
  const parent = document.createElement('div');
  const canvas = document.createElement('canvas');
  parent.append(canvas);
  document.body.append(parent);
  /** How many times the canvas's size was read, each of which can lay the page out. */
  let reads = 0;
  Object.defineProperty(canvas, 'offsetWidth', {
    get: () => {
      reads++;
      return 400;
    }
  });
  const connection = createDeckConnection();
  /** The boxes two `<Html>` elements would get in one frame. */
  const boxes: unknown[] = [];
  const unsubscribe = connection.subscribe(() => {
    boxes.push(connection.getCanvasBox(canvas), connection.getCanvasBox(canvas));
  });
  try {
    // An element that mounts reads the canvas itself
    expect(connection.getCanvasBox(canvas).width).toBe(400);
    expect(reads).toBe(1);
    connection.notify();
    expect(reads, 'one read for the frame').toBe(2);
    expect(boxes[0], 'shared by every element').toBe(boxes[1]);
    connection.notify();
    expect(reads, 'read again for the next frame').toBe(3);
    expect(boxes[2], 'not kept from the last frame').not.toBe(boxes[0]);
    // With no element left to place, a frame reads nothing
    unsubscribe();
    connection.notify();
    expect(reads, 'no read without a reader').toBe(3);
  } finally {
    parent.remove();
  }
});

test('placeElement#checks the DOM order once, and then only moves the element', () => {
  const parent = document.createElement('div');
  parent.style.position = 'relative';
  const canvas = document.createElement('canvas');
  parent.append(canvas);
  document.body.append(parent);
  /** A viewport that projects a position to itself, shifted by `shift`. */
  let shift = 0;
  const viewport = {id: 'main', x: 0, y: 0, project: ([x, y]: number[]) => [x + shift, y]};
  const connection = {
    getCanvas: () => canvas,
    getCanvasBox: readCanvasBox,
    getViewports: () => [viewport]
  } as unknown as Parameters<typeof placeElement>[1];
  const element = document.createElement('div');
  /** The element's placement state, which its `<Html>` keeps between frames. */
  const placed = createPlaced();
  const compare = vi.spyOn(canvas, 'compareDocumentPosition');
  try {
    expect(placeElement(element, connection, {position: [10, 20]}, placed)).toBe(true);
    expect(element.previousElementSibling, 'after the canvas').toBe(canvas);
    expect(element.style.transform).toBe('translate3d(10px, 20px, 0px)');
    /** The order checks the first placement made. */
    const checks = compare.mock.calls.length;
    shift = 5;
    expect(placeElement(element, connection, {position: [10, 20]}, placed)).toBe(true);
    expect(element.style.transform, 'moved with the camera').toBe('translate3d(15px, 20px, 0px)');
    expect(compare.mock.calls.length, 'no order check on a later frame').toBe(checks);
    // Turning `behind` on orders the element again
    expect(placeElement(element, connection, {position: [10, 20], behind: true}, placed)).toBe(
      true
    );
    expect(element.nextElementSibling, 'before the canvas').toBe(canvas);
  } finally {
    parent.remove();
  }
});
