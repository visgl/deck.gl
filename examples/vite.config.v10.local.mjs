/* eslint-disable import/namespace */
import {defineConfig, normalizePath} from 'vite';
import {getOcularConfig} from '@vis.gl/dev-tools';
import {readFileSync} from 'fs';
import {join} from 'path';
import {getInstalledPackages, warnMissingDependencies} from './vite-local-dependencies.mjs';

const rootDir = join(__dirname, '..');

/** Packages that must have a single copy shared by the example and the deck.gl sources. */
const EXAMPLE_PACKAGES = ['apache-arrow', 'react', 'react-dom', 'mapbox-gl', 'maplibre-gl'];

/** The repo root's dependencies, which the deck.gl sources resolve against. */
const rootNodeModules = normalizePath(join(rootDir, 'node_modules'));

/**
 * Resolves the example's imports of a package scope, such as `@math.gl/core` or
 * `@loaders.gl/core/schema-utils`, as if they were imported from the repo root. The example and
 * the deck.gl sources then share the root's copies, even when the example's own `node_modules`
 * holds other versions. Packages in the root `node_modules` keep their own resolution, so a
 * nested dependency, such as the math.gl v4 that `@math.gl/web-mercator` imports, still wins.
 */
function aliasScopedPackages(scope) {
  const rootImporter = join(rootDir, 'package.json');
  return {
    find: new RegExp(`^${scope.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^?]+$`),
    replacement: '$&',
    customResolver(source, importer) {
      const fromRoot = !importer || !normalizePath(importer).startsWith(`${rootNodeModules}/`);
      return this.resolve(source, fromRoot ? rootImporter : importer, {skipSelf: true});
    }
  };
}

/**
 * Maps each subpath export of a deck.gl module to its source file. Package exports don't mirror
 * `src/`: `@deck.gl/react/maplibre` is `src/dom/maplibre.tsx` and `@deck.gl/core/arrow` is
 * `src/arrow/upstream-luma/arrow-converter.ts`, so the module's prefix alias alone would resolve
 * them to files that don't exist.
 */
function subpathAliases(moduleName) {
  const {exports} = JSON.parse(
    readFileSync(join(rootDir, `modules/${moduleName}/package.json`), 'utf8')
  );
  return Object.entries(exports)
    .filter(([subpath]) => subpath.startsWith('./') && subpath !== './package.json')
    .map(([subpath, target]) => ({
      find: new RegExp(`^@deck\\.gl/${moduleName}/${subpath.slice(2)}$`),
      replacement: join(
        rootDir,
        `modules/${moduleName}/src`,
        target.import.replace(/^\.\/dist\//, '').replace(/\.js$/, '')
      )
    }));
}

/** https://vitejs.dev/config/ */
export default defineConfig(async () => {
  const {aliases} = await getOcularConfig({root: rootDir});
  const exampleDir = process.cwd();
  const alias = [
    ...subpathAliases('core'),
    ...subpathAliases('react'),
    ...Object.entries(aliases).map(([find, replacement]) => ({find, replacement})),
    {
      find: '@deck.gl/proposals/layers',
      replacement: join(rootDir, 'modules/proposals/src/layers/index.ts')
    },
    // Use root dependencies
    {find: 'mjolnir.js', replacement: join(rootDir, './node_modules/mjolnir.js')},
    aliasScopedPackages('@luma.gl'),
    aliasScopedPackages('@math.gl'),
    {find: '@arcgis/core', replacement: join(rootDir, './node_modules/@arcgis/core')},
    aliasScopedPackages('@loaders.gl')
  ];

  warnMissingDependencies(exampleDir, rootDir, alias);

  return {
    resolve: {
      alias,
      dedupe: getInstalledPackages(exampleDir, EXAMPLE_PACKAGES)
    },
    define: {
      'process.env.GoogleMapsAPIKey': JSON.stringify(process.env.GoogleMapsAPIKey),
      'process.env.GoogleMapsMapId': JSON.stringify(process.env.GoogleMapsMapId),
      'process.env.MapboxAccessToken': JSON.stringify(process.env.MapboxAccessToken)
    },
    server: {
      open: true,
      port: 8080
    },
    worker: {format: 'es'},
    optimizeDeps: {
      // Preserve relative URLs in development: the codec modules' WASM files, and the workers
      // that these loaders.gl modules start with `new URL('../x-worker.js', import.meta.url)`.
      exclude: [
        'compress-utils',
        '@loaders.gl/pointclouds',
        '@loaders.gl/scene',
        '@loaders.gl/tables'
      ],
      esbuildOptions: {target: 'es2022'}
    }
  };
});
