// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Custom widget UI rendered with React: `createWidgetComponent(Class, {render})`.
import {test, expect, vi} from 'vitest';
import React, {
  Component,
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
import {Widget, type WidgetPlacement, type WidgetProps} from '@deck.gl/core';
import {DeckGL, createWidgetComponent} from '@deck.gl/react';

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
  /** The running total that `increment` adds to. */
  total = 0;

  /**
   * Adds `step` to the total.
   * @returns The new total.
   */
  increment() {
    this.total += this.props.step;
    return this.total;
  }
  /**
   * The class's own UI, used without a React `render`.
   * @param rootElement The root element the base class created.
   */
  onRenderHTML(rootElement: HTMLElement) {
    rootElement.textContent = `plain:${this.total}`;
  }
}

/** Times `CounterUI` mounted, to tell an update from a remount. */
let counterMounts = 0;

/**
 * The counter's React UI: a button that calls the widget's `increment`, showing the app context,
 * its own total and the step.
 */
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

/** `CounterWidget` with `CounterUI` as its React UI. */
const Counter = createWidgetComponent(CounterWidget, {
  render: ({widget, props}) => <CounterUI widget={widget} step={props.step} />
});

/** Renders `element` into a new React root on a 200 by 200 container in the document. */
function renderInto(element: React.ReactNode): {container: HTMLDivElement; root: Root} {
  const container = document.createElement('div');
  Object.assign(container.style, {position: 'relative', width: '200px', height: '200px'});
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {container, root};
}

/** Catches an error from its children and shows its message. */
class FallbackBoundary extends Component<{children?: ReactNode}, {error: unknown}> {
  /** The error caught from the children, or `null`. */
  state = {error: null as unknown};

  /**
   * Keeps the error, so the next render shows it.
   * @param error The error a child threw.
   */
  static getDerivedStateFromError(error: unknown) {
    return {error};
  }

  /** Renders the error's message once one is caught, and the children until then. */
  render() {
    return this.state.error ? (
      <p id="fallback">{String((this.state.error as Error).message)}</p>
    ) : (
      this.props.children
    );
  }
}

/**
 * Waits like `vi.waitUntil`, and on timeout reports the state of `container`: which of the
 * canvas, the widget container and the widget's root exist, and what the root holds.
 */
async function waitForWidgetUI(
  container: HTMLElement,
  condition: () => unknown,
  widgetClass: string,
  timeout = 5000
): Promise<void> {
  try {
    await vi.waitUntil(condition, {timeout});
  } catch (error) {
    const root = container.querySelector(`.${widgetClass}`);
    const state = {
      canvases: container.querySelectorAll('canvas').length,
      widgetContainers: container.querySelectorAll('.deck-widget-container').length,
      widgetRoot: root ? root.outerHTML.slice(0, 200) : null
    };
    throw new Error(`${(error as Error).message} ${JSON.stringify(state)}`);
  }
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

// TEMPORARY diagnostics for a CI-only hang where this test's `Deck` never initializes. Remove once
// the cause is found.
type Diagnostics = {start: number; events: string[]};

/** Records Deck lifecycle callbacks, console errors and unhandled rejections during a test. */
function startDiagnostics(): Diagnostics & {stop: () => void; deckProps: object} {
  const diagnostics = {start: performance.now(), events: [] as string[]};
  const log = (event: string) =>
    diagnostics.events.push(`${Math.round(performance.now() - diagnostics.start)}ms ${event}`);
  const consoleError = console.error;
  console.error = (...args: unknown[]) => {
    log(`console.error ${args.map(String).join(' ').slice(0, 300)}`);
    consoleError(...args);
  };
  const onRejection = (event: PromiseRejectionEvent) =>
    log(`unhandledrejection ${String(event.reason).slice(0, 300)}`);
  const onWindowError = (event: ErrorEvent) => log(`error ${event.message}`);
  const onContextLost = () => log('webglcontextlost');
  window.addEventListener('unhandledrejection', onRejection);
  window.addEventListener('error', onWindowError);
  document.addEventListener('webglcontextlost', onContextLost, true);
  return {
    ...diagnostics,
    deckProps: {
      onDeviceInitialized: () => log('onDeviceInitialized'),
      onLoad: () => log('onLoad'),
      onError: (error: Error) => log(`onError ${error.message}`)
    },
    stop: () => {
      console.error = consoleError;
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener('error', onWindowError);
      document.removeEventListener('webglcontextlost', onContextLost, true);
    }
  };
}

/** Describes `deck` and the page, for a timed-out wait. */
async function describeDeck(deck: any, diagnostics: Diagnostics): Promise<object> {
  const rafFires = await new Promise<boolean>(resolve => {
    requestAnimationFrame(() => resolve(true));
    setTimeout(() => resolve(false), 1000);
  });
  const loop = deck?.animationLoop;
  const device = deck?.device;
  return {
    elapsedMs: Math.round(performance.now() - diagnostics.start),
    events: diagnostics.events,
    deckConstructed: Boolean(deck),
    isInitialized: deck?.isInitialized,
    hasDevice: Boolean(device),
    deviceLost: device?.isLost,
    loop: loop && {
      running: loop._running,
      initialized: loop._initialized,
      hasDevice: Boolean(loop.device)
    },
    hasWidgetManager: Boolean(deck?.widgetManager),
    rafFires,
    visibility: document.visibilityState,
    readyState: document.readyState,
    canvasesInDocument: document.querySelectorAll('canvas').length
  };
}

test('createWidgetComponent#render unmounts the UI when the widget is removed', async () => {
  const diagnostics = startDiagnostics();
  const deckRef = React.createRef<any>();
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
      <DeckGL
        ref={deckRef}
        initialViewState={VIEW_STATE}
        width={200}
        height={200}
        {...diagnostics.deckProps}
      >
        {show && <Tracked id="tracked-widget" />}
      </DeckGL>
    );
  }
  const app = renderInto(<TrackedApp show />);
  try {
    try {
      await waitForWidgetUI(
        app.container,
        () => document.querySelector('#tracked'),
        'deck-widget-counter'
      );
    } catch (error) {
      const details = await describeDeck(deckRef.current, diagnostics);
      throw new Error(`${(error as Error).message} DIAGNOSTICS ${JSON.stringify(details)}`);
    }
    act(() => app.root.render(<TrackedApp show={false} />));
    await vi.waitUntil(() => unmounted === 1 && !document.querySelector('#tracked'), {
      timeout: 3000
    });
    expect(document.querySelector('.deck-widget-counter'), 'root element removed').toBeFalsy();
  } finally {
    diagnostics.stop();
    // Unmounting twice is a no-op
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

test('createWidgetComponent#render hands an error in the UI to the error boundaries around DeckGL', async () => {
  function Broken(): ReactNode {
    throw new Error('broken widget UI');
  }
  const BrokenWidget = createWidgetComponent(CounterWidget, {render: () => <Broken />});
  // React logs caught errors; keep the test output readable
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = renderInto(
    <FallbackBoundary>
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        <BrokenWidget id="broken" />
      </DeckGL>
    </FallbackBoundary>
  );
  try {
    await vi.waitUntil(() => document.querySelector('#fallback'), {timeout: 5000});
    expect(document.querySelector('#fallback')!.textContent).toBe('broken widget UI');
  } finally {
    consoleError.mockRestore();
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('createWidgetComponent#without render keeps the class UI', async () => {
  const Plain = createWidgetComponent(CounterWidget);
  const app = renderInto(
    <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
      <Plain id="plain" />
    </DeckGL>
  );
  try {
    await vi.waitUntil(() => document.querySelector('.deck-widget-counter'), {timeout: 5000});
    expect(document.querySelector('.deck-widget-counter')!.textContent).toBe('plain:0');
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('createWidgetComponent#render hands an error thrown by render itself to the error boundaries', async () => {
  // Throws on a later update, when deck.gl calls `onRenderHTML` after `setProps`
  const FailingWidget = createWidgetComponent(CounterWidget, {
    render: ({props}) => {
      if (props.step === 3) {
        throw new Error('render function failed');
      }
      return <i id="render-ok">ok</i>;
    }
  });
  function App({step}: {step: number}) {
    return (
      <FallbackBoundary>
        <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
          <FailingWidget id="failing" step={step} />
        </DeckGL>
      </FallbackBoundary>
    );
  }
  // React logs caught errors; keep the test output readable
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  const app = renderInto(<App step={1} />);
  try {
    await vi.waitUntil(() => document.querySelector('#render-ok'), {timeout: 5000});
    act(() => app.root.render(<App step={3} />));
    await vi.waitUntil(() => document.querySelector('#fallback'), {timeout: 5000});
    expect(document.querySelector('#fallback')!.textContent).toBe('render function failed');
  } finally {
    consoleError.mockRestore();
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('createWidgetComponent#switches between the class UI and React UI for the same id', async () => {
  const Plain = createWidgetComponent(CounterWidget);
  const Rendered = createWidgetComponent(CounterWidget, {
    render: () => <i id="switch-ui">react</i>
  });
  function App({react}: {react: boolean}) {
    return (
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        {react ? <Rendered id="switch" /> : <Plain id="switch" />}
      </DeckGL>
    );
  }
  const widgetText = () => document.querySelector('.deck-widget-counter')?.textContent;
  const app = renderInto(<App react={false} />);
  try {
    await vi.waitUntil(() => widgetText() === 'plain:0', {timeout: 5000});

    act(() => app.root.render(<App react />));
    await vi.waitUntil(() => widgetText() === 'react', {timeout: 3000});
    expect(document.querySelectorAll('.deck-widget-counter').length, 'one widget').toBe(1);

    act(() => app.root.render(<App react={false} />));
    await vi.waitUntil(() => widgetText() === 'plain:0', {timeout: 3000});
    expect(document.querySelector('#switch-ui'), 'the React UI is unmounted').toBeNull();
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('createWidgetComponent#render gives widgets without an id unique ids from the tree', async () => {
  const Rendered = createWidgetComponent(CounterWidget, {
    render: ({widget}) => <i className="repeated-ui">{widget.id}</i>
  });
  const app = renderInto(
    <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
      <Rendered key="left" />
      <Rendered key="right" />
    </DeckGL>
  );
  const uiIds = () => [...document.querySelectorAll('.repeated-ui')].map(el => el.textContent);
  try {
    await vi.waitUntil(() => uiIds().length === 2, {timeout: 5000}).catch(() => {});
    const ids = uiIds();
    expect(ids.length, `both widgets render, ids: ${ids.join(', ')}`).toBe(2);
    expect(new Set(ids).size, `unique ids: ${ids.join(', ')}`).toBe(2);
    for (const id of ids) {
      expect(id, 'built from the class default id').toMatch(/^counter/);
      expect(id).not.toMatch(/react-rendered/);
    }
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('createWidgetComponent#render reads committed context while a transition is pending', async () => {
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
  let widget: CounterWidget | undefined;
  /** Shows the app context. */
  function ContextUI() {
    return <b id="context-ui">{useContext(AppContext)}</b>;
  }
  const Context = createWidgetComponent(CounterWidget, {
    render: args => {
      widget = args.widget;
      return <ContextUI />;
    }
  });
  let setLabel!: (label: string) => void;
  /** Inside `DeckGL`, so the transition renders the widget component before it commits. */
  function Inner() {
    const [label, set] = useState('first');
    setLabel = set;
    return (
      <AppContext.Provider value={label}>
        <Suspense fallback={null}>
          <Context id="context" />
          {label === 'second' && <Waits />}
        </Suspense>
      </AppContext.Provider>
    );
  }
  const app = renderInto(
    <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
      <Inner />
    </DeckGL>
  );
  const text = () => document.querySelector('#context-ui')?.textContent;
  try {
    await vi.waitUntil(() => text() === 'first', {timeout: 5000});

    // Outside `act`, which would wait for the suspended render
    startTransition(() => setLabel('second'));
    await vi.waitUntil(() => waited, {timeout: 3000});
    // The widget re-renders its UI, as it would from `onViewportChange`
    act(() => widget!.updateHTML());
    await new Promise(r => setTimeout(r, 50));
    expect(text(), 'uncommitted context stays out').toBe('first');

    await act(async () => resolve());
    await vi.waitUntil(() => text() === 'second', {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});
