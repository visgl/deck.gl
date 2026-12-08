// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// The deck.gl 9 to 10 React codemod, run on each fixture in scripts/codemods/react-v10/fixtures.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

const require = createRequire(import.meta.url);
const jscodeshift = require('jscodeshift');
const transform = require('../../../scripts/codemods/react-v10/transform.cjs');

const FIXTURES = path.resolve(__dirname, '../../../scripts/codemods/react-v10/fixtures');

/** Runs the codemod on one input fixture and returns its output and what it reported. */
function run(name: string): {output: string | undefined; reports: string[]} {
  const reports: string[] = [];
  const output = transform(
    {path: name, source: fs.readFileSync(path.join(FIXTURES, 'input', name), 'utf8')},
    {jscodeshift: jscodeshift.withParser('tsx'), report: (message: string) => reports.push(message)}
  );
  return {output, reports};
}

describe('react-v10 codemod', () => {
  it.each(fs.readdirSync(path.join(FIXTURES, 'input')))('transforms %s', name => {
    const expected = path.join(FIXTURES, 'output', name);
    // A fixture with no output file is one the codemod leaves alone
    expect(run(name).output).toBe(
      fs.existsSync(expected) ? fs.readFileSync(expected, 'utf8') : undefined
    );
  });

  it("wraps a map child in <Html behind> and keeps the map's own props", () => {
    const {output, reports} = run('01-map-child.tsx');
    expect(output).toContain('<Html behind>');
    expect(output).toContain('{...viewState}');
    expect(output).toContain('interactive={false}');
    expect(reports).toEqual([]);
  });

  it('keeps optional chaining when it removes `.deck`', () => {
    expect(run('02-jsx-classes.tsx').output).toContain('deckRef.current?.pickObject({x, y})');
  });

  it('reports what it leaves alone, with the line', () => {
    const {reports} = run('04-left-for-you.tsx');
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
    expect(run('05-unrelated.tsx')).toEqual({output: undefined, reports: []});
  });
});
