// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// React content in built-in widgets' slot props, such as `CompassWidget`'s `tooltip`.
import {test, expect, vi} from 'vitest';
import React, {
  StrictMode,
  Suspense,
  act,
  createContext,
  startTransition,
  use,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {DeckGL} from '@deck.gl/react';
import {CompassWidget} from '@deck.gl/react/widgets';
import {watchDeckStartup} from './deck-startup-diagnostics';
import {
  useReactElementHost,
  useWidgetContentProps,
  type ReactElementHost
} from '../../../modules/react/src/dom/widget-content';

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

const VIEW_STATE = {longitude: -122.45, latitude: 37.78, zoom: 12};
const AppContext = createContext('none');

/** Renders `element` into a new React root on a container in the document. */
function renderInto(element: ReactNode): {container: HTMLDivElement; root: Root} {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {container, root};
}

/** Renders `tooltip` on a `CompassWidget` inside `DeckGL`. */
function CompassApp({tooltip, deckProps}: {tooltip: ReactNode; deckProps?: object}) {
  return (
    <AppContext.Provider value="ctx">
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200} {...deckProps}>
        <CompassWidget tooltip={tooltip} />
      </DeckGL>
    </AppContext.Provider>
  );
}

/** Shows the compass tooltip once the widget is in the document. */
async function showTooltip(): Promise<HTMLElement> {
  const trigger = () =>
    document.querySelector<HTMLElement>('.deck-widget-compass .deck-widget-tooltip-trigger');
  await vi.waitUntil(trigger, {timeout: 5000});
  act(() => {
    trigger()!.dispatchEvent(new PointerEvent('pointerenter', {bubbles: true}));
  });
  return trigger()!;
}

/** Text of the shown tooltip. */
const tooltipText = () => document.querySelector('.deck-widget-tooltip')?.textContent;

test('CompassWidget#tooltip renders React content with app context', async () => {
  function Tip() {
    return <b id="tip">north:{useContext(AppContext)}</b>;
  }
  const app = renderInto(<CompassApp tooltip={<Tip />} />);
  try {
    const trigger = await showTooltip();
    await vi.waitUntil(() => tooltipText() === 'north:ctx', {timeout: 3000});

    act(() => {
      trigger.dispatchEvent(new PointerEvent('pointerleave', {bubbles: true}));
    });
    await vi.waitUntil(() => !document.querySelector('#tip'), {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('CompassWidget#tooltip updates React content in place', async () => {
  const watch = watchDeckStartup();
  let mounts = 0;
  function Tip({label}: {label: string}) {
    useEffect(() => void mounts++, []);
    return <b>{label}</b>;
  }
  const app = renderInto(
    <CompassApp tooltip={<Tip label="first" />} deckProps={watch.deckProps} />
  );
  try {
    await showTooltip().catch(async error => {
      throw await watch.explain(error);
    });
    await vi.waitUntil(() => tooltipText() === 'first', {timeout: 3000});

    act(() =>
      app.root.render(<CompassApp tooltip={<Tip label="second" />} deckProps={watch.deckProps} />)
    );
    await vi.waitUntil(() => tooltipText() === 'second', {timeout: 3000});
    expect(mounts, 'not remounted').toBe(1);
  } finally {
    watch.stop();
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('useWidgetContentProps mounts content again after a Strict Mode effect replay', async () => {
  let tooltip: HTMLElement | undefined;
  function Widget() {
    tooltip = useWidgetContentProps({tooltip: <b>strict</b>}, ['tooltip']).tooltip as HTMLElement;
    return null;
  }
  const app = renderInto(
    <StrictMode>
      <Widget />
    </StrictMode>
  );
  try {
    // After the deferred unmount of the replayed cleanup
    await act(async () => {});
    expect(tooltip?.textContent).toBe('strict');
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('useReactElementHost keeps elements across a reset and starts content fresh', async () => {
  let host!: ReactElementHost;
  let element!: HTMLElement;
  function Host({resetKey}: {resetKey: number}) {
    host = useReactElementHost(resetKey);
    element = host.element('slot');
    return null;
  }
  function Count() {
    const [count, setCount] = useState(0);
    return (
      <button id="host-count" onClick={() => setCount(count + 1)}>
        {count}
      </button>
    );
  }
  const app = renderInto(<Host resetKey={1} />);
  try {
    act(() => void host.render('slot', <Count />));
    await vi.waitUntil(() => element.textContent === '0', {timeout: 3000});
    act(() => element.querySelector<HTMLElement>('#host-count')!.click());
    expect(element.textContent).toBe('1');

    const before = element;
    act(() => app.root.render(<Host resetKey={2} />));
    await vi.waitUntil(() => element.textContent === '', {timeout: 3000});
    expect(element, 'the widget keeps its element').toBe(before);

    act(() => void host.render('slot', <Count />));
    await vi.waitUntil(() => element.textContent === '0', {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('CompassWidget#tooltip renders numbers and arrays, and passes strings to the widget', async () => {
  const app = renderInto(<CompassApp tooltip={42} />);
  try {
    await showTooltip();
    await vi.waitUntil(() => tooltipText() === '42', {timeout: 3000});

    act(() => app.root.render(<CompassApp tooltip={['a', <b key="b">b</b>]} />));
    await vi.waitUntil(() => tooltipText() === 'ab', {timeout: 3000});

    act(() => app.root.render(<CompassApp tooltip="North" />));
    await vi.waitUntil(() => tooltipText() === 'North', {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('CompassWidget#tooltip unmounts open React content when the widget is removed', async () => {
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
    await showTooltip();
    await vi.waitUntil(() => document.querySelector('#open-tip'), {timeout: 3000});

    act(() => app.root.render(<App show={false} />));
    await vi.waitUntil(() => unmounted === 1, {timeout: 3000});
    expect(document.querySelector('#open-tip')).toBeFalsy();
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('CompassWidget#tooltip shows committed content while a transition is pending', async () => {
  let resolve!: () => void;
  const pending = new Promise<void>(r => {
    resolve = r;
  });
  let waited = false;
  /** Suspends until `pending` resolves. */
  function Waits() {
    waited = true;
    use(pending);
    return null;
  }
  let setLabel!: (label: string) => void;
  /** Inside `DeckGL`, so the transition renders the widget component before it commits. */
  function Inner() {
    const [label, set] = useState('first');
    setLabel = set;
    return (
      <Suspense fallback={null}>
        <CompassWidget tooltip={<b>{label}</b>} />
        {label === 'second' && <Waits />}
      </Suspense>
    );
  }
  const app = renderInto(
    <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
      <Inner />
    </DeckGL>
  );
  try {
    const trigger = await showTooltip();
    await vi.waitUntil(() => tooltipText() === 'first', {timeout: 3000});
    act(() => {
      trigger.dispatchEvent(new PointerEvent('pointerleave', {bubbles: true}));
    });

    // Outside `act`, which would wait for the suspended render
    startTransition(() => setLabel('second'));
    await vi.waitUntil(() => waited, {timeout: 3000});
    await showTooltip();
    await vi.waitUntil(() => tooltipText(), {timeout: 3000});
    expect(tooltipText(), 'uncommitted content stays out').toBe('first');

    await act(async () => resolve());
    await vi.waitUntil(() => tooltipText() === 'second', {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('CompassWidget#tooltip unmounts React content that is replaced by a string', async () => {
  let unmounted = 0;
  function Tip() {
    useEffect(() => () => void unmounted++, []);
    return <b>north</b>;
  }
  const app = renderInto(<CompassApp tooltip={<Tip />} />);
  try {
    await showTooltip();
    await vi.waitUntil(() => tooltipText() === 'north', {timeout: 3000});

    act(() => app.root.render(<CompassApp tooltip="North" />));
    await vi.waitUntil(() => tooltipText() === 'North', {timeout: 3000});
    await vi.waitUntil(() => unmounted === 1, {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});
