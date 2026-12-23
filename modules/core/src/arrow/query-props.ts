// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {parseSQLSelectStatement} from '@math.gl/sql/parser';
import {queryArrowSQL} from '@math.gl/sql/query';
import type {PropType} from '../lifecycle/prop-types';
import type {SQLFunctions} from '../types/layer-props';
import {unwrapLoaderArrowResult} from '../utils/loader-utils';
import {isArrowTable} from './upstream-math/is-arrow-table';

/**
 * Evaluate one aggregate projection over the published table, without changing its rows.
 * This synchronous evaluator owns SQL and numeric target validation only. The shared
 * SQL request decides whether the result still belongs to the current layer.
 * Throw before publication if any expression or target is invalid.
 */
export function evaluateQueryProps(
  input: unknown,
  queries: Record<string, string | undefined>,
  functions?: SQLFunctions,
  propTypes?: Record<string, PropType>
): Record<string, number> {
  const table = unwrapLoaderArrowResult(input);
  if (!isArrowTable(table)) throw new Error('_queryProps requires an Arrow table');

  const names = Object.keys(queries);
  const columns = names.map((name, index) => {
    if (propTypes && (propTypes[name]?.type !== 'number' || propTypes[name].async)) {
      throw new Error(`_queryProps.${name} requires a synchronous numeric prop`);
    }
    const expression = queries[name];
    if (typeof expression !== 'string' || !expression.trim()) {
      throw new Error(`_queryProps.${name} requires a SQL expression`);
    }
    return `(${expression}) AS value${index}`;
  });
  // Ensure even a single row-level expression requires aggregation, including on one-row tables.
  const sql = `SELECT COUNT(*) AS rows, ${columns.join(', ')} FROM data`;
  // The SELECT grammar supports COUNT(*) in arithmetic. Only allow the generated query shape.
  const {select, from, joins, ...clauses} = parseSQLSelectStatement(sql);
  if (
    select?.length !== names.length + 1 ||
    select.some(({alias, over}, i) => over || alias !== (i === 0 ? 'rows' : `value${i - 1}`)) ||
    from.name !== 'data' ||
    from.alias ||
    from.inputTable ||
    joins.length ||
    Object.keys(clauses).length
  ) {
    throw new Error('_queryProps requires one scalar expression per prop');
  }
  const result = queryArrowSQL(sql, new Map([['data', table]]), {functions});
  return Object.fromEntries(
    names.map((name, index) => {
      const raw = result.getChildAt(index + 1)?.get(0);
      if (typeof raw === 'bigint' && !Number.isSafeInteger(Number(raw))) {
        throw new Error(
          `_queryProps.${name} exceeds the safe integer range. Use CAST(... AS FLOAT64) to allow rounding.`
        );
      }
      const value = typeof raw === 'bigint' ? Number(raw) : raw;
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(`_queryProps.${name} must evaluate to a finite number`);
      }
      return [name, value];
    })
  );
}
