// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// `mountReactContent`: React content in an element that React doesn't own, with bridged context.
import {test, expect, vi} from 'vitest';
import React, {act, createContext, useContext, useState, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {FiberProvider, useContextBridge} from 'its-fine';
import {mountReactContent} from '../../../modules/react/src/dom/mount-react-content';

// Required by React 19
// @ts-expect-error undefined global flag
self.IS_REACT_ACT_ENVIRONMENT = true;

const AppContext = createContext('none');

/** A counter whose state shows whether its root was remounted. */
function Counter({label}: {label: string}) {
  const [count, setCount] = useState(0);
  const app = useContext(AppContext);
  return (
    <button onClick={() => setCount(c => c + 1)}>
      {label}:{app}:{count}
    </button>
  );
}

/** Passes context through unchanged; stands in for the bridge. */
const NoBridge = ({children}: {children?: ReactNode}) => <>{children}</>;

/**
 * Creates an element in the page. Test files share one page, so callers remove it in `finally`.
 * @returns The element.
 */
function createTarget(): HTMLDivElement {
  const target = document.createElement('div');
  document.body.append(target);
  return target;
}

test('mountReactContent#renders, bridges context, updates and unmounts', async () => {
  const target = createTarget();
  const container = createTarget();
  let root: Root | null = null;
  let mounted: ReturnType<typeof mountReactContent> | null = null;

  function Capture() {
    const Bridge = useContextBridge();
    if (!mounted) {
      mounted = mountReactContent(target, <Counter label="a" />, Bridge);
    }
    return null;
  }
  try {
    root = createRoot(container);
    act(() =>
      root!.render(
        <FiberProvider>
          <AppContext.Provider value="ctx">
            <Capture />
          </AppContext.Provider>
        </FiberProvider>
      )
    );
    await vi.waitUntil(() => target.textContent === 'a:ctx:0');

    act(() => target.querySelector('button')!.click());
    await vi.waitUntil(() => target.textContent === 'a:ctx:1');
    // An update keeps the content's state
    act(() => mounted!.update(<Counter label="a" />));
    await vi.waitUntil(() => target.textContent === 'a:ctx:1');

    // Unmounting twice is safe
    mounted!.unmount();
    mounted!.unmount();
    await vi.waitUntil(() => target.textContent === '');
  } finally {
    act(() => root?.unmount());
    target.remove();
    container.remove();
  }
});

test('mountReactContent#a new mount of an element survives the previous deferred unmount', async () => {
  // As a Strict Mode effect replay does: unmount, then mount the same element again at once
  const target = createTarget();
  const consoleError = vi.spyOn(console, 'error');
  try {
    const first = mountReactContent(target, <i>first</i>, NoBridge);
    await vi.waitUntil(() => target.textContent === 'first');
    first.unmount();
    const second = mountReactContent(target, <i>second</i>, NoBridge);
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(target.textContent, 'the pending unmount does not clear the new content').toBe('second');
    expect(
      consoleError.mock.calls.some(args => String(args[0]).includes('createRoot')),
      'one root per element'
    ).toBe(false);
    second.unmount();
    await vi.waitUntil(() => target.textContent === '');
  } finally {
    consoleError.mockRestore();
    target.remove();
  }
});

test('mountReactContent#a new key takes over a pending root with a fresh tree', async () => {
  const target = createTarget();
  try {
    let first: ReturnType<typeof mountReactContent> | null = null;
    act(() => {
      first = mountReactContent(target, <Counter label="a" />, NoBridge, undefined, 'first');
    });
    act(() => target.querySelector('button')!.click());
    await vi.waitUntil(() => target.textContent === 'a:none:1');

    // Mounted again before the deferred unmount has run, as when another component takes over
    let second: ReturnType<typeof mountReactContent> | null = null;
    act(() => {
      first!.unmount();
      second = mountReactContent(target, <Counter label="a" />, NoBridge, undefined, 'second');
    });
    await vi.waitUntil(() => target.textContent?.startsWith('a:'));
    expect(target.textContent, 'state does not carry over').toBe('a:none:0');
    act(() => second!.unmount());
    await vi.waitUntil(() => target.textContent === '');
  } finally {
    target.remove();
  }
});

test('mountReactContent#hands a render error to onError', async () => {
  function Broken(): ReactNode {
    throw new Error('broken content');
  }
  const target = createTarget();
  const errors: unknown[] = [];
  // React logs caught errors; keep the test output readable
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    let mounted: ReturnType<typeof mountReactContent> | null = null;
    act(() => {
      mounted = mountReactContent(target, <Broken />, NoBridge, error => errors.push(error));
    });
    await vi.waitUntil(() => errors.length > 0);
    expect((errors[0] as Error).message).toBe('broken content');
    act(() => mounted!.unmount());
  } finally {
    consoleError.mockRestore();
    target.remove();
  }
});
