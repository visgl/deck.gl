// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// A render that changes DeckGL's props and its JSX children reaches deck.gl in one commit, so
// deck.gl never draws a frame with the new camera and the old layers. Effects inside DeckGL keep
// their timing, and Suspense and transitions inside DeckGL keep working.

import {Deck, OrthographicView, Widget, type Layer, type WidgetPlacement} from '@deck.gl/core';
import {
  act,
  createContext,
  Suspense,
  startTransition,
  useContext,
  useEffect,
  useState,
  useTransition,
  type ReactNode
} from 'react';
import {flushSync} from 'react-dom';
import {createRoot, type Root} from 'react-dom/client';
import {expect, test} from 'vitest';

import {DeckGL} from '@deck.gl/react/dom/index';
import {ScatterplotLayer} from '@deck.gl/react/layers';

const webglTest = navigator.userAgent.includes('jsdom') ? test.skip : test;

const VIEW = new OrthographicView({id: 'ortho'});
const DATA = [[0, 0]];
const getPosition = (d: number[]) => d as [number, number];

async function waitFor(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 120 && !condition(); frame++) {
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  expect(condition()).toBe(true);
}

/** Renders into a sized container; `deck` is the Deck that DeckGL creates. */
function mount() {
  const container = document.createElement('div');
  Object.assign(container.style, {height: '200px', position: 'relative', width: '300px'});
  document.body.append(container);
  const reactRoot: Root = createRoot(container);
  let deck: Deck | null = null;
  const onDeckChange = (instance: unknown) => {
    deck = instance as Deck | null;
  };
  return {
    get deck() {
      return deck;
    },
    /** A DeckGL with the given children, and its instance in `deck`. */
    tree(props: {x?: number; children?: ReactNode; onAfterRender?: () => void}) {
      return (
        <DeckGL
          views={VIEW}
          viewState={{target: [props.x ?? 0, 0, 0], zoom: 0}}
          onDeckChange={onDeckChange}
          onAfterRender={props.onAfterRender}
        >
          {props.children}
        </DeckGL>
      );
    },
    reactRoot,
    unmount() {
      act(() => reactRoot.unmount());
      container.remove();
    }
  };
}

/** The id and `radiusScale` of each layer deck.gl has, in order. */
function layersOf(deck: Deck | null): string[] {
  return ((deck?.props.layers ?? []) as Layer[]).map(
    layer => `${layer.id}:${(layer.props as {radiusScale?: number}).radiusScale}`
  );
}

/** Runs `fn` as a render outside `act`, as an app's animation loop does. */
function outsideAct(fn: () => void) {
  const env = globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean};
  const previous = env.IS_REACT_ACT_ENVIRONMENT;
  env.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    fn();
  } finally {
    env.IS_REACT_ACT_ENVIRONMENT = previous;
  }
}

webglTest('deck.gl draws each camera with the JSX layers rendered for it', async () => {
  const test = mount();
  /** The camera's x and the layer's `radiusScale` in each frame deck.gl drew. */
  const drawn: [number, number][] = [];
  const onAfterRender = () => {
    const deck = test.deck;
    if (!deck) {
      return;
    }
    const x = (deck.props.viewState as {target: number[]}).target[0];
    const layer = (deck.props.layers as Layer[])[0];
    drawn.push([x, (layer.props as {radiusScale: number}).radiusScale]);
  };
  const frame = (x: number) =>
    test.tree({
      x,
      onAfterRender,
      children: (
        <ScatterplotLayer id="points" data={DATA} getPosition={getPosition} radiusScale={x} />
      )
    });
  try {
    await act(async () => test.reactRoot.render(frame(1)));
    await waitFor(() => Boolean(test.deck?.isInitialized));

    // An animation loop renders a new camera and layer on every frame, as a replay does.
    for (let x = 2; x < 32; x++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      outsideAct(() => flushSync(() => test.reactRoot.render(frame(x))));
    }
    await waitFor(() => drawn.some(([x]) => x === 31));

    expect(drawn.length).toBeGreaterThan(10);
    expect(
      drawn.filter(([x, scale]) => x !== scale),
      'frames that drew a camera with another frame’s layer'
    ).toEqual([]);
  } finally {
    test.unmount();
  }
});

webglTest(
  'a memoized child that reads context is drawn with the camera rendered with it',
  async () => {
    const test = mount();
    const Scale = createContext(1);
    /** Reads the scale from context, so the same element draws a new layer when it changes. */
    function ContextLayer() {
      const scale = useContext(Scale);
      return (
        <ScatterplotLayer id="points" data={DATA} getPosition={getPosition} radiusScale={scale} />
      );
    }
    // The same element on every render: only the context tells it to draw something new.
    const children = <ContextLayer />;
    const drawn: [number, number][] = [];
    const onAfterRender = () => {
      const deck = test.deck;
      if (!deck) {
        return;
      }
      const x = (deck.props.viewState as {target: number[]}).target[0];
      const layer = (deck.props.layers as Layer[])[0];
      drawn.push([x, (layer.props as {radiusScale: number}).radiusScale]);
    };
    const frame = (x: number) => (
      <Scale.Provider value={x}>{test.tree({x, onAfterRender, children})}</Scale.Provider>
    );
    try {
      await act(async () => test.reactRoot.render(frame(1)));
      await waitFor(() => Boolean(test.deck?.isInitialized));

      for (let x = 2; x < 32; x++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        outsideAct(() => flushSync(() => test.reactRoot.render(frame(x))));
      }
      await waitFor(() => drawn.some(([x]) => x === 31));

      expect(
        drawn.filter(([x, scale]) => x !== scale),
        'frames that drew a camera with another frame’s layer'
      ).toEqual([]);
    } finally {
      test.unmount();
    }
  }
);

webglTest('a widget moved from JSX into the widgets prop stays mounted', async () => {
  const test = mount();
  const calls: string[] = [];
  class CountingWidget extends Widget {
    className = 'counting-widget';
    placement: WidgetPlacement = 'top-left';
    onAdd(): void {
      calls.push('add');
    }
    onRemove(): void {
      calls.push('remove');
    }
    onRenderHTML(): void {}
  }
  const widget = new CountingWidget({id: 'counting'});
  const layer = <ScatterplotLayer id="points" data={DATA} getPosition={getPosition} />;
  try {
    await act(async () =>
      test.reactRoot.render(
        test.tree({
          children: (
            <>
              {layer}
              <deckWidget widget={widget} />
            </>
          )
        })
      )
    );
    await waitFor(() => calls.includes('add'));

    // The layer stays a JSX child, so the new props wait for the children's commit.
    await act(async () =>
      test.reactRoot.render(
        <DeckGL
          views={VIEW}
          viewState={{target: [0, 0, 0], zoom: 0}}
          widgets={[widget]}
          onDeckChange={() => {}}
        >
          {layer}
        </DeckGL>
      )
    );
    for (let frame = 0; frame < 5; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }

    expect(calls).toEqual(['add']);
  } finally {
    test.unmount();
  }
});

webglTest('unmounting before the children commit does not apply their props', async () => {
  const container = document.createElement('div');
  Object.assign(container.style, {height: '200px', position: 'relative', width: '300px'});
  document.body.append(container);
  const reactRoot = createRoot(container);
  /** Each instance `onDeckChange` received, in order. */
  const instances: (Deck | null)[] = [];
  const tree = (x: number) => (
    <DeckGL
      views={VIEW}
      viewState={{target: [x, 0, 0], zoom: 0}}
      onDeckChange={instance => instances.push(instance as Deck | null)}
    >
      <ScatterplotLayer id="points" data={DATA} getPosition={getPosition} radiusScale={x} />
    </DeckGL>
  );
  await act(async () => reactRoot.render(tree(1)));
  await waitFor(() => Boolean(instances.at(-1)?.isInitialized));

  // New props and children, then an unmount in the same task, before the children commit.
  outsideAct(() => {
    flushSync(() => reactRoot.render(tree(2)));
    flushSync(() => reactRoot.unmount());
  });
  await new Promise(resolve => setTimeout(resolve, 50));
  container.remove();

  expect(instances.at(-1), 'the last notification is the teardown').toBeNull();
  expect(instances.filter(Boolean), 'one instance, reported once').toHaveLength(1);
});

webglTest('effects inside DeckGL run after the app’s render, as React schedules them', async () => {
  const test = mount();
  const log: string[] = [];
  function Child({x}: {x: number}) {
    useEffect(() => {
      log.push(`effect ${x}`);
    }, [x]);
    return <ScatterplotLayer id="points" data={DATA} getPosition={getPosition} radiusScale={x} />;
  }
  try {
    await act(async () => test.reactRoot.render(test.tree({x: 1, children: <Child x={1} />})));
    await waitFor(() => Boolean(test.deck?.isInitialized));
    log.length = 0;

    outsideAct(() =>
      flushSync(() => test.reactRoot.render(test.tree({x: 2, children: <Child x={2} />})))
    );
    expect(log, 'no effect runs inside the app’s render').toEqual([]);

    await waitFor(() => log.includes('effect 2'));
    expect(layersOf(test.deck)).toEqual(['points:2']);
    expect(test.deck!.props.viewState).toEqual({target: [2, 0, 0], zoom: 0});
  } finally {
    test.unmount();
  }
});

webglTest('a layer that suspends inside DeckGL shows its fallback, then itself', async () => {
  const test = mount();
  let resume!: () => void;
  const pending = new Promise<void>(resolve => {
    resume = resolve;
  });
  let suspended = false;

  function Content() {
    if (suspended) {
      throw pending;
    }
    return <ScatterplotLayer id="content" data={DATA} getPosition={getPosition} radiusScale={1} />;
  }
  const frame = (x: number) =>
    test.tree({
      x,
      children: (
        <Suspense
          fallback={
            <ScatterplotLayer id="fallback" data={DATA} getPosition={getPosition} radiusScale={0} />
          }
        >
          <Content />
        </Suspense>
      )
    });

  try {
    await act(async () => test.reactRoot.render(frame(1)));
    await waitFor(() => Boolean(test.deck?.isInitialized));
    expect(layersOf(test.deck)).toEqual(['content:1']);

    suspended = true;
    await act(async () => test.reactRoot.render(frame(2)));
    expect(layersOf(test.deck), 'only the fallback is shown').toEqual(['fallback:0']);

    suspended = false;
    await act(async () => {
      resume();
      await pending;
    });
    expect(layersOf(test.deck), 'the content is back once it resolves').toEqual(['content:1']);
  } finally {
    test.unmount();
  }
});

webglTest('a transition in the app reaches deck.gl when it commits', async () => {
  const test = mount();
  let setScale!: (scale: number) => void;

  function App() {
    const [scale, set] = useState(1);
    setScale = set;
    return test.tree({
      children: (
        <ScatterplotLayer id="points" data={DATA} getPosition={getPosition} radiusScale={scale} />
      )
    });
  }

  try {
    await act(async () => test.reactRoot.render(<App />));
    await waitFor(() => Boolean(test.deck?.isInitialized));
    expect(layersOf(test.deck)).toEqual(['points:1']);

    await act(async () => startTransition(() => setScale(5)));
    expect(layersOf(test.deck)).toEqual(['points:5']);
  } finally {
    test.unmount();
  }
});

webglTest('a transition inside DeckGL keeps its layers until the new ones are ready', async () => {
  const test = mount();
  let resume!: () => void;
  const pending = new Promise<void>(resolve => {
    resume = resolve;
  });
  let ready = false;
  let showNext!: () => void;

  function Next() {
    if (!ready) {
      throw pending;
    }
    return <ScatterplotLayer id="next" data={DATA} getPosition={getPosition} radiusScale={2} />;
  }
  function Layers() {
    const [next, setNext] = useState(false);
    const [, start] = useTransition();
    showNext = () => start(() => setNext(true));
    return next ? (
      <Next />
    ) : (
      <ScatterplotLayer id="current" data={DATA} getPosition={getPosition} radiusScale={1} />
    );
  }
  const frame = () =>
    test.tree({
      children: (
        <Suspense
          fallback={
            <ScatterplotLayer id="fallback" data={DATA} getPosition={getPosition} radiusScale={0} />
          }
        >
          <Layers />
        </Suspense>
      )
    });

  try {
    await act(async () => test.reactRoot.render(frame()));
    await waitFor(() => Boolean(test.deck?.isInitialized));
    expect(layersOf(test.deck)).toEqual(['current:1']);

    await act(async () => showNext());
    expect(layersOf(test.deck), 'the current layers stay, with no fallback').toEqual(['current:1']);

    ready = true;
    await act(async () => {
      resume();
      await pending;
    });
    expect(layersOf(test.deck), 'the new layers once they are ready').toEqual(['next:2']);
  } finally {
    test.unmount();
  }
});
