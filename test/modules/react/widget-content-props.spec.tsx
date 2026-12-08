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
  createRef,
  useState,
  type ReactNode
} from 'react';
import {createPortal} from 'react-dom';
import {createRoot, type Root} from 'react-dom/client';
import type {Deck} from '@deck.gl/core';
import {DeckGL} from '@deck.gl/react';
import {
  CompassWidget,
  FullscreenWidget,
  GimbalWidget,
  IconWidget,
  InfoWidget,
  LoadingWidget,
  PopupWidget,
  ResetViewWidget,
  ScreenshotWidget,
  SelectorWidget,
  ThemeWidget,
  _TimelineWidget as TimelineWidget,
  ToggleWidget,
  ZoomWidget
} from '@deck.gl/react/widgets';
import {InfoWidget as CoreInfoWidget} from '@deck.gl/widgets';
import {watchDeckStartup} from './deck-startup-diagnostics';
import {
  useReactElementHost,
  useReactTooltip,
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
  const watch = watchDeckStartup();
  const app = renderInto(<CompassApp tooltip={<Tip />} deckProps={watch.deckProps} />);
  try {
    const start = performance.now();
    const trigger = await showTooltip().catch(async error => {
      throw await watch.explain(error);
    });
    // TEMPORARY: a slow start here comes before the hang in the next test, so report it
    if (performance.now() - start > 1000) {
      console.warn((await watch.explain(new Error('Slow DeckGL start'))).message);
    }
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

test('CompassWidget#tooltip renders numbers, arrays and portals, and passes strings to the widget', async () => {
  const app = renderInto(<CompassApp tooltip={42} />);
  try {
    await showTooltip();
    await vi.waitUntil(() => tooltipText() === '42', {timeout: 3000});

    act(() => app.root.render(<CompassApp tooltip={['a', <b key="b">b</b>]} />));
    await vi.waitUntil(() => tooltipText() === 'ab', {timeout: 3000});

    act(() => app.root.render(<CompassApp tooltip={new Set(['c', <b key="d">d</b>])} />));
    await vi.waitUntil(() => tooltipText() === 'cd', {timeout: 3000});

    act(() => app.root.render(<CompassApp tooltip="North" />));
    await vi.waitUntil(() => tooltipText() === 'North', {timeout: 3000});

    // An iterable DOM element still goes to the widget as an element
    const select = document.createElement('select');
    select.append(new Option('South'));
    act(() => app.root.render(<CompassApp tooltip={select as unknown as ReactNode} />));
    await vi.waitUntil(() => tooltipText() === 'South', {timeout: 3000});

    const target = document.createElement('div');
    document.body.append(target);
    act(() => app.root.render(<CompassApp tooltip={createPortal(<b>portal</b>, target)} />));
    await vi.waitUntil(() => target.textContent === 'portal', {timeout: 3000});
    target.remove();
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

/** A counter whose state shows whether its tree was kept. */
function Counter({label}: {label: string}) {
  const [count, setCount] = useState(0);
  return (
    <button id="counter" style={{pointerEvents: 'auto'}} onClick={() => setCount(count + 1)}>
      {label}:{count}
    </button>
  );
}

const counterText = () => document.querySelector('#counter')?.textContent;
const clickCounter = () => act(() => document.querySelector<HTMLElement>('#counter')!.click());

test('PopupWidget#content keeps React state across updates and reopening', async () => {
  function App({label, show = true}: {label: string; show?: boolean}) {
    return (
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        {show && (
          <PopupWidget
            position={[VIEW_STATE.longitude, VIEW_STATE.latitude]}
            content={label ? <Counter label={label} /> : null}
            marker={{text: 'open'}}
          />
        )}
      </DeckGL>
    );
  }
  const close = () =>
    act(() => document.querySelector<HTMLElement>('.deck-widget-popup-close-button')!.click());
  const open = () =>
    act(() => document.querySelector<HTMLElement>('.deck-widget-popup-marker > div')!.click());
  const app = renderInto(<App label="a" />);
  try {
    await vi.waitUntil(() => counterText() === 'a:0', {timeout: 5000});
    clickCounter();
    await vi.waitUntil(() => counterText() === 'a:1', {timeout: 3000});

    act(() => app.root.render(<App label="b" />));
    await vi.waitUntil(() => counterText() === 'b:1', {timeout: 3000});

    close();
    await vi.waitUntil(() => !document.querySelector('#counter'), {timeout: 3000});
    open();
    await vi.waitUntil(() => counterText() === 'b:1', {timeout: 3000});

    // Content that goes away while closed unmounts, so it starts fresh
    close();
    act(() => app.root.render(<App label="" />));
    act(() => app.root.render(<App label="b" />));
    open();
    await vi.waitUntil(() => counterText() === 'b:0', {timeout: 3000});

    act(() => app.root.render(<App label="b" show={false} />));
    await vi.waitUntil(() => !document.querySelector('#counter'), {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('InfoWidget#getTooltip updates React content in place, and a key resets its state', async () => {
  // The new module's `DeckGL` ref is the `Deck`
  const ref = createRef<Deck>();
  function App({keyed}: {keyed: boolean}) {
    return (
      <DeckGL ref={ref} initialViewState={VIEW_STATE} width={200} height={200}>
        <InfoWidget
          mode="hover"
          getTooltip={({object}) => {
            const id = (object as {id: string} | null)?.id;
            return id !== undefined && <Counter key={keyed ? id : undefined} label={id} />;
          }}
        />
      </DeckGL>
    );
  }
  const app = renderInto(<App keyed={false} />);
  try {
    await vi.waitUntil(() => ref.current?.props.widgets?.length, {timeout: 5000});
    const widget = ref.current!.props.widgets!.find(
      w => w instanceof CoreInfoWidget
    ) as CoreInfoWidget;
    const coordinate = [VIEW_STATE.longitude, VIEW_STATE.latitude];
    const hover = (id: string | null) =>
      act(() => widget.onHover({coordinate, object: id && {id}} as any));

    hover('a');
    await vi.waitUntil(() => counterText() === 'a:0', {timeout: 3000});
    clickCounter();
    hover('b');
    await vi.waitUntil(() => counterText() === 'b:1', {timeout: 3000});

    act(() => app.root.render(<App keyed />));
    hover('c');
    await vi.waitUntil(() => counterText() === 'c:0', {timeout: 3000});
    clickCounter();
    hover('c');
    await vi.waitUntil(() => counterText() === 'c:1', {timeout: 3000});
    hover('d');
    await vi.waitUntil(() => counterText() === 'd:0', {timeout: 3000});

    hover(null);
    await vi.waitUntil(() => !document.querySelector('.deck-widget-popup-content'), {
      timeout: 3000
    });
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('InfoWidget#getTooltip re-renders shown content from the latest props', async () => {
  const ref = createRef<Deck>();
  function App({suffix}: {suffix: string}) {
    return (
      <DeckGL ref={ref} initialViewState={VIEW_STATE} width={200} height={200}>
        <InfoWidget
          mode="click"
          getTooltip={({object}) =>
            object && <b id="info">{`${(object as {id: string}).id}${suffix}`}</b>
          }
        />
      </DeckGL>
    );
  }
  const app = renderInto(<App suffix="!" />);
  try {
    await vi.waitUntil(() => ref.current?.props.widgets?.length, {timeout: 5000});
    const widget = ref.current!.props.widgets!.find(
      w => w instanceof CoreInfoWidget
    ) as CoreInfoWidget;
    act(() =>
      widget.onClick({
        coordinate: [VIEW_STATE.longitude, VIEW_STATE.latitude],
        object: {id: 'a'}
      } as any)
    );
    const text = () => document.querySelector('#info')?.textContent;
    await vi.waitUntil(() => text() === 'a!', {timeout: 3000});

    act(() => app.root.render(<App suffix="?" />));
    await vi.waitUntil(() => text() === 'a?', {timeout: 3000});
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

test('DeckGL#getTooltip renders React content in the default tooltip', async () => {
  const ref = createRef<Deck>();
  let mounts = 0;
  function Card({label}: {label: string}) {
    useEffect(() => void mounts++, []);
    return <b id="deck-tip">{label}</b>;
  }
  const app = renderInto(
    <AppContext.Provider value="ctx">
      <DeckGL
        ref={ref}
        initialViewState={VIEW_STATE}
        width={200}
        height={200}
        getTooltip={({object, x}) =>
          object && {
            element: (
              <Card
                key={(object as {id: string}).id}
                label={`${(object as {id: string}).id}:${x}`}
              />
            ),
            className: 'card'
          }
        }
      />
    </AppContext.Provider>
  );
  try {
    await vi.waitUntil(() => ref.current?.isInitialized, {timeout: 5000});
    const tooltip = ref
      .current!.widgetManager!.getWidgets()
      .find(w => w.id === 'default-tooltip') as any;
    const hover = (object: unknown, x: number) => act(() => tooltip.onHover({object, x, y: 0}));
    const a = {id: 'a'};
    hover(a, 1);
    const text = () => document.querySelector('#deck-tip')?.textContent;
    await vi.waitUntil(() => text() === 'a:1', {timeout: 3000});
    expect(document.querySelector('#deck-tip')!.closest('.card')).toBeTruthy();

    hover(a, 2);
    await vi.waitUntil(() => text() === 'a:2', {timeout: 3000});
    expect(mounts, 'updated in place for the same object').toBe(1);

    hover({id: 'b'}, 3);
    await vi.waitUntil(() => text() === 'b:3', {timeout: 3000});
    expect(mounts, 'a key resets the tree for another object').toBe(2);

    hover(null, 4);
    await vi.waitUntil(() => !document.querySelector('#deck-tip'), {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('DeckGL#getTooltip refreshes a shown tooltip from new props', async () => {
  const ref = createRef<Deck>();
  function App({label}: {label: string}) {
    return (
      <DeckGL
        ref={ref}
        initialViewState={VIEW_STATE}
        width={200}
        height={200}
        getTooltip={({object}) => (object && label ? <b id="deck-tip">{label}</b> : null)}
      />
    );
  }
  const app = renderInto(<App label="first" />);
  try {
    await vi.waitUntil(() => ref.current?.isInitialized, {timeout: 5000});
    const tooltip = ref
      .current!.widgetManager!.getWidgets()
      .find(w => w.id === 'default-tooltip') as any;
    // Once a frame is drawn, so the camera settling does not hide the tooltip
    await vi.waitUntil(() => tooltip.lastViewport, {timeout: 3000});
    await new Promise(resolve => requestAnimationFrame(resolve));
    act(() => tooltip.onHover({object: {id: 'a'}, x: 0, y: 0}));
    const text = () => document.querySelector('#deck-tip')?.textContent;
    await vi.waitUntil(() => text() === 'first', {timeout: 3000});
    expect(tooltip.isVisible).toBe(true);

    // Without another hover
    act(() => app.root.render(<App label="second" />));
    await vi.waitUntil(() => text() === 'second', {timeout: 3000});

    // A new callback that hides the tooltip
    act(() => app.root.render(<App label="" />));
    await vi.waitUntil(() => !document.querySelector('#deck-tip'), {timeout: 3000});
    expect(tooltip.isVisible).toBe(false);
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('InfoWidget#getTooltip unmounts shown React content when the widget is replaced', async () => {
  const ref = createRef<Deck>();
  let unmounted = 0;
  function Card() {
    useEffect(() => () => void unmounted++, []);
    return <b>card</b>;
  }
  function App({id}: {id: string}) {
    return (
      <DeckGL ref={ref} initialViewState={VIEW_STATE} width={200} height={200}>
        <InfoWidget id={id} mode="hover" getTooltip={({object}) => object != null && <Card />} />
      </DeckGL>
    );
  }
  const app = renderInto(<App id="first" />);
  try {
    await vi.waitUntil(() => ref.current?.props.widgets?.length, {timeout: 5000});
    const widget = ref.current!.props.widgets!.find(
      w => w instanceof CoreInfoWidget
    ) as CoreInfoWidget;
    const coordinate = [VIEW_STATE.longitude, VIEW_STATE.latitude];
    act(() => widget.onHover({coordinate, object: {id: 'a'}} as any));
    await vi.waitUntil(() => document.querySelector('.deck-widget-popup-content b'), {
      timeout: 3000
    });

    act(() => app.root.render(<App id="second" />));
    await vi.waitUntil(() => unmounted === 1, {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('InfoWidget#getTooltip unmounts shown React content when getTooltip is removed', async () => {
  const ref = createRef<Deck>();
  let unmounted = 0;
  function Card() {
    useEffect(() => () => void unmounted++, []);
    return <b>card</b>;
  }
  function App({withTooltip}: {withTooltip: boolean}) {
    return (
      <DeckGL ref={ref} initialViewState={VIEW_STATE} width={200} height={200}>
        <InfoWidget mode="click" getTooltip={withTooltip ? () => <Card /> : undefined} />
      </DeckGL>
    );
  }
  const app = renderInto(<App withTooltip />);
  try {
    await vi.waitUntil(() => ref.current?.props.widgets?.length, {timeout: 5000});
    const widget = ref.current!.props.widgets!.find(
      w => w instanceof CoreInfoWidget
    ) as CoreInfoWidget;
    act(() =>
      widget.onClick({coordinate: [VIEW_STATE.longitude, VIEW_STATE.latitude], object: {}} as any)
    );
    await vi.waitUntil(
      () => document.querySelector('.deck-widget-popup-content')?.textContent === 'card',
      {
        timeout: 3000
      }
    );

    act(() => app.root.render(<App withTooltip={false} />));
    await vi.waitUntil(() => unmounted === 1, {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('InfoWidget#getTooltip renders a string in element through React', async () => {
  const ref = createRef<Deck>();
  const app = renderInto(
    <DeckGL ref={ref} initialViewState={VIEW_STATE} width={200} height={200}>
      <InfoWidget mode="click" getTooltip={({object}) => object && {element: 'Details'}} />
    </DeckGL>
  );
  try {
    await vi.waitUntil(() => ref.current?.props.widgets?.length, {timeout: 5000});
    const widget = ref.current!.props.widgets!.find(
      w => w instanceof CoreInfoWidget
    ) as CoreInfoWidget;
    const click = (object: unknown) =>
      act(() =>
        widget.onClick({coordinate: [VIEW_STATE.longitude, VIEW_STATE.latitude], object} as any)
      );
    const popupText = () => document.querySelector('.deck-widget-popup-content')?.textContent;
    click({id: 'a'});
    await vi.waitUntil(() => popupText() === 'Details', {timeout: 3000});
    click(null);
    await vi.waitUntil(() => !document.querySelector('.deck-widget-popup-content'), {
      timeout: 3000
    });
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('InfoWidget#getTooltip takes false in element as no element', async () => {
  const ref = createRef<Deck>();
  const app = renderInto(
    <DeckGL ref={ref} initialViewState={VIEW_STATE} width={200} height={200}>
      <InfoWidget
        mode="click"
        getTooltip={({object}) =>
          object && {text: 'Plain', element: (object as {card: boolean}).card && <b>Card</b>}
        }
      />
    </DeckGL>
  );
  try {
    await vi.waitUntil(() => ref.current?.props.widgets?.length, {timeout: 5000});
    const widget = ref.current!.props.widgets!.find(
      w => w instanceof CoreInfoWidget
    ) as CoreInfoWidget;
    const click = (object: unknown) =>
      act(() =>
        widget.onClick({coordinate: [VIEW_STATE.longitude, VIEW_STATE.latitude], object} as any)
      );
    const popupText = () => document.querySelector('.deck-widget-popup-content')?.textContent;
    click({card: false});
    await vi.waitUntil(() => popupText() === 'Plain', {timeout: 3000});
    click({card: true});
    await vi.waitUntil(() => popupText()?.includes('Card'), {timeout: 3000});
    click({card: false});
    await vi.waitUntil(() => popupText() === 'Plain', {timeout: 3000});
    click(null);
    await vi.waitUntil(() => !document.querySelector('.deck-widget-popup-content'), {
      timeout: 3000
    });
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

test('useReactTooltip unmounts shown content when its reset key changes', async () => {
  let getTooltip!: (info: {object?: unknown}) => unknown;
  let unmounted = 0;
  function Card() {
    useEffect(() => () => void unmounted++, []);
    return <b>card</b>;
  }
  function Host({resetKey}: {resetKey: number}) {
    getTooltip = useReactTooltip(({object}) => object && <Card />, resetKey)!;
    return null;
  }
  const app = renderInto(<Host resetKey={1} />);
  try {
    const {element} = getTooltip({object: {id: 'a'}}) as {element: HTMLElement};
    await vi.waitUntil(() => element.textContent === 'card', {timeout: 3000});

    act(() => app.root.render(<Host resetKey={1} />));
    expect(unmounted).toBe(0);
    act(() => app.root.render(<Host resetKey={2} />));
    await vi.waitUntil(() => unmounted === 1, {timeout: 3000});
  } finally {
    act(() => app.root.unmount());
    app.container.remove();
  }
});

/** A data URL icon for widgets that require one. */
const ICON = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';

/**
 * Each widget component with tooltip props beyond `CompassWidget`, those props, and the other props
 * the widget needs to render. `LoadingWidget` draws nothing while no layer is loading.
 */
const TOOLTIP_WIDGETS: [string, React.ComponentType<any>, string[], object, boolean?][] = [
  ['FullscreenWidget', FullscreenWidget, ['enterTooltip', 'exitTooltip'], {}],
  ['GimbalWidget', GimbalWidget, ['tooltip'], {}],
  ['IconWidget', IconWidget, ['tooltip'], {icon: ICON}],
  ['LoadingWidget', LoadingWidget, ['tooltip'], {}, false],
  ['ResetViewWidget', ResetViewWidget, ['tooltip'], {}],
  ['ScreenshotWidget', ScreenshotWidget, ['tooltip'], {}],
  ['SelectorWidget', SelectorWidget, ['tooltip'], {options: [{value: 'a', icon: ICON}]}],
  ['ThemeWidget', ThemeWidget, ['lightModeTooltip', 'darkModeTooltip'], {}],
  ['_TimelineWidget', TimelineWidget, ['playTooltip', 'pauseTooltip'], {}],
  ['ToggleWidget', ToggleWidget, ['tooltip', 'onTooltip'], {icon: ICON}],
  ['ZoomWidget', ZoomWidget, ['zoomInTooltip', 'zoomOutTooltip'], {}]
];

test.each(TOOLTIP_WIDGETS)(
  '%s passes React content in its tooltip props as elements',
  async (_name, Component, slots, otherProps, drawsUI = true) => {
    function Tip({slot}: {slot: string}) {
      return (
        <b>
          {slot}:{useContext(AppContext)}
        </b>
      );
    }
    const content = Object.fromEntries(slots.map(slot => [slot, <Tip key={slot} slot={slot} />]));
    const ref = createRef<Deck>();
    const app = renderInto(
      <AppContext.Provider value="ctx">
        <DeckGL ref={ref} initialViewState={VIEW_STATE} width={200} height={200}>
          <Component id="tested" {...otherProps} {...content} />
        </DeckGL>
      </AppContext.Provider>
    );
    try {
      await vi.waitUntil(() => ref.current?.props.widgets?.length, {timeout: 5000});
      const widget = ref.current!.props.widgets!.find(w => w.id === 'tested')!;
      // The widget rendered its UI, so the props it needs are there
      if (drawsUI) {
        await vi.waitUntil(() => widget.rootElement?.firstElementChild, {timeout: 3000});
      }
      for (const slot of slots) {
        const element = (widget.props as Record<string, unknown>)[slot];
        expect(element, slot).toBeInstanceOf(HTMLElement);
        await vi.waitUntil(() => (element as HTMLElement).textContent === `${slot}:ctx`, {
          timeout: 3000
        });
      }
    } finally {
      act(() => app.root.unmount());
      app.container.remove();
    }
  }
);
