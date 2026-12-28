// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {
  compileArrowExpression,
  type ArrowExpression,
  type ArrowTableFunction
} from '@math.gl/sql/arrow';
import type {Expression} from '@math.gl/sql/expressions';
import {
  Field,
  DataType,
  FixedSizeList,
  Float16,
  Float32,
  Float64,
  Uint8,
  Uint16,
  makeData,
  makeVector,
  Precision,
  vectorFromArray,
  type Table,
  type Vector
} from 'apache-arrow';

/**
 * deck.gl-local typed vector constructors. Keep this independent of the SQL parser:
 * these function names can move into math.gl's Arrow expression registry later.
 */
const CONSTRUCTORS: Record<string, {width: number; type: () => DataType; normalized?: number}> = {
  FLOAT32X2: {width: 2, type: () => new Float32()},
  FLOAT32X3: {width: 3, type: () => new Float32()},
  FLOAT32X4: {width: 4, type: () => new Float32()},
  FLOAT64X2: {width: 2, type: () => new Float64()},
  FLOAT64X3: {width: 3, type: () => new Float64()},
  FLOAT64X4: {width: 4, type: () => new Float64()},
  RGBA8: {width: 4, type: () => new Uint8(), normalized: 255},
  RGBA16: {width: 4, type: () => new Uint16(), normalized: 65535},
  RGBA16F: {width: 4, type: () => new Float16()},
  RGBA32F: {width: 4, type: () => new Float32()}
};

/** SQL expression node inspected for a typed constructor call. */
type FunctionCall = Expression & {
  type: 'CallExpression';
  callee: {type: 'Identifier'; name: string};
  arguments: Expression[];
};

/** Looks up a typed constructor and validates its argument count. */
function constructorFor(expression: Expression) {
  const node = expression as FunctionCall;
  if (node.type !== 'CallExpression' || node.callee?.type !== 'Identifier') return null;
  const definition = CONSTRUCTORS[node.callee.name.toUpperCase()];
  if (!definition) return null;
  if (node.arguments.length !== definition.width) {
    throw new Error(`${node.callee.name} requires exactly ${definition.width} arguments`);
  }
  return definition;
}

/**
 * Interleaves null-free numeric columns without decoding rows. Returns null when a value needs
 * the row loop: nulls, 64-bit integers, half floats, or a non-finite channel it must reject.
 */
function packNumericColumns(
  components: Vector[],
  {width, type, normalized}: {width: number; type: () => DataType; normalized?: number},
  rowCount: number
): Vector | null {
  const outputType = type();
  if (rowCount === 0 || (DataType.isFloat(outputType) && outputType.precision === Precision.HALF)) {
    return null;
  }
  const isPlainNumber = ({type: inputType, nullCount}: Vector) =>
    nullCount === 0 &&
    ((DataType.isInt(inputType) && inputType.bitWidth < 64) ||
      (DataType.isFloat(inputType) && inputType.precision !== Precision.HALF));
  if (!components.every(isPlainNumber)) {
    return null;
  }
  const values = new outputType.ArrayType(rowCount * width);
  for (let component = 0; component < width; component++) {
    const source = components[component].toArray() as Float64Array;
    for (let row = 0, offset = component; row < rowCount; row++, offset += width) {
      const value = source[row];
      if (!Number.isFinite(value)) {
        return null;
      }
      values[offset] =
        normalized === undefined ? value : Math.round(Math.min(1, Math.max(0, value)) * normalized);
    }
  }
  const child = makeData({type: outputType as Float64, nullCount: 0, data: values});
  return makeVector(
    makeData({
      type: new FixedSizeList(width, new Field('item', outputType, true)),
      length: rowCount,
      nullCount: 0,
      child
    })
  );
}

/** Evaluate one row-preserving SQL expression, including local typed constructors. */
export function evaluateColumnExpression(
  expression: Expression,
  input: Table,
  functions: readonly ArrowTableFunction[] = []
): {column: Vector; metadata?: Map<string, string>} {
  if (expression.type === 'Identifier') {
    const column = input.getChild(expression.name);
    if (!column) {
      throw new Error(`Unknown Arrow column: ${expression.name}`);
    }
    return {
      column,
      metadata: input.schema.fields.find(field => field.name === expression.name)?.metadata
    };
  }
  const compile = (value: ArrowExpression) => {
    const compiled = compileArrowExpression(value, {inputSchema: input.schema, functions});
    return {column: compiled.evaluateTable(input), metadata: compiled.outputField.metadata};
  };
  const call = expression as FunctionCall;
  if (
    call.type === 'CallExpression' &&
    call.callee?.type === 'Identifier' &&
    call.callee.name.toUpperCase() === 'FLOAT32'
  ) {
    if (call.arguments.length !== 1) {
      throw new Error('FLOAT32 requires exactly 1 argument');
    }
    const cast: ArrowExpression = {
      type: 'CallExpression',
      callee: {type: 'Identifier', name: 'cast'},
      arguments: [call.arguments[0]!, {type: 'Literal', value: 'float32', raw: '"float32"'}]
    };
    return compile(cast);
  }

  const constructor = constructorFor(expression);
  if (!constructor) {
    return compile(expression);
  }

  const components = call.arguments.map(argument => compile(argument as ArrowExpression).column);
  const packed = packNumericColumns(components, constructor, input.numRows);
  if (packed) {
    return {column: packed};
  }
  const rows: (number[] | null)[] = new Array(input.numRows);
  for (let row = 0; row < input.numRows; row++) {
    const values: number[] = [];
    let nullValue = false;
    for (let component = 0; component < components.length; component++) {
      const value = components[component]!.get(row);
      if (value === null || value === undefined) {
        nullValue = true;
        break;
      }
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(`${call.callee.name} requires finite numeric channels (row ${row})`);
      }
      values.push(
        constructor.normalized === undefined
          ? value
          : Math.round(Math.min(1, Math.max(0, value)) * constructor.normalized)
      );
    }
    // One null channel invalidates the entire vector, rather than producing NaN sentinels.
    rows[row] = nullValue ? null : values;
  }
  return {
    column: vectorFromArray(
      rows,
      new FixedSizeList(constructor.width, new Field('item', constructor.type(), true))
    )
  };
}
