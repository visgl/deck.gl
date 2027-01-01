// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import deckLog from '../utils/log';
import {getLoggers} from './loggers';

/* debug utility */

let loggers: Record<string, Function> = {};

// Conditionally load default loggers in development mode
// eslint-disable-next-line
if (process.env.NODE_ENV !== 'production') {
  loggers = getLoggers(deckLog);
}

export function register(handlers: Record<string, Function>): void {
  loggers = handlers;
}

export default function debug(eventType: string, arg1?: any, arg2?: any, arg3?: any): void {
  // Layers call this several times per frame. Check for a logger first: reading the log level is slow.
  const logger = loggers[eventType];
  if (logger && deckLog.level > 0) {
    // Not using rest parameters to defeat perf hit from array construction
    logger.call(null, arg1, arg2, arg3);
  }
}
