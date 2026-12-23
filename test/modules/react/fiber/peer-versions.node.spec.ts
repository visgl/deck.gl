// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import semver from 'semver';
import {expect, test} from 'vitest';

/** The `package.json` fields this test reads. */
type PackageJson = {
  version: string;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

/** `@deck.gl/react`'s manifest. */
const PACKAGE_JSON = resolve(import.meta.dirname, '../../../../modules/react/package.json');
/** The parsed `@deck.gl/react` manifest. */
const pkg = JSON.parse(readFileSync(PACKAGE_JSON, 'utf8')) as PackageJson;
/** Reads an installed dependency's manifest the way Node resolves it from the package. */
function readDependency(name: string): PackageJson {
  for (let dir = dirname(PACKAGE_JSON); ; dir = dirname(dir)) {
    const file = resolve(dir, 'node_modules', name, 'package.json');
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as PackageJson;
    if (dirname(dir) === dir) throw new Error(`${name} is not installed`);
  }
}

/**
 * Dependencies allowed a React peer range narrower than ours: the range each declares, and the
 * range it runs on, which the `test-react-min` CI job checks. Installs below the declared range
 * succeed with a peer warning from npm and pnpm. A changed declared range fails the test, so the
 * exception is checked again.
 */
const NARROWER_PEERS: Record<string, {declared: string; runsOn: string}> = {
  // react-reconciler 0.33 declares React 19.2, but deck.gl's renderer needs nothing newer than 19.0.
  'react-reconciler': {declared: '^19.2.0', runsOn: '^19.0.0'}
};
/** The CI workflow, whose `test-react-min` job runs the React tests on our lowest React. */
const WORKFLOW = resolve(import.meta.dirname, '../../../../.github/workflows/test.yml');

// A workspace install hoists one React for every package, so a dependency whose React peer range
// is narrower than ours would still install here, but fail with ERESOLVE for an app that installs
// the React version we declare as the minimum.
test('React peer ranges fit every dependency that peers on React', () => {
  const peers = pkg.peerDependencies ?? {};
  const checked: string[] = [];

  for (const [name, range] of Object.entries(pkg.dependencies ?? {})) {
    const dependency = readDependency(name);
    expect(semver.satisfies(dependency.version, range), `${name}@${dependency.version}`).toBe(true);

    for (const peer of ['react', 'react-dom']) {
      const required = dependency.peerDependencies?.[peer];
      if (!required) continue;
      expect(peers[peer], `${peer} peer`).toBeDefined();
      const exception = NARROWER_PEERS[name];
      if (exception) {
        expect(required, `${name}'s ${peer} peer changed; check it against the exception`).toBe(
          exception.declared
        );
      }
      expect(
        semver.subset(peers[peer], exception?.runsOn ?? required),
        `${peer} "${peers[peer]}" must fit ${name}'s "${required}"`
      ).toBe(true);
      checked.push(`${name}:${peer}`);
    }
  }

  expect(checked).toEqual([
    '@vis.gl/react-fiber:react',
    '@vis.gl/react-fiber:react-dom',
    'its-fine:react',
    'react-reconciler:react'
  ]);
  expect(semver.minVersion(peers['react-dom'])?.version).toBe(
    semver.minVersion(peers.react)?.version
  );
});

test('CI runs the React tests on the lowest React we accept', () => {
  const workflow = readFileSync(WORKFLOW, 'utf8');
  const job = workflow.slice(workflow.indexOf('test-react-min:'));
  const pinned = /react:'([\d.]+)'/.exec(job)?.[1];
  expect(pinned, 'test-react-min pins React').toBeDefined();
  expect(pinned).toBe(semver.minVersion(pkg.peerDependencies?.react ?? '')?.version);
});
