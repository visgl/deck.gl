// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

const {rm} = require('node:fs/promises');
const {resolve} = require('node:path');

/**
 * Drops generated assets copied from the former v10 test asset directory.
 * @returns {import('@docusaurus/types').Plugin}
 */
module.exports = function excludeLegacyV10TestAssets() {
  return {
    name: 'exclude-legacy-v10-test-assets',
    /** Cleans the publish output while preserving any files in the source checkout. */
    async postBuild({outDir}) {
      await rm(resolve(outDir, 'v10-examples'), {recursive: true, force: true});
    }
  };
};
