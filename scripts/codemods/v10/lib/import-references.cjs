// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/**
 * Finds the identifiers in a file that refer to one of its imports, with TypeScript's checker.
 * A codemod that renames an import needs this: a function can declare a variable, a parameter or
 * a type with the same name, and a type and a value can share a name. The checker resolves each
 * identifier as the compiler does, so the codemod does not have to model those rules.
 *
 * The file is checked on its own, without its imports or the standard library. That is enough to
 * tell which identifiers bind to an import of the file, and it needs no `tsconfig.json`.
 */

/** The `typescript` package of the project the codemod runs in, or null when it has none. */
let typescript;
/** Loads `typescript` once. A project without it gets null, and the caller reports that. */
function loadTypeScript() {
  if (typescript === undefined) {
    try {
      typescript = require('typescript');
    } catch {
      typescript = null;
    }
  }
  return typescript;
}

/** The name the in-memory file is checked under. TSX parses TypeScript, JavaScript and JSX. */
const FILE_NAME = '/codemod-input.tsx';

/**
 * @param {string} source The file's text.
 * @param {string} localName The name the import has in the file, such as `DeckGLRef`.
 * @param {(moduleName: string) => boolean} isModule Whether an import's module is the one meant.
 * @returns {{references: Set<number>, exports: Set<number>} | null} Offsets in `source` where an
 *   identifier that refers to the import starts: `references` for uses, `exports` for the local
 *   name of an `export {name}` specifier. Null when `typescript` can't be loaded.
 */
function findImportReferences(source, localName, isModule) {
  const ts = loadTypeScript();
  if (!ts) {
    return null;
  }
  const sourceFile = ts.createSourceFile(
    FILE_NAME,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  /** A compiler host that serves only the one file, from memory. */
  const host = {
    getSourceFile: fileName => (fileName === FILE_NAME ? sourceFile : undefined),
    getDefaultLibFileName: () => 'lib.d.ts',
    writeFile: () => {},
    getCurrentDirectory: () => '/',
    getCanonicalFileName: fileName => fileName,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: fileName => fileName === FILE_NAME,
    readFile: () => undefined
  };
  const program = ts.createProgram(
    [FILE_NAME],
    {noLib: true, noResolve: true, types: [], allowJs: true, jsx: ts.JsxEmit.Preserve},
    host
  );
  const checker = program.getTypeChecker();

  /** The symbols of the file's imports of `localName` from the module. */
  const imports = new Set();
  /** Start offsets of the import specifiers themselves, which are not uses. */
  const declarations = new Set();
  for (const statement of sourceFile.statements) {
    const bindings = ts.isImportDeclaration(statement) && statement.importClause?.namedBindings;
    if (
      bindings &&
      ts.isNamedImports(bindings) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      isModule(statement.moduleSpecifier.text)
    ) {
      for (const element of bindings.elements) {
        const symbol = element.name.text === localName && checker.getSymbolAtLocation(element.name);
        if (symbol) {
          imports.add(symbol);
          declarations.add(element.name.getStart(sourceFile));
        }
      }
    }
  }

  const references = new Set();
  const exports = new Set();
  /** Records `node` when it is an identifier that refers to one of the imports. */
  const visit = node => {
    if (ts.isIdentifier(node) && node.text === localName) {
      const start = node.getStart(sourceFile);
      const {parent} = node;
      if (ts.isExportSpecifier(parent)) {
        // `export {name}` or `export {name as other}`: the local name is the first identifier
        const isLocal = (parent.propertyName ?? parent.name) === node;
        if (isLocal && imports.has(checker.getExportSpecifierLocalTargetSymbol(parent))) {
          exports.add(start);
        }
      } else if (!declarations.has(start) && imports.has(checker.getSymbolAtLocation(node))) {
        references.add(start);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return {references, exports};
}

module.exports = {findImportReferences};
