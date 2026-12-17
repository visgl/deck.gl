// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

const root = fileURLToPath(new URL('../../../../', import.meta.url));

export default defineConfig({
  base: './',
  resolve: {
    alias: {
      '@deck.gl/proposals/layers/filtered-scatterplot-layer/geographic-point-query-effect': resolve(
        root,
        'modules/proposals/src/layers/filtered-scatterplot-layer/geographic-point-query-effect'
      ),
      '@deck.gl/proposals/layers': resolve(root, 'modules/proposals/src/layers'),
      '@deck.gl/core/arrow': resolve(
        root,
        'modules/core/src/arrow/upstream-luma/arrow-converter.ts'
      ),
      '@deck.gl/core': resolve(root, 'modules/core/src'),
      '@deck.gl/layers': resolve(root, 'modules/layers/src'),
      '@deck.gl/geo-layers': resolve(root, 'modules/geo-layers/src'),
      '@deck.gl/extensions': resolve(root, 'modules/extensions/src')
    },
    dedupe: [
      '@luma.gl/core',
      '@luma.gl/engine',
      '@luma.gl/graph',
      '@luma.gl/shaders',
      'apache-arrow',
      'preact'
    ]
  },
  optimizeDeps: {exclude: ['@deck.gl/core'], noDiscovery: true}
});
