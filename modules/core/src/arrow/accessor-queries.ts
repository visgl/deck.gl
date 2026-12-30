// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  Field,
  FixedSizeList,
  Float64,
  Schema,
  Table,
  Uint8,
  vectorFromArray,
  type RecordBatch,
  type Vector
} from 'apache-arrow';
import {compileArrowScale, compileArrowScales} from '@math.gl/sql/scales';
import {SQRT} from '@math.gl/sql/math-functions';
import {parseSQLScaleAST} from '@math.gl/sql/parser';
import type {ResolvedScale} from '@math.gl/core/color';
import type {SQLFunctions, SQLParser} from '../types/layer-props';
import {evaluateColumnExpression} from './column-constructors';
import {unwrapLoaderArrowResult} from '../utils/loader-utils';
import {isArrowTable} from './upstream-math/is-arrow-table';
import {sqlParser} from './upstream-math/sql-parser';
import {deepEqual} from '../utils/deep-equal';

/** SQL scale functions exposed by the math.gl parser. */
const SCALE_FUNCTIONS = new Set([
  'SCALE_LINEAR',
  'SCALE_SQRT',
  'SCALE_LOG',
  'SCALE_POWER',
  'SCALE_SYMLOG',
  'SCALE_CYCLIC',
  'SCALE_THRESHOLD',
  'SCALE_COLOR',
  'SCALE_DIVERGING',
  'SCALE_ORDINAL',
  'SCALE_QUANTILE',
  'SCALE_QUANTIZE'
]);

/**
 * Evaluates row-preserving expressions and returns their resolved scale metadata. Columns of
 * `previous` are kept when their expression and rows are unchanged, so their uploads are too.
 */
export function evaluateAccessorQueries(
  source: unknown,
  expressions: Record<string, string>,
  parseExpression: SQLParser['parseExpression'],
  previous?: {
    source: unknown;
    expressions: Record<string, string>;
    parseExpression: SQLParser['parseExpression'];
    functions?: SQLFunctions;
    table?: Table;
    scales?: Readonly<Record<string, ResolvedScale>>;
  },
  functions?: SQLFunctions
): {table: Table; scales: Readonly<Record<string, ResolvedScale>>} {
  const inputData = unwrapLoaderArrowResult(source);
  if (!isArrowTable(inputData)) {
    throw new Error('SQL accessors require Arrow table data');
  }

  const data = Array.isArray(inputData.batches)
    ? inputData
    : new Table(inputData.schema, [inputData as unknown as RecordBatch]);

  const entries = Object.entries(expressions);
  const parse = parseExpression ?? sqlParser.parseExpression;
  const customFunctions = new Set(functions?.map(fn => fn.name.toUpperCase()));
  const registeredFunctions = functions?.some(fn => fn.name.toUpperCase() === 'SQRT')
    ? functions
    : [SQRT, ...(functions ?? [])];
  const parsed = entries.map(([name, sql]) => {
    const expression = parse(sql);
    const isColorScale =
      expression.type === 'CallExpression' &&
      expression.callee?.type === 'Identifier' &&
      typeof expression.callee.name === 'string' &&
      SCALE_FUNCTIONS.has(expression.callee.name.toUpperCase()) &&
      !customFunctions.has(expression.callee.name.toUpperCase());
    return {name, expression, isColorScale};
  });
  const priorSource = unwrapLoaderArrowResult(previous?.source);
  const priorTable = previous?.table;
  const priorBatches =
    priorTable &&
    isArrowTable(priorSource) &&
    Array.isArray(priorSource.batches) &&
    priorTable.batches.length === priorSource.batches.length &&
    previous.parseExpression === parseExpression &&
    deepEqual(previous.functions, functions, 1) &&
    priorSource.batches.every((batch, index) => data.batches[index] === batch)
      ? priorTable.batches
      : [];
  const isSameData = priorBatches.length === data.batches.length;
  /** Whether a column's prior batches still hold its values. */
  const canReuse = (name: string) =>
    priorBatches.length > 0 && previous!.expressions[name] === expressions[name];
  // Appended rows can move a scale's domain, so only unchanged data keeps a scale's colors.
  const canReuseScale = (name: string) => isSameData && canReuse(name);
  const scaleExpressions = parsed
    .filter(({name, isColorScale}) => isColorScale && !canReuseScale(name))
    .map(({name, expression}) => {
      const {value, scale} = parseSQLScaleAST(expression);
      return [
        name,
        {
          value,
          scale:
            scale.range.type === 'numeric' ? scale : {...scale, nullColor: [0, 0, 0, 0] as const}
        }
      ] as const;
    });
  const parsedScales = new Map(scaleExpressions);
  const compiled = compileArrowScales(
    data,
    Object.fromEntries(
      scaleExpressions.filter(
        ([
          ,
          {
            scale: {domain}
          }
        ]) => {
          if (domain.type === 'expression-extent') {
            return false;
          }
          if (!('column' in domain)) {
            return true;
          }
          const column = data.getChild(domain.column);
          return !column || column.nullCount !== column.length;
        }
      )
    ),
    registeredFunctions
  );
  for (const [name, parsedScale] of scaleExpressions) {
    if (parsedScale.scale.domain.type === 'expression-extent') {
      try {
        compiled[name] = compileArrowScale(data, parsedScale, undefined, registeredFunctions);
      } catch (error) {
        // The upstream resolver signals an extent with no non-null samples with this error.
        if (
          !(error instanceof Error) ||
          error.message !== 'Empty numeric scale expression domain'
        ) {
          throw error;
        }
      }
    }
  }
  const scales = Object.fromEntries(
    Object.entries(compiled).map(([name, {scale}]) => [name, scale])
  );
  for (const {name, isColorScale} of parsed) {
    const scale = isColorScale && canReuseScale(name) ? previous?.scales?.[name] : undefined;
    if (scale) scales[name] = scale;
  }
  /** Whether prior batches hold every requested column. */
  const isUnchanged =
    !scaleExpressions.length &&
    Object.keys(previous?.expressions ?? {}).length === entries.length &&
    entries.every(([name]) => canReuse(name));
  /** Evaluates one batch and reuses ordinary accessor columns from unchanged input. */
  const evaluateBatch = (input: Table, index: number) => {
    const previousBatch = priorBatches[index];
    if (previousBatch && isUnchanged) {
      return new Table(priorTable!.schema, [previousBatch]);
    }
    const columns: Record<string, Vector> = Object.create(null);
    const fields: Field[] = [];
    for (const {name, expression, isColorScale} of parsed) {
      const reused =
        previousBatch && (isColorScale ? canReuseScale(name) : canReuse(name))
          ? previousBatch.getChild(name)
          : undefined;
      if (reused || !isColorScale) {
        const result = reused
          ? {
              column: reused,
              metadata: priorTable?.schema.fields.find(field => field.name === name)?.metadata
            }
          : evaluateColumnExpression(expression, input, registeredFunctions);
        columns[name] = result.column;
        fields.push(new Field(name, result.column.type, true, result.metadata));
        continue;
      }
      // A new domain can change the color of previously evaluated rows.
      columns[name] =
        compiled[name]?.evaluate(input) ??
        (parsedScales.get(name)?.scale.range.type === 'numeric'
          ? vectorFromArray(new Array(input.numRows).fill(null), new Float64())
          : vectorFromArray(
              Array.from({length: input.numRows}, () => [0, 0, 0, 0]),
              new FixedSizeList(4, new Field('item', new Uint8(), false))
            ));
      fields.push(new Field(name, columns[name].type, true));
    }
    return new Table(new Schema(fields), columns);
  };
  const table =
    data.batches.length <= 1
      ? evaluateBatch(data, 0)
      : new Table(
          data.batches.flatMap(
            (batch, index) => evaluateBatch(new Table(data.schema, [batch]), index).batches
          )
        );
  return {table, scales};
}
