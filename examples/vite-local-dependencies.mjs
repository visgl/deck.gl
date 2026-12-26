// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {existsSync, readFileSync} from 'fs';
import {join} from 'path';

/**
 * Reads the version of the package in a directory.
 * @param {string} packageDir - The package's directory
 * @returns {string | null} The version, or `null` when the package is not installed there
 */
function readPackageVersion(packageDir) {
  const packageJsonPath = join(packageDir, 'package.json');
  return existsSync(packageJsonPath)
    ? JSON.parse(readFileSync(packageJsonPath, 'utf8')).version
    : null;
}

/**
 * Whether one of the aliases resolves a package.
 * @param {string} packageName - The package's name
 * @param {{find: string | RegExp}[]} alias - The Vite aliases
 * @returns {boolean} `true` when an alias matches the package name
 */
function isAliased(packageName, alias) {
  return alias.some(({find}) =>
    typeof find === 'string' ? find === packageName : find.test(packageName)
  );
}

/**
 * Lists the packages to resolve from the example even when the deck.gl sources under `modules/`
 * import them. Only installed packages are listed, so an example without its own copy still uses
 * the repo root's, and installing one changes the config hash, which makes Vite rebuild a
 * dependency cache that was built against the root copy.
 * @param {string} exampleDir - The example's directory
 * @param {string[]} packageNames - The packages that must have a single copy
 * @returns {string[]} The packages to pass to `resolve.dedupe`
 */
export function getInstalledPackages(exampleDir, packageNames) {
  return packageNames.filter(name => readPackageVersion(join(exampleDir, 'node_modules', name)));
}

/**
 * Warns about dependencies missing from the example's `node_modules`, which silently resolve to
 * the repo root's copies.
 * @param {string} exampleDir - The example's directory
 * @param {string} rootDir - The deck.gl repo root
 * @param {{find: string | RegExp}[]} alias - The Vite aliases, whose packages are not checked
 */
export function warnMissingDependencies(exampleDir, rootDir, alias) {
  const packageJsonPath = join(exampleDir, 'package.json');
  if (!existsSync(packageJsonPath)) {
    return;
  }
  const {dependencies = {}} = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
  const missing = Object.keys(dependencies)
    .filter(name => !isAliased(name, alias))
    .filter(name => !readPackageVersion(join(exampleDir, 'node_modules', name)))
    .map(name => {
      const rootVersion = readPackageVersion(join(rootDir, 'node_modules', name));
      return rootVersion ? `${name} (falls back to repo root ${rootVersion})` : name;
    });
  if (missing.length) {
    // biome-ignore lint/suspicious/noConsole: a startup warning for the developer running the example
    console.warn(
      `\x1b[33mMissing from ${join(exampleDir, 'node_modules')}:\n  ${missing.join('\n  ')}\n` +
        'Run `yarn` in the example, then `yarn start-local --force`.\x1b[0m'
    );
  }
}
