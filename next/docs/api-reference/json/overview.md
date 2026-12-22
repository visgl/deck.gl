# @deck.gl/json

The deck.gl JSON module provides a `JSONConverter` class that converts textual JSON specifications into JavaScript objects, and functions.

Through a set of conventions, the JSON module allows the specification of *JavaScript class instances*, *React elements*, *enumerations* and *functions* (in addition to the basic types created during the JSON parsing process (i.e. arrays, objects, strings, numbers and booleans)).

The set of classes, React components, functions, constants, enumerations and optional conversion hooks that should be available to the `JSONConverter` must be provided via an application-provided configuration object.

## Use Cases[​](#use-cases "Direct link to Use Cases")

Especially in the infovis space, there is a growing need to be able to generate powerful visualizations directly from the backend. Being able to describe a visualization in abstract terms and send it to the front-end for display without modifying JavaScript code can be valuable.

## deck.gl Integration[​](#deckgl-integration "Direct link to deck.gl Integration")

deck.gl supports a declarative system for describing layers and their props, and this declarative API can be trivially exposed via the JSON API.

This includes props for Arrow data. A layer's `query` string and `{"sql": "..."}` accessors are plain JSON values, so they need no special prefix. See [Arrow data and SQL](https://deck.gl/next/docs/api-reference/json/conversion-reference.md#arrow-data-and-sql).

![](https://raw.github.com/visgl/deck.gl-data/master/images/docs/json-layers.gif)

*A JSON layer editor built on the @deck.gl/json module*

See our [live demo](https://deck.gl/playground).

The module was created to enable specifying deck.gl visualizations using [JSON formatted](https://www.json.org/) text files and strings, but is completely generic and can create instances of any registered class and call any registered function, not only deck.gl ones.

## Installation[​](#installation "Direct link to Installation")

### Include the Standalone Bundle[​](#include-the-standalone-bundle "Direct link to Include the Standalone Bundle")

```
<script src="https://unpkg.com/deck.gl@^10.0.0/dist.min.js"></script>

<!-- or -->

<script src="https://unpkg.com/@deck.gl/core@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/layers@^10.0.0/dist.min.js"></script>

<script src="https://unpkg.com/@deck.gl/json@^10.0.0/dist.min.js"></script>

<!-- usage -->

<script type="text/javascript">

  const {JSONConverter} = deck;

</script>
```

### Install from NPM[​](#install-from-npm "Direct link to Install from NPM")

```
npm install deck.gl

# or

npm install @deck.gl/core @deck.gl/layers @deck.gl/json
```

```
import {JSONConverter} from '@deck.gl/json';
```

The configuration shape is centered around a single plain object:

```
const configuration = {

  classes: {

    // layer/view/widget classes

  },

  functions: {

    // named functions referenced by @@function

  },

  constants: {

    // named constants referenced by @@#

  },

  enumerations: {

    // enum groups referenced by @@#GROUP.VALUE

  },

  postProcessConvertedJson: json => json

};
```

## Schema[​](#schema "Direct link to Schema")

The valid combinations are defined by the [documented API](https://deck.gl/next/docs/api-reference/json/conversion-reference.md).

## Error Handling[​](#error-handling "Direct link to Error Handling")

Error detection is currently limited and error messages may not be very helpful.
