// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  BASIC_MATH_FUNCTION_LIBRARY,
  compile,
  parse,
  validateExpressionAST
} from '@math.gl/sql/expressions';

/** Compiles a plot formula with no object member access and a math-only context. */
export function compilePlotEquation(source) {
  try {
    if (/\^|\*\*/.test(source)) {
      return null;
    }
    const expression = parse(source);
    validateExpressionAST(expression);
    const evaluate = compile(expression);
    const context = Object.assign(Object.create(null), BASIC_MATH_FUNCTION_LIBRARY, {
      PI: Math.PI,
      E: Math.E
    });
    return (x, y) => {
      context.x = x;
      context.y = y;
      try {
        const result = evaluate(context);
        return typeof result === 'number' ? result : NaN;
      } catch {
        return NaN;
      }
    };
  } catch {
    return null;
  }
}
