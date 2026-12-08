// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// A context above `DeckGL` can change with no other change to `DeckGL`, when its provider updates
// its own state. The reconciler root renders its tree again, so the tree's consumers see the value.
import {act, render} from '@testing-library/react';
import {createContext, useContext, useState, type ReactNode} from 'react';
import {describe, expect, it} from 'vitest';
import {FiberProvider} from 'its-fine';
import {createDeckGL, useRootContextBridge} from '@deck.gl/react/dom/components';

/** An overlay that holds no resources. */
class FakeOverlay {
  /** Does nothing: the fake reads no props. */
  setProps() {}

  /** Does nothing: the fake holds no resources. */
  finalize() {}
}

/** A root backed by a `FakeOverlay`. */
const MapDeckGL = createDeckGL<object, FakeOverlay>({
  createExternalOverlay: () => new FakeOverlay()
});

/** The app's theme. */
const ThemeContext = createContext('light');

/** Sets the theme of the mounted `ThemeProvider`. */
let setTheme: (theme: string) => void = () => {};

/** Provides a theme from its own state, so a theme change does not re-render its children. */
function ThemeProvider({children}: {children: ReactNode}) {
  const [theme, setThemeState] = useState('light');
  setTheme = setThemeState;
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

describe('context above DeckGL', () => {
  it('reaches children of DeckGL when only the context value changes', () => {
    /** The theme on each render of the probe. */
    const seen: string[] = [];
    /** Reads the theme inside the reconciler root. */
    function Probe() {
      seen.push(useContext(ThemeContext));
      return null;
    }
    /** The app's tree, created once: a theme change gives `DeckGL` no new props or children. */
    const tree = (
      <ThemeProvider>
        <MapDeckGL>
          <Probe />
        </MapDeckGL>
      </ThemeProvider>
    );

    const app = render(tree);
    expect(seen.at(-1)).toBe('light');

    act(() => setTheme('dark'));
    expect(seen.at(-1)).toBe('dark');
    app.unmount();
  });

  it('keeps the bridged values while no context value changes', () => {
    /** The bridged values on each render of the probe. */
    const seen: (readonly unknown[])[] = [];
    /** Reads the bridged values, as `DeckGL` does. */
    function Probe() {
      seen.push(useRootContextBridge().contextValues);
      return null;
    }
    /** A new tree on each call, so the probe renders again even when the theme is the same. */
    const tree = (theme: string) => (
      <ThemeContext.Provider value={theme}>
        <FiberProvider>
          <Probe />
        </FiberProvider>
      </ThemeContext.Provider>
    );

    const app = render(tree('light'));
    /** Renders of the probe so far. */
    const renders = seen.length;
    app.rerender(tree('light'));
    expect(seen.length, 'the probe rendered again').toBeGreaterThan(renders);
    expect(seen.at(-1), 'the same array, so the root does not render its tree').toBe(seen[0]);

    app.rerender(tree('dark'));
    expect(seen.at(-1)).toEqual(['dark']);
    expect(seen.at(-1), 'a new array, so the root renders its tree').not.toBe(seen[0]);
    app.unmount();
  });
});
