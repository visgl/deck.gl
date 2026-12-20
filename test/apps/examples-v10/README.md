# deck.gl v10 test apps

Build the workspace from the repository root with `yarn` and `yarn build`. In `website/`,
install the website dependencies with `yarn` and run `yarn start`. Open
`/test/apps/examples-v10` on the local site to browse the test catalog.

To run a single app against the workspace, install its dependencies from the app directory
and run `yarn start-local`.

## Examples Catalog

- [Screen-space ambient occlusion](./experimental/ssao/) requires WebGPU.

### Get-Started Examples

The get-started examples live in [examples/get-started](../../../examples/get-started).


### [Website Test Apps](./website)

The local v10 catalog includes these apps and selected proposal and GPU graph demos.


### [Playground](./playground)

This is the [deck.gl
playground demo](https://deck.gl/playground), showcasing declaratively defining layers using `@deck.gl/json`.


### [Scripting Gallery](./gallery)

This contains the source of the [deck.gl
gallery page](https://deck.gl/gallery), showcasing scripting with pre-bundled deck.gl modules.


### [Layer Browser](./layer-browser)

The Layer Browser enables testing of props for all official layers and effects.
This is the main example used for testing layers during development of deck.gl.


### [Experimental Examples](./experimental)

These are examples that use experimental deck.gl features, or implement features that we consider adding to the deck.gl API. We think they are useful to advanced users, but not yet mature enough to be an "official" example on the website.


### [Experimental deck.gl Examples](./v10-experimental)

These examples explore experimental Arrow layers, GPU graph layers, and visual effects.

### [Proposals](./proposals) and [GPU Graph](./gpu-graph)

Run `yarn build-private-examples` from the repository root to build these demos.
