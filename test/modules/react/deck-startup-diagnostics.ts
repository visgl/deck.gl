// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// TEMPORARY. In CI, a React test's `DeckGL` sometimes never finishes starting: the canvas exists
// but no widgets appear. This reports what Deck got to, so a failing run shows why. Remove it once
// the cause is fixed.
import {createRef} from 'react';
import {onTestFinished} from 'vitest';

/** Watches one `DeckGL`'s startup during a test. */
export type DeckStartupWatch = {
  /** Props to spread on the `DeckGL`: a ref and the lifecycle callbacks. */
  deckProps: Record<string, unknown>;
  /** Returns `error` with a report of Deck's startup and the page appended. */
  explain: (error: unknown) => Promise<Error>;
  /** Removes the listeners. Runs on its own when the test ends. */
  stop: () => void;
};

/**
 * Starts recording Deck lifecycle callbacks, console errors, unhandled rejections and lost WebGL
 * contexts for one test. The listeners are removed when the test ends, even if it throws.
 * @returns The props to give the `DeckGL`, and functions to report and stop.
 */
export function watchDeckStartup(): DeckStartupWatch {
  /** When the watch started, for the times in the report. */
  const start = performance.now();
  /** What happened so far, each with its time since `start`. */
  const events: string[] = [];
  /** Records an event, cut to 300 characters. */
  const log = (event: string) =>
    events.push(`${Math.round(performance.now() - start)}ms ${event.slice(0, 300)}`);
  /** Receives the `Deck`. */
  const ref = createRef<any>();

  /** The `console.error` to restore. */
  const consoleError = console.error;
  console.error = (...args: unknown[]) => {
    log(`console.error ${args.map(String).join(' ')}`);
    consoleError(...args);
  };
  /** Records an unhandled promise rejection. */
  const onRejection = (event: PromiseRejectionEvent) =>
    log(`unhandledrejection ${String(event.reason)}`);
  /** Records an uncaught error. */
  const onWindowError = (event: ErrorEvent) => log(`error ${event.message}`);
  /** Records a lost WebGL context. */
  const onContextLost = () => log('webglcontextlost');
  window.addEventListener('unhandledrejection', onRejection);
  window.addEventListener('error', onWindowError);
  document.addEventListener('webglcontextlost', onContextLost, true);

  /** Restores `console.error` and removes the listeners. Safe to call more than once. */
  const stop = () => {
    console.error = consoleError;
    window.removeEventListener('unhandledrejection', onRejection);
    window.removeEventListener('error', onWindowError);
    document.removeEventListener('webglcontextlost', onContextLost, true);
  };
  onTestFinished(stop);

  return {
    deckProps: {
      ref,
      onDeviceInitialized: () => log('onDeviceInitialized'),
      onLoad: () => log('onLoad'),
      onError: (error: Error) => {
        log(`onError ${error.message}`);
        // Passing `onError` replaces Deck's default, which logs the error
        consoleError(error);
      }
    },
    explain: async (error: unknown) => {
      /** The `Deck`, if `DeckGL` created one. */
      const deck = ref.current;
      /** The `Deck`'s animation loop. */
      const loop = deck?.animationLoop;
      /** Whether the page still runs animation frames. */
      const rafFires = await new Promise<boolean>(resolve => {
        requestAnimationFrame(() => resolve(true));
        setTimeout(() => resolve(false), 1000);
      });
      /** What `Deck` got to, and the state of the page. */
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
    stop
  };
}
