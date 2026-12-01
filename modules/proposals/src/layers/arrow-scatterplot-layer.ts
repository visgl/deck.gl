// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {CompositeLayer, type Color, type LayerContext, type UpdateParameters} from '@deck.gl/core';
import {GPUScatterplotLayer, type GPUScatterplotLayerProps} from './gpu-scatterplot-layer';
<<<<<<< HEAD
import type {GPUVector} from '@luma.gl/graph/api';
import {DataType, Table, Vector, type FixedSizeList, type Float32, type Uint8} from 'apache-arrow';
=======
import {makeArrowFixedSizeListVector} from '@luma.gl/graph/arrow';
import type {GPUVector} from '@luma.gl/graph/gpu-data';
import {
  DataType,
  Float32,
  Float64,
  Table,
  Vector,
  makeVector,
  type FixedSizeList,
  type Uint8
} from 'apache-arrow';
>>>>>>> 2d828a348f (fix(proposals): draw GPU scatterplot batches and support GeoArrow points)
import {
  createLayerGPUVectors,
  destroyLayerGPUVectors,
  makeLayerGPUVectorFromArrow,
  type ArrowGPUVectorColumnSelector,
  type ArrowGPUVectorLayerData
} from './arrow-gpu-layer-utils';

type PositionType = FixedSizeList<Float32 | Float64>;
type ColorType = FixedSizeList<Uint8>;
type ScalarAccessor = number | ArrowGPUVectorColumnSelector<Float32>;
type ColorAccessor = Color | ArrowGPUVectorColumnSelector<ColorType>;

/** Arrow adapter props retaining deck's standard Scatterplot accessor names. */
export type ArrowScatterplotLayerProps = Omit<
  GPUScatterplotLayerProps,
  'getPosition' | 'getRadius' | 'getFillColor'
> & {
  data: ArrowGPUVectorLayerData;
  /** Selects an interleaved XY column. Float64 coordinates are converted to Float32. */
  getPosition: ArrowGPUVectorColumnSelector<PositionType>;
  getRadius?: ScalarAccessor;
  getFillColor?: ColorAccessor;
};

type ArrowScatterplotLayerState = {
  positions?: GPUVector<'float32x2'>;
  radii?: GPUVector<'float32'>;
  fillColors?: GPUVector<'unorm8x4'>;
};

/** Converts Arrow columns to owned GPUVectors, then delegates to GPUScatterplotLayer. */
export class ArrowScatterplotLayer extends CompositeLayer<ArrowScatterplotLayerProps> {
  static override layerName = 'ArrowScatterplotLayer';

  override initializeState(): void {
    this.setState({} satisfies ArrowScatterplotLayerState);
  }

  override updateState({props, oldProps, changeFlags}: UpdateParameters<this>): void {
    if (
      changeFlags.dataChanged ||
      props.getPosition !== oldProps.getPosition ||
      props.getRadius !== oldProps.getRadius ||
      props.getFillColor !== oldProps.getFillColor ||
      !(this.state as ArrowScatterplotLayerState).positions
    ) {
      const vectors = this.makeVectors(props);
      this.destroyVectors();
      this.setState(vectors);
    }
  }

  override renderLayers(): GPUScatterplotLayer | null {
    const state = this.state as ArrowScatterplotLayerState;
    if (!state.positions) return null;
    const {data, getPosition, getRadius, getFillColor, ...props} = this.props;
    return new GPUScatterplotLayer({
      ...props,
      id: `${this.props.id}-gpu`,
      getPosition: state.positions,
      getRadius: state.radii ?? (typeof getRadius === 'number' ? getRadius : undefined),
      getFillColor: state.fillColors ?? (isColor(getFillColor) ? getFillColor : undefined)
    });
  }

  override finalizeState(context: LayerContext): void {
    this.destroyVectors();
    super.finalizeState(context);
  }

  private makeVectors(props: ArrowScatterplotLayerProps): ArrowScatterplotLayerState {
    const positions = preparePositionVector(props.data, props.getPosition);
    return createLayerGPUVectors({
      positions: () =>
        makeLayerGPUVectorFromArrow(this.context.device, props.data, positions, {
          name: 'positions',
          id: `${this.id}-positions`,
          format: 'float32x2'
        }),
      radii: () => makeOptionalVector(this, props.data, props.getRadius, 'radii', 'float32'),
      fillColors: () =>
        makeOptionalVector(this, props.data, props.getFillColor, 'fill-colors', 'unorm8x4')
    });
  }

  private destroyVectors(): void {
    destroyLayerGPUVectors(Object.values(this.state as ArrowScatterplotLayerState));
  }
}

function makeOptionalVector<FormatT extends 'float32' | 'unorm8x4'>(
  layer: ArrowScatterplotLayer,
  data: ArrowGPUVectorLayerData,
  selector: number | Color | ArrowGPUVectorColumnSelector | undefined,
  name: string,
  format: FormatT
): GPUVector<FormatT> | undefined {
  if (!isSelector(selector)) return undefined;
  return makeLayerGPUVectorFromArrow(layer.context.device, data, selector, {
    name,
    id: `${layer.id}-${name}`,
    format
  });
}

/** Converts Float64 points without merging their physical Arrow chunks. */
function preparePositionVector(
  data: ArrowGPUVectorLayerData,
  selector: ArrowGPUVectorColumnSelector<PositionType>
): Vector {
  const vector =
    selector instanceof Vector
      ? selector
      : (data instanceof Table ? data : new Table([data])).getChild(selector);
  if (!vector || !DataType.isFixedSizeList(vector.type) || vector.type.listSize !== 2) {
    throw new Error(`ArrowScatterplotLayer getPosition must be FixedSizeList[2]`);
  }
  if (!(vector.type.children[0].type instanceof Float64)) {
    return vector;
  }
  return makeVector(
    vector.data.flatMap(chunk => {
      const coordinates = chunk.children[0];
      if (chunk.nullCount || coordinates.nullCount) {
        throw new Error('Arrow GPU layer column "positions" contains null rows or coordinates');
      }
      const values = Float32Array.from(coordinates.values.subarray(0, 2 * chunk.length));
      return makeArrowFixedSizeListVector(new Float32(), 2, values).data;
    })
  );
}

function isSelector(value: unknown): value is ArrowGPUVectorColumnSelector {
  return typeof value === 'string' || value instanceof Vector;
}

function isColor(value: unknown): value is Color {
  return Array.isArray(value) || ArrayBuffer.isView(value);
}
