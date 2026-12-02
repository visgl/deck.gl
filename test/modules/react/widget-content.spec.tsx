// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// React content in widgets: `createWidgetComponent(Class, {render})` and React elements in
// widget content props.
import {test, expect, vi} from 'vitest';
import React, {act, createContext, useContext, useState} from 'react';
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

/** A framework-neutral widget with logic and no UI of its own. */
class CounterWidget extends Widget<CounterWidgetProps> {
  static defaultProps: Required<CounterWidgetProps> = {
    ...Widget.defaultProps,
    id: 'counter',
    step: 1
  };
  className = 'deck-widget-counter';
  placement: WidgetPlacement = 'top-right';
  total = 0;
  increment() {
    this.total += this.props.step;
    return this.total;
  }
  onRenderHTML() {}
}

function CounterUI({widget}: {widget: CounterWidget}) {
  const [total, setTotal] = useState(0);
  const app = useContext(AppContext);
  return (
    <button
      id="counter-ui"
      style={{pointerEvents: 'auto'}}
      onClick={() => setTotal(widget.increment())}
    >
      {app}:{total}
    </button>
  );
}

const Counter = createWidgetComponent(CounterWidget, {
  render: ({widget}) => <CounterUI widget={widget} />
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
  function App({step}: {step: number}) {
    return (
      <AppContext.Provider value="app">
        <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
          <Counter id="counter" step={step} />
        </DeckGL>
      </AppContext.Provider>
    );
  }
  const app = renderInto(<App step={1} />);
  const button = () => document.querySelector<HTMLButtonElement>('#counter-ui');
  await vi.waitUntil(() => button()?.textContent === 'app:0', {timeout: 5000});

  const root = button()!.parentElement!;
  expect(root.classList.contains('deck-widget'), 'the root the base class creates').toBe(true);
  expect(root.classList.contains('deck-widget-counter')).toBe(true);
  expect(root.closest('.deck-widget-container'), 'in the shared widget container').toBeTruthy();

  act(() => button()!.click());
  await vi.waitUntil(() => button()?.textContent === 'app:1');
  // New props reach the live widget, and the UI keeps its state
  act(() => app.root.render(<App step={5} />));
  act(() => button()!.click());
  await vi.waitUntil(() => button()?.textContent === 'app:6');

  act(() => app.root.unmount());
  await vi.waitUntil(() => !button());
  app.container.remove();
});

test('CompassWidget#tooltip renders a React element', async () => {
  const app = renderInto(
    <AppContext.Provider value="ctx">
      <DeckGL initialViewState={VIEW_STATE} width={200} height={200}>
        <CompassWidget tooltip={<Tip />} />
      </DeckGL>
    </AppContext.Provider>
  );
  function Tip() {
    return <b id="tip">north:{useContext(AppContext)}</b>;
  }
  const trigger = () => document.querySelector('.deck-widget-compass .deck-widget-tooltip-trigger');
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

  act(() => app.root.unmount());
  app.container.remove();
});
