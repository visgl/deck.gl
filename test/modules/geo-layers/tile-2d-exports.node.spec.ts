// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import ts from 'typescript';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {expect, it} from 'vitest';

it('keeps classic tileset exports prefixed and supported in both entry points', () => {
  for (const path of ['modules/geo-layers/src/index.ts', 'modules/main/src/index.ts']) {
    const file = ts.createSourceFile(
      path,
      readFileSync(resolve(path), 'utf8'),
      ts.ScriptTarget.Latest,
      true
    );
    const names = new Map(
      file.statements
        .filter(ts.isExportDeclaration)
        .flatMap(node =>
          node.exportClause && ts.isNamedExports(node.exportClause)
            ? node.exportClause.elements.map(element => [element.name.text, element] as const)
            : []
        )
    );
    for (const name of [
      'Tileset2D',
      'Tile2DHeader',
      'TileLoadProps',
      'Tileset2DProps',
      'Tileset2DAdapter',
      'Tileset2DListener',
      'Tileset2DTileContext',
      'Tileset2DTraversalContext',
      'RefinementStrategy'
    ]) {
      expect(names.has(name), path + ' exports ' + name).toBe(false);
      const classic = names.get('_' + name);
      expect(classic, path + ' missing _' + name).toBeDefined();
      expect(ts.getJSDocDeprecatedTag(classic!)).toBeUndefined();
    }
  }
});

it('keeps MVTLayer supported', () => {
  const path = resolve('modules/geo-layers/src/mvt-layer/mvt-layer.ts');
  const mvt = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  const mvtClass = mvt.statements
    .filter(ts.isClassDeclaration)
    .find(node => node.name?.text === 'MVTLayer')!;
  expect(ts.getJSDocDeprecatedTag(mvtClass)).toBeUndefined();
});
