// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {parseExpressionString as parseAccessor} from '@math.gl/sql/expressions';

/** Compiles a JSON accessor. Function calls in the expression are rejected. */
export function parseExpressionString(
  propValue: string,
  _configuration?
): (row: Record<string, unknown>) => unknown {
  return parseAccessor(propValue);
}
