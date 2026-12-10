# testLayer

The `testLayer` utility initializes a layer, test layer updates and draw calls on a series of new props, and allow test suites to inspect the result.

The `testLayerAsync` utility is like `testLayer`, but designed for layers that need to resolve resources asynchronously.

## Example (Vitest)[​](#example-vitest "Direct link to Example (Vitest)")

Using the dedicated `@deck.gl/test-utils/vitest` entry point which provides built-in `vi.spyOn()` integration:

```
import {test, expect} from 'vitest';

import {testLayer} from '@deck.gl/test-utils/vitest';

import {GeoJsonLayer} from '@deck.gl/layers';



test('GeoJsonLayer#tests', () => {

  testLayer({

    Layer: GeoJsonLayer,

    testCases: [

      // Test case 1

      {

        props: {data: []}

      },

      // Test case 2

      {

        props: {

          data: SAMPLE_GEOJSON

        },

        onAfterUpdate({layer, oldState, subLayers}) {

          expect(layer.state.features).not.toBe(oldState.features);

          expect(subLayers.length).toBe(2);

        }

      },

      // Test case 3

      {

        updateProps: {

          // will be merged with the previous props

          lineWidthScale: 3

        },

        onAfterUpdate({subLayers}) {

          const pathLayer = subLayers.find(l => l.id.endsWith('linestrings'));

          expect(pathLayer.props.widthScale).toBe(3);

        }

      }

    ],

    onError: err => expect(err).toBeFalsy()

  });

});
```

See the [overview](https://deck.gl/next/docs/api-reference/test-utils/overview.md#using-with-vitest) for full Vitest setup instructions.

## Example (other test frameworks)[​](#example-other-test-frameworks "Direct link to Example (other test frameworks)")

The root `@deck.gl/test-utils` entry point does not depend on a test framework. To use `spies`, pass functions that create and reset spies, e.g. with Jest:

```
import {testLayer} from '@deck.gl/test-utils';



testLayer({

  Layer: GeoJsonLayer,

  spies: ['updateState'],

  createSpy: (object, method) => jest.spyOn(object, method),

  resetSpy: spy => spy.mockRestore?.(),

  testCases: [

    {

      props: {data: SAMPLE_GEOJSON},

      onAfterUpdate({spies}) {

        expect(spies.updateState).toHaveBeenCalled();

      }

    }

  ]

});
```

## Usage[​](#usage "Direct link to Usage")

```
import {testLayer, testLayerAsync} from '@deck.gl/test-utils/vitest';



testLayer({Layer, spies, testCases, onError});

await testLayerAsync({Layer, spies, testCases, onError});
```

* `Layer` (object) - the layer component class to test

* `testCases` (Array) - a list of test cases, as described below.

* `viewport` (`Viewport`, Optional) - a viewport instance to use for the tests.

* `spies` (Array, Optional) - names of layer class methods to spy on.

* `onError` (Function, Optional) - callback after each operation with potential errors. Called with two arguments:

  <!-- -->

  * `error` (`Error`|`null`)
  * `title` (string) - name of the operation.

* `createSpy` (Function, Optional) - `(object, methodName) => spy`. Creates a spy on a layer prototype method. Defaults to `vi.spyOn` in `@deck.gl/test-utils/vitest`. Required when using `spies` from `@deck.gl/test-utils`.

* `resetSpy` (Function, Optional) - `spy => void`. Called on each spy after each test case. Defaults to `spy.mockRestore()` in `@deck.gl/test-utils/vitest`. Required when using `spies` from `@deck.gl/test-utils`.

### Test Cases[​](#test-cases "Direct link to Test Cases")

Test cases specified as objects and are run sequentially. Each test case provided to `testLayer` specifies what properties are going to be updated.

A test case is an object with the following fields:

* `title` (string) - title of the test case

* `props` (object) - specifies a complete new set of props

* `updateProps` (object) - specifies an incremental prop change (overrides props from previous test case)

* `spies` (string\[], Optional) - names of layer class methods to spy on. Overrides the list that was sent to `testLayer`.

* `onBeforeUpdate` (Function, Optional) - callback invoked before the layer props are updated. Receives a single argument `info`:

  <!-- -->

  * `info.testCase` (object) - the current test case
  * `info.layer` (Layer) - the old layer

* `onAfterUpdate` (Function, Optional) - callback invoked after the layer props have been updated. This allows the test case to verify that the layer's state has been correctly updated, or that certain functions (spies) have been called etc. Receives a single argument `info`: `{layer, oldState, subLayers, subLayer, spies: spyMap}`.

  <!-- -->

  * `info.testCase` (object) - the current test case
  * `info.layer` (Layer) - the updated layer
  * `info.oldState` (object) - layer state before the update
  * `info.subLayers` (Layer\[]) - sub layers rendered, if the layer is composite
  * `info.subLayer` (Layer) - the first sub layer rendered, if the layer is composite
  * `info.spies` (object) - keys are layer method names and values are the spies returned by `createSpy`.

Note that `onAfterUpdate` is called immediately after the props are updated. If the layer contains asynchronous props, they may not have been loaded at this point.

When using `TestLayerAsync`, `onAfterUpdate` is called multiple times until all resources are loaded.

## Source[​](#source "Direct link to Source")

[modules/test-utils/src/lifecycle-test.ts](https://github.com/visgl/deck.gl/blob/master/modules/test-utils/src/lifecycle-test.ts)
