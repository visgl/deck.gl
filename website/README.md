# Website example catalog

The website publishes one example catalog at `/examples`.

Its pages are in `src/examples-v10/` and its sidebar is `src/examples-v10-sidebar.js`. Demo
implementations live in the repository's `examples-v10/` directory. Shared website components
provide layout and controls.

The catalog configuration is in `scripts/example-catalogs.cjs`. The catalog's manifest selects
embedded demos from `examples-v10/proposals/` and `examples-v10/gpu-graph/`.

The homepage, Playground, Pydeck, and scripting gallery also use `examples-v10/`.
Run `yarn test-website` from the repository root to validate the catalog.
