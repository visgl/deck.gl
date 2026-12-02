// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// `<Html>`, the viewport hooks and `mountReactContent` in the standalone `DeckGL` root.
import {test, expect, vi} from 'vitest';
import React, {act, createContext, useContext, useState, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {FiberProvider, useContextBridge} from 'its-fine';
import {MapView, type Viewport} from '@deck.gl/core';
import {DeckGL, Html, useViewport} from '@deck.gl/react';
import {mountReactContent} from '../../../modules/react/src/dom/mount-react-content';

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

const VIEW_STATE = {longitude: -122.45, latitude: 37.78, zoom: 12};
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

/** Renders into a fresh container and returns it with its root. */
function renderInto(element: ReactNode, size = 200): {container: HTMLDivElement; root: Root} {
  const container = document.createElement('div');
  Object.assign(container.style, {position: 'relative', width: `${size}px`, height: `${size}px`});
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {container, root};
}

async function cleanup({container, root}: {container: HTMLDivElement; root: Root}) {
  act(() => root.unmount());
  await new Promise(resolve => setTimeout(resolve, 0));
  container.remove();
}

test('mountReactContent#renders, bridges context, updates and unmounts', async () => {
  const target = document.createElement('div');
  document.body.append(target);
  let mounted: ReturnType<typeof mountReactContent> | null = null;

  function Capture() {
    const Bridge = useContextBridge();
    if (!mounted) {
      mounted = mountReactContent(target, <Counter label="a" />, Bridge);
    }
    return null;
  }
  const app = renderInto(
    <FiberProvider>
      <AppContext.Provider value="ctx">
        <Capture />
      </AppContext.Provider>
    </FiberProvider>
  );
  await vi.waitUntil(() => target.textContent === 'a:ctx:0');

  act(() => (target.querySelector('button') as HTMLButtonElement).click());
  await vi.waitUntil(() => target.textContent === 'a:ctx:1');
  // An update keeps the content's state
  act(() => mounted!.update(<Counter label="a" />));
  await vi.waitUntil(() => target.textContent === 'a:ctx:1');

  mounted!.unmount();
  mounted!.unmount();
  await vi.waitUntil(() => target.textContent === '');
  target.remove();
  await cleanup(app);
});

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

  const element = button()!.parentElement!;
  const canvas = app.container.querySelector('canvas')!;
  expect(element.previousElementSibling, 'after the canvas').toBe(canvas);
  expect(element.style.pointerEvents, 'lets input through').toBe('none');
  expect(element.style.width).toBe('100%');

  act(() => button()!.click());
  await vi.waitUntil(() => button()?.textContent === 'x:app:1');
  act(() => app.root.render(<App label="x" />));
  await vi.waitUntil(() => button()?.textContent === 'x:app:1');

  await cleanup(app);
  await vi.waitUntil(() => !document.querySelector('#counter-x'));
});

test('Html#places by viewId, position and behind', async () => {
  const views = [
    new MapView({id: 'main'}),
    new MapView({id: 'mini', x: 100, y: 20, width: 80, height: 60})
  ];
  let seen: Viewport | null = null;
  function Probe() {
    seen = useViewport();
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

    const mini = document.querySelector('#in-mini')!.parentElement!;
    expect([mini.style.left, mini.style.top, mini.style.width, mini.style.height]).toEqual([
      '100px',
      '20px',
      '80px',
      '60px'
    ]);
    expect(seen!.id, 'useViewport inside Html reads its view').toBe('mini');

    // The view's center projects to the middle of the 200 x 200 main view. A first frame can
    // still be at the canvas's default size, and placement follows on the next render.
    const pinned = document.querySelector('#pinned')!.parentElement!;
    await vi.waitUntil(
      () => pinned.style.transform === 'translate3d(100px, 100px, 0px) translate(-50%, -50%)',
      {timeout: 5000}
    );

    const behind = document.querySelector('#behind')!.parentElement!;
    expect(behind.nextElementSibling, 'before the canvas').toBe(canvas);
    expect(behind.style.zIndex, 'no stacking context, so map controls can rise above').toBe('');
  } finally {
    await cleanup(app);
  }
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
  const host = button()!.parentElement!;
  const first = document.querySelector('#first')!.parentElement!;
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
  expect(button()!.parentElement, 'the same host').toBe(host);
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

test('useViewport#re-renders on camera changes only', async () => {
  let renders = 0;
  function Probe() {
    useViewport();
    renders++;
    return null;
  }
  let draws = 0;
  function App({zoom}: {zoom: number}) {
    return (
      <DeckGL
        viewState={{...VIEW_STATE, zoom}}
        width={200}
        height={200}
        onAfterRender={() => draws++}
      >
        <Html>
          <Probe />
        </Html>
      </DeckGL>
    );
  }
  const app = renderInto(<App zoom={12} />);
  await vi.waitUntil(() => draws > 0 && renders > 0, {timeout: 5000});
  await new Promise(resolve => setTimeout(resolve, 300));
  const settled = renders;

  for (let zoom = 12.1; zoom < 12.55; zoom += 0.1) {
    act(() => app.root.render(<App zoom={zoom} />));
    await vi.waitUntil(() => renders > settled, {timeout: 2000}).catch(() => {});
  }
  await new Promise(resolve => setTimeout(resolve, 300));
  const cameraRenders = renders - settled;
  // One re-render per camera change; idle draws don't re-render
  expect(cameraRenders).toBeGreaterThanOrEqual(5);
  expect(cameraRenders).toBeLessThanOrEqual(10);

  await cleanup(app);
});
