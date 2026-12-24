// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

const {version: deckVersion} = require('../../modules/core/package.json');

/** The npm package that carries each library's version. */
const LIBRARY_PACKAGES = {
  'luma.gl': '@luma.gl/core',
  'loaders.gl': '@loaders.gl/core',
  'math.gl': '@math.gl/core',
  'react-map-gl': 'react-map-gl',
  'deck.gl-community': '@deck.gl-community/layers',
  'react-google-maps': '@vis.gl/react-google-maps'
};

/** Reads a package's latest version, or undefined when npm cannot be reached. */
async function fetchLatestVersion(packageName) {
  try {
    const response = await fetch(
      `https://registry.npmjs.org/-/package/${encodeURIComponent(packageName)}/dist-tags`,
      {signal: AbortSignal.timeout(5000)}
    );
    return response.ok ? (await response.json()).latest : undefined;
  } catch {
    return undefined;
  }
}

/** Gives the homepage the vis.gl library versions that are current when the site builds. */
module.exports = function libraryVersions() {
  return {
    name: 'library-versions',
    /** Reads all versions at the same time. */
    async loadContent() {
      const entries = await Promise.all(
        Object.entries(LIBRARY_PACKAGES).map(async ([library, packageName]) => [
          library,
          await fetchLatestVersion(packageName)
        ])
      );
      return {'deck.gl': deckVersion, ...Object.fromEntries(entries)};
    },
    /** Lets the homepage read the versions. */
    contentLoaded({content, actions}) {
      actions.setGlobalData(content);
    }
  };
};
