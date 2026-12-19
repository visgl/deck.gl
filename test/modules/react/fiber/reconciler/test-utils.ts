// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors
// Copyright (c) Deckgl Fiber Renderer contributors

import type {Layer, View} from '@deck.gl/core';
import {log} from '@deck.gl/core';
import {vi} from 'vitest';

import type {Instance} from '@deck.gl/react/reconciler/types';

/**
 * Creates a mock Instance wrapper
 */
export function createMockInstance(node: Layer | View, children: Instance[] = []): Instance {
  return {children, node};
}

/**
 * Sets up console spies for warning/error detection
 */
export function setupLogSpy() {
  // probe.gl log methods return the function that prints, so the mocks return a no-op.
  const errorSpy = vi.spyOn(log, 'error').mockReturnValue(() => {});
  const warnSpy = vi.spyOn(log, 'warn').mockReturnValue(() => {});

  return {errorSpy, warnSpy};
}
