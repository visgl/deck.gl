# CPUAggregator

The `CPUAggregator` implements the [Aggregator](https://deck.gl/next/docs/api-reference/aggregation-layers/aggregator.md) interface by performing aggregation on the CPU.

## Example[​](#example "Direct link to Example")

This example implements an aggregator that makes a [histogram](https://en.wikipedia.org/wiki/Histogram) that calculates "weight" distribution by "position".

```
import {CPUAggregator} from '@deck.gl/aggregation-layers';



const aggregator = new CPUAggregator({

  dimensions: 1,

  getBin: {

    sources: ['position'],

    getValue: (data: {position: number}, index: number, options: {binSize: number}) =>

      [Math.floor(data.position / options.binSize)]

  },

  getValue: [

    {

      sources: ['weight'],

      getValue: (data: {weight: number}) => data.weight

    }

  ]

});



const position = new Attribute(device, {id: 'position', size: 1});

position.setData({value: new Float32Array(/* ... */)});

const weight = new Attribute(device, {id: 'weight', size: 1});

position.setData({value: new Float32Array(/* ... */)});



aggregator.setProps({

  pointCount: data.length,

  operations: ['SUM'],

  binOptions: {

    binSize: 1

  },

  attributes: {position, weight}

});



aggregator.update();
```

## Constructor[​](#constructor "Direct link to Constructor")

```
new CPUAggregator(props);
```

Arguments:

* `dimensions` (number) - size of bin IDs, either 1 or 2

* `getBin` (VertexAccessor) - accessor to map each data point to a bin ID

  <!-- -->

  * `sources` (string\[]) - attribute names needed for the calculation
  * `getValue` (`(data: object, index: number, options: object) => number[] | null`) - callback to retrieve the bin ID for each data point. Bin ID should be an array with \[dimensions] elements; or null if the data point should be skipped

* `getValue` (VertexAccessor\[]) - accessor to map each data point to a weight value, defined per channel. Each accsor should contain these fields:

  <!-- -->

  * `sources` (string\[]) - attribute names needed for the calculation
  * `getValue` (`(data: object, index: number, options: object) => number`) - callback to retrieve the value for each data point.

## Props[​](#props "Direct link to Props")

Requires all [Aggregator](https://deck.gl/next/docs/api-reference/aggregation-layers/aggregator.md#setprops) props, and the following:

#### `customOperations` (Function\[])[​](#customoperations "Direct link to customoperations")

Overrides built-in aggregation operation with a custom reducer. Each element can optionally be a callback with the following signature:

```
(pointIndices: number[], getValue: (index: number) => number) => number;
```

If a custom operation is defined, the corresponding element in the `operations` array will be ignored.

Example to calculate the median for channel 1:

```
function median(pointIndices: number[], getValue: (index: number) => number) {

  const values = pointIndices.map(getValue);

  values.sort((a, b) => a - b);

  return values[values.length >> 1];

}



aggregator.setProps({

  customOperations: [null, median, null]

});
```

## ReadbackAggregator[​](#readbackaggregator "Direct link to ReadbackAggregator")

`ReadbackAggregator` runs CPU aggregation on GPU column inputs, for example to compare CPU and GPU aggregation on the same buffers. Import it from `@deck.gl/aggregation-layers`.

Takes the [CPUAggregator constructor props](#constructor), plus:

* `weightAttributes` (string\[]) — Attribute names read by `getValue`, in channel order. One name per channel.

Positions must be single-chunk `float32x2` or `float32x3` vectors; weights must be scalar `float32` vectors. Buffers require `COPY_SRC` usage. Strided/interleaved columns work.

The layer initializes and owns the adapter. Input buffers remain caller-owned. Calling `update()` after destruction throws; create a new instance when switching back to CPU. See the [CPU/GPU comparison example](https://deck.gl/next/docs/api-reference/aggregation-layers/aggregator.md#comparing-gpu-and-cpu-aggregation-with-the-same-inputs).

## Source[​](#source "Direct link to Source")

[modules/aggregation-layers/src/common/aggregator/cpu-aggregator/cpu-aggregator.ts](https://github.com/visgl/deck.gl/tree/master/modules/aggregation-layers/src/common/aggregator/cpu-aggregator/cpu-aggregator.ts)
