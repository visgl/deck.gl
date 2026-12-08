// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The deck.gl 9 to 10 codemods in scripts/codemods/v10, run on the fixtures of each folder.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

const require = createRequire(import.meta.url);
const jscodeshift = require('jscodeshift');

const CODEMODS = path.resolve(__dirname, '../../scripts/codemods/v10');
const entry = require(path.join(CODEMODS, 'index.cjs'));

/** The folders with a transform, such as `react`. */
const AREAS = fs
  .readdirSync(CODEMODS)
  .filter(name => fs.existsSync(path.join(CODEMODS, name, 'transform.cjs')));

/** Runs a transform on one input fixture and returns its output and what it reported. */
function run(
  area: string,
  name: string,
  transform = require(path.join(CODEMODS, area, 'transform.cjs'))
): {output: string | undefined; reports: string[]} {
  const reports: string[] = [];
  const source = fs.readFileSync(path.join(CODEMODS, area, 'fixtures/input', name), 'utf8');
  const output = transform(
    {path: name, source},
    {
      jscodeshift: jscodeshift.withParser('tsx'),
      report: (message: string) => reports.push(message)
    },
    {}
  );
  return {output, reports};
}

/** Every [area, fixture name] pair. */
const FIXTURES = AREAS.flatMap(area =>
  fs.readdirSync(path.join(CODEMODS, area, 'fixtures/input')).map(name => [area, name])
);

describe('v10 codemods', () => {
  it.each(FIXTURES)('%s transforms %s', (area, name) => {
    const expected = path.join(CODEMODS, area, 'fixtures/output', name);
    // A fixture with no output file is one the codemod leaves alone
    expect(run(area, name).output).toBe(
      fs.existsSync(expected) ? fs.readFileSync(expected, 'utf8') : undefined
    );
  });

  it.each(FIXTURES)('the entry point gives the same result for %s %s', (area, name) => {
    // With one area, running every transform equals running that area's
    if (AREAS.length === 1) {
      expect(run(area, name, entry)).toEqual(run(area, name));
    }
  });
});

describe('v10 react codemod', () => {
  it("wraps a map child in <Html behind> and keeps the map's own props", () => {
    const {output, reports} = run('react', '01-map-child.tsx');
    expect(output).toContain('<Html behind>');
    expect(output).toContain('{...viewState}');
    expect(output).toContain('interactive={false}');
    expect(reports).toEqual([]);
  });

  it('keeps optional chaining when it removes `.deck`', () => {
    expect(run('react', '02-jsx-classes.tsx').output).toContain(
      'deckRef.current?.pickObject({x, y})'
    );
  });

  it('reports what it leaves alone, with the line', () => {
    const {reports} = run('react', '04-left-for-you.tsx');
    expect(reports).toEqual([
      expect.stringMatching(
        /^04-left-for-you\.tsx:4 <ScatterplotLayer> is used as JSX and as a class/
      ),
      expect.stringMatching(/^04-left-for-you\.tsx:12 A map inside a view/),
      expect.stringMatching(/^04-left-for-you\.tsx:15 DeckGL has an expression among its children/),
      expect.stringMatching(/^04-left-for-you\.tsx:16 DeckGL has a function child/)
    ]);
  });

  it('leaves a file that does not import DeckGL alone', () => {
    expect(run('react', '05-unrelated.tsx')).toEqual({output: undefined, reports: []});
  });
});
