// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// React content in widgets: `createWidgetComponent(Class, {render})` and React elements in
// widget content props.
import {test, expect, vi} from 'vitest';
import React, {act, createContext, useContext, useEffect, useState} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {Widget, type WidgetPlacement, type WidgetProps} from '@deck.gl/core';
import {DeckGL, createWidgetComponent} from '@deck.gl/react';
import {CompassWidget} from '@deck.gl/react/widgets';

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

const VIEW_STATE = {longitude: -122.45, latitude: 37.78, zoom: 12};
const AppContext = createContext('none');

type CounterWidgetProps = WidgetProps & {step?: number};

/**
 * A framework-neutral widget with logic and no UI of its own. Its defaults list the base props by
 * hand instead of spreading `Widget.defaultProps`, which must keep compiling.
 */
class CounterWidget extends Widget<CounterWidgetProps> {
  static defaultProps: Required<CounterWidgetProps> = {
    id: 'counter',
    style: {},
    className: '',
    _container: null,
    step: 1
  };
  className = 'deck-widget-counter';
  placement: WidgetPlacement = 'top-right';
  total = 0;
  increment() {
    this.total += this.props.step;
    return this.total;
  }
  onRenderHTML(rootElement: HTMLElement) {
    rootElement.textContent = `plain:${this.total}`;
  }
}

/** Times `CounterUI` mounted, to tell an update from a remount. */
let counterMounts = 0;

function CounterUI({widget, step}: {widget: CounterWidget; step: number}) {
  const [total, setTotal] = useState(0);
  const app = useContext(AppContext);
  useEffect(() => {
    counterMounts++;
  }, []);
  return (
    <button
      id="counter-ui"
      style={{pointerEvents: 'auto'}}
      onClick={() => setTotal(widget.increment())}
    >
      {app}:{total}:+{step}
    </button>
  );
}

const Counter = createWidgetComponent(CounterWidget, {
  render: ({widget, props}) => <CounterUI widget={widget} step={props.step} />
});

function renderInto(element: React.ReactNode): {container: HTMLDivElement; root: Root} {
  const container = document.createElement('div');
  Object.assign(container.style, {position: 'relative', width: '200px', height: '200px'});
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {container, root};
}

test('createWidgetComponent#render puts React UI in the widget root, in the shared container', async () => {
  function App({step, theme}: {step: number; theme: string}) {
    return (
      <AppContext.Provider value={theme}>
        <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
          <Counter id="counter" step={step} />
        </DeckGL>
      </AppContext.Provider>
    );
  }
  counterMounts = 0;
  const app = renderInto(<App step={1} theme="app" />);
  try {
    const button = () => document.querySelector<HTMLButtonElement>('#counter-ui');
    await vi.waitUntil(() => button()?.textContent === 'app:0:+1', {timeout: 5000});

    const root = button()!.parentElement!;
    expect(root.classList.contains('deck-widget'), 'the root the base class creates').toBe(true);
    expect(root.classList.contains('deck-widget-counter')).toBe(true);
    expect(root.closest('.deck-widget-container'), 'in the shared widget container').toBeTruthy();
    expect(root.textContent, "the class's own onRenderHTML does not run").not.toContain('plain');

    act(() => button()!.click());
    await vi.waitUntil(() => button()?.textContent === 'app:1:+1');

    // New props reach the live widget and the UI, which keeps its state
    act(() => app.root.render(<App step={5} theme="app" />));
    await vi.waitUntil(() => button()?.textContent === 'app:1:+5');
    act(() => button()!.click());
    await vi.waitUntil(() => button()?.textContent === 'app:6:+5');

    // A context change reaches the UI without a widget prop change
    act(() => app.root.render(<App step={5} theme="dark" />));
    await vi.waitUntil(() => button()?.textContent === 'dark:6:+5');
    expect(counterMounts, 'updated in place, never remounted').toBe(1);
    expect(button()!.parentElement, 'same root element').toBe(root);

    act(() => app.root.unmount());
    await vi.waitUntil(() => !button());
  } finally {
    // Unmounting twice is a no-op
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('createWidgetComponent#render unmounts the UI when the widget is removed', async () => {
  let unmounted = 0;
  const Tracked = createWidgetComponent(CounterWidget, {
    render: () => <Unmounts />
  });
  function Unmounts() {
    useEffect(() => () => void unmounted++, []);
    return <i id="tracked" />;
  }
  function TrackedApp({show}: {show: boolean}) {
    return (
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        {show && <Tracked id="tracked-widget" />}
      </DeckGL>
    );
  }
  const app = renderInto(<TrackedApp show />);
  try {
    await vi.waitUntil(() => document.querySelector('#tracked'), {timeout: 5000});
    act(() => app.root.render(<TrackedApp show={false} />));
    await vi.waitUntil(() => unmounted === 1 && !document.querySelector('#tracked'), {
      timeout: 3000
    });
    expect(document.querySelector('.deck-widget-counter'), 'root element removed').toBeFalsy();
  } finally {
    // Unmounting twice is a no-op
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('CompassWidget#tooltip renders a React element', async () => {
  function Tip() {
    return <b id="tip">north:{useContext(AppContext)}</b>;
  }
  const app = renderInto(
    <AppContext.Provider value="ctx">
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        <CompassWidget tooltip={<Tip />} />
      </DeckGL>
    </AppContext.Provider>
  );
  try {
    const trigger = () =>
      document.querySelector('.deck-widget-compass .deck-widget-tooltip-trigger');
    await vi.waitUntil(() => trigger(), {timeout: 5000});
    act(() => {
      trigger()!.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
    });
    await vi.waitUntil(() => document.querySelector('#tip')?.textContent === 'north:ctx', {
      timeout: 3000
    });

    act(() => {
      trigger()!.dispatchEvent(new PointerEvent('pointerleave', {bubbles: true}));
    });
    await vi.waitUntil(() => !document.querySelector('#tip'), {timeout: 3000});
  } finally {
    // Unmounting twice is a no-op
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('CompassWidget#unmounts an open React tooltip when the widget is removed', async () => {
  let unmounted = 0;
  function Tip() {
    useEffect(() => () => void unmounted++, []);
    return <b id="open-tip">north</b>;
  }
  function App({show}: {show: boolean}) {
    return (
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        {show && <CompassWidget tooltip={<Tip />} />}
      </DeckGL>
    );
  }
  const app = renderInto(<App show />);
  try {
    const trigger = () =>
      document.querySelector('.deck-widget-compass .deck-widget-tooltip-trigger');
    await vi.waitUntil(() => trigger(), {timeout: 5000});
    act(() => {
      trigger()!.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
    });
    await vi.waitUntil(() => document.querySelector('#open-tip'), {timeout: 3000});

    act(() => app.root.render(<App show={false} />));
    await vi.waitUntil(() => unmounted === 1, {timeout: 3000});
    expect(document.querySelector('#open-tip'), 'tooltip content removed').toBeFalsy();
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('createWidgetComponent#render starts a fresh tree on a widget kept from another component', async () => {
  /** Has the same type in both components, so only a fresh tree resets its state. */
  function Clicks({label}: {label: string}) {
    const [clicks, setClicks] = useState(0);
    return (
      <button id="clicks" style={{pointerEvents: 'auto'}} onClick={() => setClicks(c => c + 1)}>
        {label}:{clicks}
      </button>
    );
  }
  const First = createWidgetComponent(CounterWidget, {render: () => <Clicks label="first" />});
  const Second = createWidgetComponent(CounterWidget, {render: () => <Clicks label="second" />});
  function App({second}: {second: boolean}) {
    return (
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        {second ? <Second id="kept" /> : <First id="kept" />}
      </DeckGL>
    );
  }
  const app = renderInto(<App second={false} />);
  const button = () => document.querySelector<HTMLButtonElement>('#clicks');
  try {
    await vi.waitUntil(() => button()?.textContent === 'first:0', {timeout: 5000});
    act(() => button()!.click());
    await vi.waitUntil(() => button()?.textContent === 'first:1');
    act(() => app.root.render(<App second />));
    await vi.waitUntil(() => button()?.textContent?.startsWith('second'), {timeout: 3000});
    expect(button()!.textContent, 'state from the first UI does not carry over').toBe('second:0');
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('createWidgetComponent#render reaches a widget kept from another component', async () => {
  const First = createWidgetComponent(CounterWidget, {render: () => <i id="ui">first</i>});
  const Second = createWidgetComponent(CounterWidget, {render: () => <i id="ui">second</i>});
  function App({second}: {second: boolean}) {
    return (
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        {second ? <Second id="kept" /> : <First id="kept" />}
      </DeckGL>
    );
  }
  const app = renderInto(<App second={false} />);
  try {
    await vi.waitUntil(() => document.querySelector('#ui')?.textContent === 'first', {
      timeout: 5000
    });
    const root = document.querySelector('#ui')!.parentElement!;
    act(() => app.root.render(<App second />));
    await vi.waitUntil(() => document.querySelector('#ui')?.textContent === 'second', {
      timeout: 3000
    });
    expect(document.querySelector('#ui')!.parentElement, 'deck.gl kept the widget').toBe(root);
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});
