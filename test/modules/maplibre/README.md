# MapLibre versions in tests

`@deck.gl/maplibre` supports MapLibre GL JS 4.5.1 and every later v4, v5 and v6 release. The tests
install specific releases under aliases in the package's `devDependencies`, so one run covers
several versions. Import a version through its alias.

| Alias | Version | Why it is there |
| --- | --- | --- |
| `maplibre-gl-v4` | 4.5.1 | The oldest supported release: the first v4 that passes the custom-layer render parameters that interleaved rendering uses (#10566) |
| `maplibre-gl-v5` | 5.0.0 | The oldest v5 release |
| `maplibre-gl-v6` | 6.0.0 | The oldest v6 release |
| `maplibre-gl-v6-22` | 6.22.0 | The newest v6 release the tests run on. From 6.22 the globe camera follows the terrain at every zoom, and `MapLibreOverlay` checks `map.version` for it (#11796). The canvas sizing suite also uses it, for the canvas sizing that changed in 6.11.2 |

The oldest release of each major checks that the overlay doesn't depend on later APIs. A newer
release is there for a behavior that changed in a minor version. Add one only for such a change,
and say which one here.

`maplibre-gl` without an alias resolves to v5 in tests, because the examples and test apps
depend on v5. The package's own `maplibre-gl` dev dependency is installed only inside
`modules/maplibre`.

MapLibre v6 is native ESM. Add each v6 alias to `optimizeDeps.exclude` in `vitest.config.ts`.
