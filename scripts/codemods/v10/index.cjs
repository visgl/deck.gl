// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/**
 * The deck.gl 9 to 10 codemods, as one jscodeshift transform. It runs every transform in
 * `TRANSFORMS` on each file, in order, each on the output of the one before.
 *
 *   npx jscodeshift --parser tsx -t scripts/codemods/v10/index.cjs src
 *
 * See README.md in this folder for what each transform does and how to get this folder.
 */

/** The transforms, in the order they run. Add a new area's transform here. */
const TRANSFORMS = [require('./react/transform.cjs')];

/**
 * @param {import('jscodeshift').FileInfo} file
 * @param {import('jscodeshift').API} api
 * @param {import('jscodeshift').Options} options
 * @returns {string | undefined} The new source, or undefined when no transform changed the file.
 */
function transform(file, api, options) {
  let source = file.source;
  for (const run of TRANSFORMS) {
    const output = run({...file, source}, api, options);
    // A transform returns undefined when it leaves the file alone
    if (typeof output === 'string') {
      source = output;
    }
  }
  return source === file.source ? undefined : source;
}

module.exports = transform;
module.exports.parser = 'tsx';
