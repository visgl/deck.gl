# Website example catalogs

The website publishes the official Examples catalog at `/examples`. Run `yarn start`
from this directory to browse the local v10 test catalog at `/test/apps/examples-v10`.

Edit their pages in `src/examples/` and `src/examples-v10/`.
Their sidebars are `src/examples-sidebar.js` and `src/examples-v10-sidebar.js`.
Official demos live in `examples/website/`. The v10 test apps live in
`test/apps/examples-v10/website/`. They hold the Arrow, Parquet, SQL and projection variants
that have not graduated to `examples/website/`.
Shared website components provide layout and controls.

The catalog configuration is in `scripts/example-catalogs.cjs`. The v10 catalog's manifest
selects embedded demos from `test/apps/examples-v10/proposals/` and `test/apps/examples-v10/gpu-graph/`.

The homepage, Playground, Pydeck, and scripting gallery use `examples/`.
Run `yarn test-website` from the repository root to validate the published site.

## Site style

Colors, type sizes and corner radii come from `src/tokens.css`. `src/styles.css` maps them onto the Docusaurus theme.
Add the `night` class to give a band of a light page the dark colors.

## Homepage

The hero shows `static/images/home/taxi-wide.webp` or `taxi-mobile.webp` until the live scene draws. If you change the
camera or colors in `src/components/home/taxi-scene.js`, replace both stills with a capture of the paused scene, at twice
the sizes in `src/components/home/hero-map.jsx`. The [fixture notes](static/data/home/README.md) describe the data.

`scripts/library-versions.js` reads the vis.gl library versions from npm when the site builds. If npm cannot be reached,
the page leaves them out.

To check the homepage, run `yarn test-website` and try the pause button, reduced motion and a browser without WebGL.
