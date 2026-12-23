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

### Playground, Scripting Gallery, Layer Browser and pydeck

These apps live in [examples/playground](../../../examples/playground),
[examples/gallery](../../../examples/gallery),
[examples/layer-browser](../../../examples/layer-browser) and
[examples/pydeck](../../../examples/pydeck).


### [Website Test Apps](./website)

The local v10 catalog includes the website test apps and selected proposal and GPU graph demos.


### [Experimental Examples](./experimental)

These are examples that use experimental deck.gl features, or implement features that we consider adding to the deck.gl API. We think they are useful to advanced users, but not yet mature enough to be an "official" example on the website.


### [Experimental deck.gl Examples](./v10-experimental)

These examples explore experimental Arrow layers, GPU graph layers, and visual effects.

### [Proposals](./proposals) and [GPU Graph](./gpu-graph)

Run `yarn build-private-examples` from the repository root to build these demos.
