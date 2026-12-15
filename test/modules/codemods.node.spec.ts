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

  it.each(FIXTURES)('%s changes nothing when run again on the output for %s', (area, name) => {
    const {output} = run(area, name);
    if (output === undefined) {
      return;
    }
    const transform = require(path.join(CODEMODS, area, 'transform.cjs'));
    const again = transform(
      {path: name, source: output},
      {jscodeshift: jscodeshift.withParser('tsx'), report: () => {}},
      {}
    );
    expect(again).toBeUndefined();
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

  it('moves widgets off the root import and reports removed exports', () => {
    const {output, reports} = run('react', '06-root-widgets.tsx');
    expect(output).toContain(
      "import {ZoomWidget, CompassWidget as Compass} from '@deck.gl/react/widgets';"
    );
    expect(reports).toEqual([
      expect.stringMatching(/:2 useWidget is removed from @deck\.gl\/react/),
      expect.stringMatching(/:3 DeckGLContextValue is removed from @deck\.gl\/react/)
    ]);
  });

  it('wraps only HTML elements and text, and reports children it does not recognize', () => {
    const {output, reports} = run('react', '07-unknown-children.tsx');
    // A custom or community layer is not HTML
    expect(output).toMatch(/<DeckGL>\s+<MyLayer id="mine"/);
    expect(output).toMatch(
      /<Html pointerEvents="none">\s+<div className="title">Title<\/div>\s+text\s+<\/Html>/
    );
    expect(reports.map(report => report.replace(/( is a|, as in) .*$/, ''))).toEqual([
      '07-unknown-children.tsx:13 <MyLayer>',
      '07-unknown-children.tsx:14 <EditableGeoJsonLayer>',
      '07-unknown-children.tsx:15 <layers.ScatterplotLayer>',
      '07-unknown-children.tsx:16 <Legend>',
      '07-unknown-children.tsx:17 A fragment',
      '07-unknown-children.tsx:20 <Html pointerEvents="none"> lets a pan start on this HTML'
    ]);
  });

  it('keeps one `Deck` binding in a file that already imports it', () => {
    const {output} = run('react', '08-existing-deck.tsx');
    expect(output!.match(/\bDeck\b[^G]*from '@deck\.gl\/core'/g)).toHaveLength(1);
    // The ref is found inside `deckRef ?? ownRef`
    expect(output).toContain('ownRef.current?.pickObject({x, y})');
  });

  it('keeps an alias of DeckGLRef as an alias of Deck', () => {
    const {output} = run('react', '09-ref-alias.tsx');
    expect(output).toContain("import type {Deck as R} from '@deck.gl/core';");
    expect(output).toContain('deckRef.current.redraw()');
  });

  it("imports Html from 'deck.gl' and reports its classes and a view's function child", () => {
    const {output, reports} = run('react', '10-umbrella.tsx');
    expect(output).toContain("import {DeckGL, ScatterplotLayer, MapView, Html} from 'deck.gl';");
    expect(reports).toEqual([
      expect.stringMatching(/:2 <ScatterplotLayer> from 'deck\.gl' is a class/),
      expect.stringMatching(/:2 <MapView> from 'deck\.gl' is a class/),
      expect.stringMatching(/:8 A view has a function child/),
      expect.stringMatching(/:11 <Html pointerEvents="none"> lets a pan start/)
    ]);
  });

  it('turns a re-export of the default export into the named one', () => {
    expect(run('react', '11-re-export.tsx').output).toBe(
      "export {DeckGL as default} from '@deck.gl/react';\nexport {DeckGL as Deck9} from 'deck.gl';\n"
    );
  });

  it('moves imports and types in a file that does not import DeckGL', () => {
    const {output, reports} = run('react', '12-no-root.tsx');
    expect(output).toContain("import {ZoomWidget} from '@deck.gl/react/widgets';");
    expect(output).toContain('React.RefObject<Deck>');
    expect(reports).toEqual([expect.stringMatching(/:2 useWidget is removed/)]);
  });

  it('removes `.deck` from a ref on `this` or on props', () => {
    const {output} = run('react', '13-object-refs.tsx');
    expect(output).not.toContain('.deck.');
    expect(output).toContain('this.props.deckRef.current?.redraw()');
  });

  it("drops the map's camera props, which deck.gl 9 replaced, and reports spread props", () => {
    const {output, reports} = run('react', '26-map-camera-props.tsx');
    expect(output).toMatch(
      /\{viewState => <Map\s+\{\.\.\.viewState\}\s+maxZoom=\{12\}\s+mapStyle=/
    );
    expect(output).not.toContain('zoom={3}');
    expect(output).not.toContain('viewState={viewState} zoom');
    expect(output).toContain('<Map {...viewState} {...mapProps} interactive={false} />');
    expect(reports).toEqual([expect.stringMatching(/:12 <Map> spreads props/)]);
  });

  it('adds Html once to a file with two DeckGL elements', () => {
    const {output} = run('react', '27-html-expressions.tsx');
    expect(output).toContain("import {DeckGL, Html} from '@deck.gl/react';");
  });

  it('passes input through <Html> only where nothing in it can take input', () => {
    // Static text can't take input, so a pan still starts on it, as in deck.gl 9
    const expressions = run('react', '27-html-expressions.tsx').output;
    expect(expressions).toContain('<Html pointerEvents="none">\n        <div className="label">');
    // An expression among the children may render a control
    expect(expressions).toContain('<Html>\n        <div className="panel">{children}</div>');
    expect(run('react', '03-html-children.tsx').output).toContain('<Html>\n');
    // A button takes input
    const {output, reports} = run('react', '14-interactive-html.tsx');
    expect(output).toContain('<Html>\n        <button onClick={onReset}>Reset</button>');
    expect(reports).toEqual([]);
    // A component inside the HTML may take input: the codemod can't see what it renders
    expect(run('react', '17-taken-names.tsx').output).toContain('<DeckHtml>\n');
  });

  it("names the function child's parameter so it does not hide the app's viewState", () => {
    expect(run('react', '15-view-state-name.tsx').output).toContain(
      '{deckViewState => <Map {...deckViewState} mapStyle={viewState.mapStyle}'
    );
  });

  it('adds a named import beside a namespace import, not into it', () => {
    const {output, reports} = run('react', '16-namespace-import.tsx');
    expect(output).toContain("import * as components from '@deck.gl/react/layers';");
    expect(output).toContain("import {ScatterplotLayer} from '@deck.gl/react/layers';");
    expect(reports, 'a namespace of components needs no change').toEqual([]);
  });

  it('uses other names when the file already has its own Html and Deck', () => {
    const {output} = run('react', '17-taken-names.tsx');
    expect(output).toContain("import {DeckGL, Html as DeckHtml} from '@deck.gl/react';");
    expect(output).toContain("import type {Deck as DeckInstance} from '@deck.gl/core';");
    expect(output).toContain('React.useRef<DeckInstance>(null)');
    expect(output).toContain('<DeckHtml>');
  });

  it('renames DeckGLRef only where it is the imported type', () => {
    const {output} = run('react', '18-ref-shadow.tsx');
    expect(output).toContain('React.useRef<Deck>(null)');
    // A variable of the same name does not hide the type, and is not the type
    expect(output).toContain('export function describe(ref: Deck) {');
    expect(output).toContain("const DeckGLRef = 'a label';\n  const deck: Deck = ref;");
    expect(output).toContain('return deck ? DeckGLRef.length : 0;');
    // A type the function declares itself does hide it
    expect(output).toContain('type DeckGLRef = {title: string};\n  const card: DeckGLRef =');
    expect(output).toContain('export type {Deck as DeckGLRef};');
  });

  it('renames DeckGLRef in a default export and an interface that extends it', () => {
    const {output} = run('react', '23-default-type-export.tsx');
    expect(output).toContain('export interface Handle extends Deck {');
    expect(output).toContain('export default Deck;');
  });

  it('keeps `export {type}` a type export, and leaves `typeof` of a value alone', () => {
    const {output} = run('react', '24-type-export-and-typeof.tsx');
    expect(output).toContain('export {type Deck as DeckGLRef};');
    expect(output).toContain('const copy: typeof DeckGLRef = {label: DeckGLRef.label};');
    expect(output).toContain('export type Handle = Deck;');
  });

  it('resolves DeckGLRef as the compiler does, in scopes a syntax check would miss', () => {
    const {output} = run('react', '25-ref-type-scopes.tsx');
    // The import's uses are renamed
    expect(output).toContain('{DeckGLRef}: {DeckGLRef: string}, ref: Deck)');
    expect(output).toContain('export function fromLoop(refs: Deck[]) {');
    expect(output).toContain('export function fromCatch(run: () => Deck) {');
    expect(output).toContain('Record<string, Deck> & {DeckGLRef?: Deck}');
    // A destructured parameter, a loop variable, a catch binding, a type parameter, a key and a
    // property of the same name are not
    expect(output).toContain('for (const DeckGLRef of refs) {');
    expect(output).toContain('} catch (DeckGLRef) {\n    return DeckGLRef;');
    expect(output).toContain('fromGeneric<DeckGLRef extends string>(value: DeckGLRef): DeckGLRef');
    expect(output).toContain("export const labels = {DeckGLRef: 'ref'};");
    expect(output).toContain('export const label = labels.DeckGLRef;');
  });

  it('finds the references to an import, and none for another module', () => {
    const {findImportReferences} = require(path.join(CODEMODS, 'lib/import-references.cjs'));
    const source = "import type {Ref} from 'a';\nexport type {Ref};\nlet ref: Ref;\n";
    const found = findImportReferences(source, 'Ref', (name: string) => name === 'a');
    expect([...found.references]).toEqual([source.lastIndexOf('Ref')]);
    expect([...found.exports]).toEqual([source.indexOf('Ref', source.indexOf('export'))]);
    const other = findImportReferences(source, 'Ref', (name: string) => name === 'b');
    expect(other.references.size + other.exports.size).toBe(0);
  });

  it('follows a ref through `!`, `as` and useCallback, and reports one it cannot follow', () => {
    const {output, reports} = run('react', '22-wrapped-ref-values.tsx');
    expect(output).not.toContain('.deck.');
    expect(reports).toEqual([expect.stringMatching(/:27 The codemod could not tell which ref/)]);
  });

  it('imports Deck when DeckGLRef was imported under the name Deck', () => {
    expect(run('react', '19-ref-as-deck.tsx').output).toContain(
      "import type {Deck} from '@deck.gl/core';"
    );
  });

  it('removes `.deck` for a callback ref, and only in the class that passes the ref', () => {
    const {output} = run('react', '20-callback-and-class-refs.tsx');
    expect(output).toContain('const redraw = () => deckRef.current.redraw();');
    expect(
      output.match(/this\.deckRef\.current\.redraw\(\)/g),
      'the class with DeckGL'
    ).toHaveLength(1);
    expect(
      output.match(/this\.deckRef\.current\.deck\.redraw\(\)/g),
      'the other class'
    ).toHaveLength(1);
  });

  it('keeps `.deck` and reports a callback ref that stores a shape of its own', () => {
    const {output, reports} = run('react', '21-wrapped-callback-ref.tsx');
    expect(output).toContain('wrapperRef.current.deck.pickObject({x, y})');
    expect(reports).toEqual([expect.stringMatching(/:10 A callback ref of DeckGL stores/)]);
  });

  it('removes `.deck` behind `!` and `as`, from a destructured field and a variable', () => {
    const {output, reports} = run('react', '28-ref-reads.tsx');
    expect(output).toContain('const redraw = () => deckRef.current!.redraw();');
    expect(output).toContain('(deckRef.current as any).pickObject({x, y})');
    expect(output).toContain('const deck = deckRef.current;');
    expect(output).toContain('return current?.width;');
    // A variable assigned again, and another component's variable of the same name, keep `deck`
    expect(output!.match(/return current\.deck;/g)).toHaveLength(2);
    expect(reports).toEqual([
      expect.stringMatching(/:17 This reads deck from the DeckGL ref/),
      expect.stringMatching(/:22 current holds the DeckGL ref's value and is assigned again/)
    ]);
  });

  it('follows a callback ref passed by name, and reports one that stores elsewhere', () => {
    const {output, reports} = run('react', '29-named-callback-ref.tsx');
    expect(output).toContain('const redraw = () => deckRef.current?.redraw();');
    expect(output).toContain('onClick={() => deckRef.current.redraw()}');
    expect(output).toContain('wrapper.deck.redraw()');
    expect(reports).toEqual([expect.stringMatching(/:24 The codemod could not tell which ref/)]);
  });

  it('keeps pointer input for content that scrolls, has a title or takes focus', () => {
    const {output, reports} = run('react', '30-html-pointer-input.tsx');
    expect(output!.match(/<Html pointerEvents="none">/g)).toHaveLength(1);
    expect(output).toContain(
      '<Html pointerEvents="none">\n        <div style={{overflow: \'hidden\'}}>'
    );
    expect(reports).toEqual([expect.stringMatching(/:35 <Html pointerEvents="none"> lets a pan/)]);
  });

  it('reports nothing about a map that is already inside <Html>', () => {
    const transform = require(path.join(CODEMODS, 'react', 'transform.cjs'));
    /** Reports from running the codemod on its own output for a map child. */
    const reports: string[] = [];
    transform(
      {path: '01-map-child.tsx', source: run('react', '01-map-child.tsx').output},
      {
        jscodeshift: jscodeshift.withParser('tsx'),
        report: (message: string) => reports.push(message)
      },
      {}
    );
    expect(reports).toEqual([]);
  });

  it('leaves a file that does not import DeckGL alone', () => {
    expect(run('react', '05-unrelated.tsx')).toEqual({output: undefined, reports: []});
  });
});
