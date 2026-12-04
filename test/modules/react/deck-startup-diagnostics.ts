// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// TEMPORARY. In CI, a React test's `DeckGL` sometimes never finishes starting: the canvas exists
// but no widgets appear. This reports what Deck got to, so a failing run shows why. Remove it once
// the cause is fixed.
import {createRef} from 'react';

/** Watches one `DeckGL`'s startup during a test. */
export type DeckStartupWatch = {
  /** Props to spread on the `DeckGL`: a ref and the lifecycle callbacks. */
  deckProps: Record<string, unknown>;
  /** Returns `error` with a report of Deck's startup and the page appended. */
  explain: (error: unknown) => Promise<Error>;
  /** Removes the listeners. Call it when the test ends. */
  stop: () => void;
};

/**
 * Starts recording Deck lifecycle callbacks, console errors, unhandled rejections and lost WebGL
 * contexts for one test.
 * @returns The props to give the `DeckGL`, and functions to report and stop.
 */
export function watchDeckStartup(): DeckStartupWatch {
  const start = performance.now();
  const events: string[] = [];
  const log = (event: string) =>
    events.push(`${Math.round(performance.now() - start)}ms ${event.slice(0, 300)}`);
  const ref = createRef<any>();

  const consoleError = console.error;
  console.error = (...args: unknown[]) => {
    log(`console.error ${args.map(String).join(' ')}`);
    consoleError(...args);
  };
  const onRejection = (event: PromiseRejectionEvent) =>
    log(`unhandledrejection ${String(event.reason)}`);
  const onWindowError = (event: ErrorEvent) => log(`error ${event.message}`);
  const onContextLost = () => log('webglcontextlost');
  window.addEventListener('unhandledrejection', onRejection);
  window.addEventListener('error', onWindowError);
  document.addEventListener('webglcontextlost', onContextLost, true);

  return {
    deckProps: {
      ref,
      onDeviceInitialized: () => log('onDeviceInitialized'),
      onLoad: () => log('onLoad'),
      onError: (error: Error) => log(`onError ${error.message}`)
    },
    explain: async (error: unknown) => {
      const deck = ref.current;
      const loop = deck?.animationLoop;
      const rafFires = await new Promise<boolean>(resolve => {
        requestAnimationFrame(() => resolve(true));
        setTimeout(() => resolve(false), 1000);
      });
      const report = {
        elapsedMs: Math.round(performance.now() - start),
        events,
        deckConstructed: Boolean(deck),
        isInitialized: deck?.isInitialized,
        hasDevice: Boolean(deck?.device),
        deviceLost: deck?.device?.isLost,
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
      return new Error(`${(error as Error).message} DECK STARTUP ${JSON.stringify(report)}`);
    },
    stop: () => {
      console.error = consoleError;
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener('error', onWindowError);
      document.removeEventListener('webglcontextlost', onContextLost, true);
    }
  };
}
