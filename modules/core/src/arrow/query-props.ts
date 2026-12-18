// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {parseSQLExpression} from '@math.gl/sql/parser';
import {queryArrowSQL} from '@math.gl/sql/query';
import {unwrapLoaderArrowResult} from '../utils/loader-utils';
import {isArrowTable} from './upstream-math/is-arrow-table';

/** Evaluate all numeric overrides in one aggregate projection without modifying the input table. */
export function evaluateQueryProps(
  input: unknown,
  queries: Record<string, string | undefined>
): Record<string, number> {
  const table = unwrapLoaderArrowResult(input);
  if (!isArrowTable(table)) throw new Error('_queryProps requires an Arrow table');

  const names = Object.keys(queries);
  const columns = names.map((name, index) => {
    const expression = queries[name];
    if (typeof expression !== 'string' || !expression.trim()) {
      throw new Error(`_queryProps.${name} requires a SQL expression`);
    }
    // Parse each expression separately so it cannot add projections or clauses.
    // The standalone expression parser does not accept the COUNT(*) wildcard.
    if (!/^\s*COUNT\s*\(\s*\*\s*\)\s*$/i.test(expression)) parseSQLExpression(expression);
    return `(${expression}) AS value${index}`;
  });
  // Ensure even a single row-level expression requires aggregation, including on one-row tables.
  const result = queryArrowSQL(
    `SELECT COUNT(*) AS rows, ${columns.join(', ')} FROM data`,
    new Map([['data', table]])
  );
  return Object.fromEntries(
    names.map((name, index) => {
      const raw = result.getChildAt(index + 1)?.get(0);
      const value =
        typeof raw === 'bigint' && Number.isSafeInteger(Number(raw)) ? Number(raw) : raw;
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(`_queryProps.${name} must evaluate to a finite number`);
      }
      return [name, value];
    })
  );
}
