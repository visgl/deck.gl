// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/**
 * jscodeshift transform that moves an app from deck.gl 9's `@deck.gl/react` to deck.gl 10's.
 *
 *   npx jscodeshift --parser tsx -t scripts/codemods/v10/react/transform.cjs src
 *
 * `../index.cjs` runs it with the other deck.gl 10 codemods.
 *
 * It makes the edits that need no judgment:
 * - `import DeckGL from '@deck.gl/react'` becomes the named import, and so does a re-export
 * - layer, view and widget classes used as JSX are imported from the `@deck.gl/react` subpaths
 * - widget components imported from `@deck.gl/react` are imported from `@deck.gl/react/widgets`
 * - a react-map-gl map that is a child of `DeckGL` moves into `<Html behind>`
 * - HTML elements and text that are children of `DeckGL` move into `<Html>`, with
 *   `pointerEvents="none"` when nothing in them can take input, so a pan still starts on them
 * - `ref.current.deck` becomes `ref.current`, also behind `!` or `as`, through a callback ref
 *   passed by name, and in a variable or a destructured `deck` read from `ref.current`
 * - `DeckGLRef` becomes `Deck` where TypeScript's checker resolves the name to the import
 * - a file without `DeckGL` gets the import and type changes too
 * - the `ContextProvider` prop is removed
 *
 * It reports what it leaves for you, with the file and line: function children, expressions and
 * components it does not know among `DeckGL`'s children, maps inside a view, classes used both
 * as JSX and with `new`, classes from `deck.gl` used as JSX, removed exports, refs it can't
 * follow, callback refs that store something other than their argument, and each `<Html>` it
 * gives `pointerEvents="none"`.
 *
 * Running it again on its own output changes nothing.
 *
 * See docs/developer-guide/react/migrate-from-deckgl-react.md.
 */

const {findImportReferences} = require('../lib/import-references.cjs');

/** Packages that export the `DeckGL` root in deck.gl 9. */
const ROOT_SOURCES = new Set(['@deck.gl/react', 'deck.gl']);

/** deck.gl packages whose classes have components, and the `@deck.gl/react` subpath for each. */
const COMPONENT_SUBPATHS = {
  '@deck.gl/layers': '@deck.gl/react/layers',
  '@deck.gl/geo-layers': '@deck.gl/react/geo-layers',
  '@deck.gl/aggregation-layers': '@deck.gl/react/aggregation-layers',
  '@deck.gl/mesh-layers': '@deck.gl/react/mesh-layers',
  '@deck.gl/widgets': '@deck.gl/react/widgets',
  '@deck.gl/core': '@deck.gl/react/core'
};

/** Exports of deck.gl 9's `@deck.gl/react` that deck.gl 10 removes, with what replaces each. */
const REMOVED_EXPORTS = {
  useWidget: 'wrap the widget class with createWidgetComponent from @deck.gl/react',
  DeckGLContext: 'use the useDeck, useViewState and useProjection hooks',
  DeckGLContextValue: 'use the useDeck, useViewState and useProjection hooks'
};

/** What the `deck.gl` package exports from `@deck.gl/react`, which are not classes. */
const UMBRELLA_REACT_EXPORTS = new Set(['DeckGL', 'Html']);

/** Packages whose default or `Map` export is a react-map-gl map. */
const MAP_SOURCE = /^(react-map-gl(\/.*)?|@vis\.gl\/react-(maplibre|mapbox))$/;

/** The camera props of a react-map-gl map, which deck.gl 9 set on a map child of `DeckGL`. */
const MAP_CAMERA_PROPS = new Set([
  'viewState',
  'longitude',
  'latitude',
  'zoom',
  'pitch',
  'bearing'
]);

/** The imported names that are a map component. */
const MAP_NAMES = new Set(['default', 'Map', 'StaticMap']);

/**
 * @param {import('jscodeshift').FileInfo} file
 * @param {import('jscodeshift').API} api
 * @returns {string | undefined} The new source, or undefined when nothing changed.
 */
function transform(file, api) {
  const j = api.jscodeshift;
  const root = j(file.source);
  let changed = false;

  /** Reports a step left for the developer. */
  const report = (node, message) => {
    const line = node && node.loc ? `:${node.loc.start.line}` : '';
    api.report(`${file.path}${line} ${message}`);
  };

  /** Local name -> {source, imported} for every import binding in the file. */
  const bindings = new Map();
  root.find(j.ImportDeclaration).forEach(path => {
    for (const specifier of path.node.specifiers || []) {
      const imported =
        specifier.type === 'ImportDefaultSpecifier'
          ? 'default'
          : specifier.type === 'ImportSpecifier'
            ? specifier.imported.name
            : '*';
      bindings.set(specifier.local.name, {source: path.node.source.value, imported});
    }
  });

  // --- The root: a named import ---------------------------------------------------------------
  /** Local names of the `DeckGL` root. */
  const rootNames = new Set();
  /** The package the root is imported from, which `Html` is then imported from too. */
  let rootSource = '@deck.gl/react';
  root
    .find(j.ImportDeclaration)
    .filter(path => ROOT_SOURCES.has(path.node.source.value))
    .forEach(path => {
      path.node.specifiers = (path.node.specifiers || []).map(specifier => {
        if (specifier.type === 'ImportDefaultSpecifier') {
          rootNames.add(specifier.local.name);
          rootSource = path.node.source.value;
          changed = true;
          return j.importSpecifier(j.identifier('DeckGL'), j.identifier(specifier.local.name));
        }
        if (specifier.type === 'ImportSpecifier' && specifier.imported.name === 'DeckGL') {
          rootNames.add(specifier.local.name);
          rootSource = path.node.source.value;
        }
        return specifier;
      });
    });
  // `export {default} from '@deck.gl/react'`: the root is a named export now
  root
    .find(j.ExportNamedDeclaration)
    .filter(path => path.node.source && ROOT_SOURCES.has(path.node.source.value))
    .forEach(path => {
      path.node.specifiers = (path.node.specifiers || []).map(specifier => {
        if (specifier.local && specifier.local.name === 'default') {
          changed = true;
          // A new node: the parser can share one node between `local` and `exported`
          return j.exportSpecifier.from({
            local: j.identifier('DeckGL'),
            exported: j.identifier(specifier.exported.name)
          });
        }
        return specifier;
      });
    });

  /** Names of the classes, functions, variables and types the file declares itself. */
  const declared = new Set();
  for (const type of [
    j.VariableDeclarator,
    j.FunctionDeclaration,
    j.ClassDeclaration,
    j.TSTypeAliasDeclaration,
    j.TSInterfaceDeclaration
  ]) {
    root.find(type).forEach(path => {
      if (path.node.id && path.node.id.type === 'Identifier') {
        declared.add(path.node.id.name);
      }
    });
  }
  /** Whether the file already uses `name` for an import or a declaration of its own. */
  const isTaken = name => bindings.has(name) || declared.has(name);
  /** `name`, or `fallback` when the file already uses `name` for something else. */
  const freeName = (name, fallback) => (isTaken(name) ? fallback : name);

  /**
   * Adds `name` to the import from `source`, creating the import after the last one if needed.
   * `local` is the name it is imported as, when that differs.
   */
  const addImport = (source, name, {type = false, local = name} = {}) => {
    const specifier = () =>
      local === name
        ? j.importSpecifier(j.identifier(name))
        : j.importSpecifier(j.identifier(name), j.identifier(local));
    const existing = root
      .find(j.ImportDeclaration)
      .filter(
        path =>
          path.node.source.value === source &&
          type === (path.node.importKind === 'type') &&
          // `import * as ns, {name}` is not valid, so a namespace import gets its own declaration
          !(path.node.specifiers || []).some(s => s.type === 'ImportNamespaceSpecifier')
      );
    if (existing.size()) {
      const node = existing.get().node;
      const has = node.specifiers.some(
        s =>
          s.type === 'ImportSpecifier' &&
          s.imported.name === name &&
          // A specifier this transform added has no `local` when it equals the imported name
          (s.local || s.imported).name === local
      );
      if (!has) {
        node.specifiers.push(specifier());
      }
      return;
    }
    const declaration = j.importDeclaration([specifier()], j.literal(source));
    if (type) {
      declaration.importKind = 'type';
    }
    root.find(j.ImportDeclaration).at(-1).insertAfter(declaration);
  };

  // --- Layer, view and widget classes used as JSX: import the component -----------------------
  root
    .find(j.ImportDeclaration)
    .filter(path => path.node.source.value in COMPONENT_SUBPATHS && path.node.importKind !== 'type')
    .forEach(path => {
      const subpath = COMPONENT_SUBPATHS[path.node.source.value];
      const kept = [];
      for (const specifier of path.node.specifiers || []) {
        const local = specifier.local.name;
        const asJsx = root.find(j.JSXIdentifier, {name: local}).size();
        const elsewhere = root
          .find(j.Identifier, {name: local})
          // JSX names are identifiers too; count only uses as a value or a type
          .filter(p => p.node.type === 'Identifier' && p.parent.node.type !== 'ImportSpecifier')
          .size();
        if (specifier.type !== 'ImportSpecifier' || specifier.importKind === 'type' || !asJsx) {
          kept.push(specifier);
        } else if (elsewhere) {
          kept.push(specifier);
          report(
            specifier,
            `<${local}> is used as JSX and as a class. Import the component from '${subpath}' under another name for the JSX.`
          );
        } else {
          addImport(subpath, specifier.imported.name, {local});
          bindings.set(local, {source: subpath, imported: specifier.imported.name});
          changed = true;
        }
      }
      if (kept.length) {
        path.node.specifiers = kept;
      } else {
        j(path).remove();
      }
    });

  // --- Classes from `deck.gl` used as JSX: reported, since the package does not say their module
  root
    .find(j.ImportDeclaration)
    .filter(path => path.node.source.value === 'deck.gl' && path.node.importKind !== 'type')
    .forEach(path => {
      for (const specifier of path.node.specifiers || []) {
        if (
          specifier.type === 'ImportSpecifier' &&
          !UMBRELLA_REACT_EXPORTS.has(specifier.imported.name) &&
          root.find(j.JSXIdentifier, {name: specifier.local.name}).size()
        ) {
          report(
            specifier,
            `<${specifier.local.name}> from 'deck.gl' is a class. Import its component from the '@deck.gl/react' subpath for its module: '@deck.gl/react/layers' and the other layer subpaths, '/core' for views, '/widgets' for widgets.`
          );
        }
      }
    });

  // --- Exports that moved or were removed, and `DeckGLRef`, which is the `Deck` instance -------
  root
    .find(j.ImportDeclaration)
    .filter(path => ROOT_SOURCES.has(path.node.source.value))
    .forEach(path => {
      const kept = [];
      for (const specifier of path.node.specifiers) {
        const imported = specifier.type === 'ImportSpecifier' ? specifier.imported.name : null;
        const local = specifier.local.name;
        if (imported === 'DeckGLRef') {
          /** The `Deck` class the file already imports, which the type can reuse. */
          const deckBinding = bindings.get('Deck');
          const importsDeck =
            deckBinding &&
            deckBinding.imported === 'Deck' &&
            /^(@deck\.gl\/core|deck\.gl)$/.test(deckBinding.source);
          /**
           * The name the file uses for the type from here on. An alias keeps its name. `DeckGLRef`
           * becomes `Deck`, or `DeckInstance` when the file uses `Deck` for something else.
           */
          const name =
            local !== 'DeckGLRef' ? local : importsDeck ? 'Deck' : freeName('Deck', 'DeckInstance');
          if (local === 'DeckGLRef') {
            // TypeScript's checker says which `DeckGLRef` identifiers are this import. A function
            // can declare its own `DeckGLRef`, and a variable can share the type's name.
            const uses = findImportReferences(file.source, 'DeckGLRef', source =>
              ROOT_SOURCES.has(source)
            );
            if (!uses) {
              report(
                specifier,
                "DeckGLRef is left as it is: the codemod needs the typescript package to rename it. Install typescript, or replace DeckGLRef with Deck from '@deck.gl/core'."
              );
              kept.push(specifier);
              continue;
            }
            root
              .find(j.Identifier, {name: 'DeckGLRef'})
              .filter(p => uses.references.has(p.node.start))
              .forEach(p => {
                p.node.name = name;
              });
            // `export type {DeckGLRef}` keeps exporting that name
            root
              .find(j.ExportSpecifier)
              .filter(p => uses.exports.has(p.node.local.start))
              .forEach(p => {
                /** The new specifier, which stays a type export in `export {type DeckGLRef}`. */
                const renamed = j.exportSpecifier.from({
                  local: j.identifier(name),
                  exported: j.identifier(p.node.exported.name)
                });
                if (p.node.exportKind) {
                  renamed.exportKind = p.node.exportKind;
                }
                p.replace(renamed);
              });
          }
          // A file that already imports `Deck` keeps that one binding
          if (!(name === 'Deck' && importsDeck)) {
            addImport('@deck.gl/core', 'Deck', {type: true, local: name});
          }
          changed = true;
        } else if (
          path.node.source.value === '@deck.gl/react' &&
          imported &&
          !(imported in REMOVED_EXPORTS) &&
          /Widget$/.test(imported)
        ) {
          addImport('@deck.gl/react/widgets', imported, {local});
          bindings.set(local, {source: '@deck.gl/react/widgets', imported});
          changed = true;
        } else {
          if (imported && imported in REMOVED_EXPORTS) {
            report(
              specifier,
              `${imported} is removed from ${path.node.source.value}: ${REMOVED_EXPORTS[imported]}.`
            );
          }
          kept.push(specifier);
        }
      }
      if (kept.length) {
        path.node.specifiers = kept;
      } else {
        j(path).remove();
      }
    });

  // --- `DeckGL` elements ----------------------------------------------------------------------
  /** The identifier a JSX name starts with: `layers` for `<layers.ScatterplotLayer>`. */
  const rootIdentifier = name => {
    while (name.type === 'JSXMemberExpression') {
      name = name.object;
    }
    return name.type === 'JSXIdentifier' ? name.name : null;
  };
  /** Whether a JSX element is a deck.gl layer, view, widget or the root. */
  const isDeckElement = element => {
    const binding = bindings.get(rootIdentifier(element.openingElement.name));
    return Boolean(binding && /^(@deck\.gl\/|deck\.gl$)/.test(binding.source));
  };
  /** Whether a JSX element is an HTML or SVG element, such as `<div>`. */
  const isHtmlElement = element => {
    const name = element.openingElement.name;
    return name.type === 'JSXIdentifier' && /^[a-z]/.test(name.name);
  };
  /** A JSX element's name as written. */
  const nameOf = element => j(element.openingElement.name).toSource();
  /** Whether a JSX element is a react-map-gl map. */
  const isMapElement = element => {
    const name = element.openingElement.name;
    const binding = name.type === 'JSXIdentifier' ? bindings.get(name.name) : null;
    return Boolean(binding && MAP_SOURCE.test(binding.source) && MAP_NAMES.has(binding.imported));
  };
  const jsx = (name, attributes, children) =>
    j.jsxElement(
      j.jsxOpeningElement(j.jsxIdentifier(name), attributes),
      j.jsxClosingElement(j.jsxIdentifier(name)),
      children
    );
  const newline = () => j.jsxText('\n');
  /** The file's import of `Html`, if it has one from a deck.gl package. */
  const htmlBinding = [...bindings].find(
    ([, binding]) => binding.imported === 'Html' && ROOT_SOURCES.has(binding.source)
  );
  /** The name `Html` is used under: `DeckHtml` when the file uses `Html` for something else. */
  const htmlName = htmlBinding ? htmlBinding[0] : freeName('Html', 'DeckHtml');
  /** Imports `Html` under {@link htmlName}, unless the file already does. */
  const importHtml = () => {
    if (!htmlBinding) {
      addImport(rootSource, 'Html', {local: htmlName});
    }
  };
  /**
   * The JSX attribute `pointerEvents="none"`. It is parsed from source, so it prints with the
   * double quotes JSX attributes are written with, whatever quote the output uses for strings.
   */
  const pointerEventsNone = () =>
    j('<a pointerEvents="none" />').find(j.JSXAttribute).get().node;
  /** HTML elements that take pointer input. */
  const INPUT_ELEMENTS = new Set(['a', 'button', 'input', 'select', 'textarea', 'label']);
  /** Props that need the pointer: a `title` tooltip, focus, editing and dragging. */
  const INPUT_PROPS = new Set(['title', 'tabIndex', 'contentEditable', 'draggable']);
  /** Overflow values that leave nothing to scroll. */
  const NO_SCROLL = new Set(['visible', 'hidden', 'clip']);
  /** Whether a JSX attribute needs the pointer: an event handler, or one of {@link INPUT_PROPS}. */
  const isInputAttribute = attribute => {
    const name = String(attribute.name.name);
    return /^on[A-Z]/.test(name) || INPUT_PROPS.has(name) || scrolls(attribute);
  };
  /** Whether a `style={{...}}` attribute lets the element scroll, which needs the pointer. */
  const scrolls = attribute => {
    const style =
      attribute.name.name === 'style' &&
      attribute.value &&
      attribute.value.type === 'JSXExpressionContainer' &&
      attribute.value.expression;
    return Boolean(
      style &&
        style.type === 'ObjectExpression' &&
        style.properties.some(
          property =>
            property.key &&
            /^overflow[XY]?$/.test(property.key.name || property.key.value) &&
            !NO_SCROLL.has(property.value.value)
        )
    );
  };
  /**
   * Whether a JSX node may take pointer input: it holds an element that does, a prop that needs
   * the pointer, or content the codemod can't see, which is a component or an expression among
   * the children, such as `{children}` or `{renderControls()}`.
   */
  const mayTakeInput = node =>
    j(node)
      .find(j.JSXOpeningElement)
      .filter(
        p =>
          p.node.name.type !== 'JSXIdentifier' ||
          !/^[a-z]/.test(p.node.name.name) ||
          INPUT_ELEMENTS.has(p.node.name.name) ||
          p.node.attributes.some(a => a.type !== 'JSXAttribute' || isInputAttribute(a))
      )
      .size() > 0 ||
    j(node)
      .find(j.JSXExpressionContainer)
      .filter(
        p =>
          // A child, not a prop's value. Text written as a literal can't take input.
          /^JSX(Element|Fragment)$/.test(p.parent.node.type) &&
          !/^(JSXEmptyExpression|Literal|StringLiteral|NumericLiteral|TemplateLiteral)$/.test(
            p.node.expression.type
          )
      )
      .size() > 0;

  /** The class a path is inside, or null. `this` means a different object in each class. */
  const classOf = path => {
    for (let parent = path.parent; parent; parent = parent.parent) {
      if (/^Class(Declaration|Expression)$/.test(parent.node.type)) {
        return parent.node;
      }
    }
    return null;
  };
  /**
   * Source text of each expression that may be the ref passed to a `DeckGL` element, with the
   * classes it was found in. `this.deckRef` in another class is another ref.
   */
  const refExpressions = new Map();
  /** Records one ref expression, found in `owner`. */
  const addRef = (expression, owner) => {
    const text = j(expression).toSource();
    refExpressions.set(text, (refExpressions.get(text) || new Set()).add(owner));
  };
  /** Expressions that only change the type of the value they wrap: `a!`, `a as T`, `(a)`. */
  const TYPE_WRAPPER = /^(TSNonNull|TSAs|TSSatisfies|Parenthesized)Expression$|^TSTypeAssertion$/;
  /** The path of the expression inside any {@link TYPE_WRAPPER} at `path`. */
  const unwrapPath = path => {
    while (TYPE_WRAPPER.test(path.node.type)) {
      path = path.get('expression');
    }
    return path;
  };
  /**
   * The callback that the local name `name` holds in `scope`: a function declaration, or a
   * variable set to a function or to `useCallback(...)`. Null for anything else, such as a ref.
   */
  const findLocalCallback = (scope, name) => {
    const declaringScope = scope && scope.lookup(name);
    const [binding] = (declaringScope && declaringScope.getBindings()[name]) || [];
    const declaration = binding && binding.parent.node;
    if (!declaration) {
      return null;
    }
    if (declaration.type === 'FunctionDeclaration' && declaration.id === binding.node) {
      return declaration;
    }
    const init = declaration.type === 'VariableDeclarator' && declaration.init;
    const isCallback =
      init &&
      (/Function/.test(init.type) ||
        (init.type === 'CallExpression' &&
          /^(React\.)?useCallback$/.test(j(init.callee).toSource())));
    return isCallback && declaration.id === binding.node ? init : null;
  };
  /**
   * Records the refs in a `ref` value: both sides of `a ?? b`, `a || b` and `c ? a : b`, and what
   * a callback ref assigns to, as in `instance => { deckRef.current = instance; }`. `scope` is
   * where the value is written, to find a callback that is passed by name.
   */
  const addRefExpressions = (expression, owner, scope) => {
    if (expression.type === 'LogicalExpression') {
      addRefExpressions(expression.left, owner, scope);
      addRefExpressions(expression.right, owner, scope);
    } else if (expression.type === 'ConditionalExpression') {
      addRefExpressions(expression.consequent, owner, scope);
      addRefExpressions(expression.alternate, owner, scope);
    } else if (/Function/.test(expression.type)) {
      /** The callback's parameter, which is the `Deck` instance. */
      const [instance] = expression.params;
      /** Whether the callback stores its argument, or something else, in a `.current`. */
      let storesInRef = false;
      j(expression)
        .find(j.AssignmentExpression)
        .filter(
          p =>
            /MemberExpression$/.test(p.node.left.type) &&
            !p.node.left.computed &&
            p.node.left.property.name === 'current'
        )
        .forEach(p => {
          storesInRef = true;
          const {right} = p.node;
          if (instance && right.type === 'Identifier' && right.name === instance.name) {
            addRef(p.node.left.object, owner);
          } else {
            // `ref.current = {deck: instance}` keeps a shape of the app's own
            report(
              p.node,
              `A callback ref of DeckGL stores something other than its argument in ${j(p.node.left).toSource()}. The argument is now the Deck instance, not an object with a deck field; check the reads of this ref.`
            );
          }
        });
      if (!storesInRef) {
        // `instance => setDeck(instance)`: the codemod can't follow where the instance goes
        reportUnknownRef(expression);
      }
    } else if (expression.type === 'Identifier') {
      addRef(expression, owner);
      // `const setRef = useCallback(instance => { deckRef.current = instance; }, [])`
      const callback = findLocalCallback(scope, expression.name);
      if (callback) {
        addRefExpressions(callback, owner, scope);
      }
    } else if (/MemberExpression$/.test(expression.type)) {
      addRef(expression, owner);
    } else if (TYPE_WRAPPER.test(expression.type)) {
      // `ref={deckRef!}`, `ref={deckRef as any}`
      addRefExpressions(expression.expression, owner, scope);
    } else if (
      expression.type === 'CallExpression' &&
      /^(React\.)?useCallback$/.test(j(expression.callee).toSource()) &&
      expression.arguments[0]
    ) {
      // `ref={useCallback(instance => { deckRef.current = instance; }, [])}`
      addRefExpressions(expression.arguments[0], owner, scope);
    } else {
      reportUnknownRef(expression);
    }
  };
  /** Reports a `ref` value whose reads the codemod can't find. */
  const reportUnknownRef = expression =>
    report(
      expression,
      'The codemod could not tell which ref this DeckGL ref sets. The ref is now the Deck instance; replace ref.current.deck with ref.current where the ref is read.'
    );
  /** Whether the expression at `path` is one of the recorded refs, in the class it was found in. */
  const isRef = path => {
    const owners = refExpressions.get(j(path.node).toSource());
    if (!owners) {
      return false;
    }
    // Only `this` depends on the class; a variable or a prop is matched by its text
    return j(path).find(j.ThisExpression).size() === 0 || owners.has(classOf(path));
  };

  root
    .find(j.JSXElement)
    .filter(path => {
      const name = path.node.openingElement.name;
      return name.type === 'JSXIdentifier' && rootNames.has(name.name);
    })
    .forEach(path => {
      const opening = path.node.openingElement;
      const before = opening.attributes.length;
      opening.attributes = opening.attributes.filter(attribute => {
        if (attribute.type !== 'JSXAttribute') {
          return true;
        }
        const value = attribute.value;
        if (attribute.name.name === 'ref' && value && value.type === 'JSXExpressionContainer') {
          // `ref={deckRef}`, `ref={this.deckRef}`, `ref={props.ref ?? deckRef}`
          addRefExpressions(value.expression, classOf(path), path.scope);
        }
        return attribute.name.name !== 'ContextProvider';
      });
      changed = changed || opening.attributes.length !== before;

      /** HTML children, gathered into one `<Html>` after the deck.gl children. */
      const html = [];
      const children = [];
      for (const child of path.node.children || []) {
        if (child.type === 'JSXText') {
          // Whitespace between children is rebuilt below
          if (child.value.trim()) {
            html.push(j.jsxText(child.value.trim()));
          }
        } else if (child.type === 'JSXExpressionContainer') {
          const expression = child.expression;
          if (expression.type === 'JSXEmptyExpression') {
            children.push(child);
          } else if (/Function/.test(expression.type)) {
            children.push(child);
            report(
              child,
              'DeckGL has a function child. Move it into <Html>, whose function child receives the view state; use useProjection for viewport.project.'
            );
          } else {
            children.push(child);
            report(
              child,
              'DeckGL has an expression among its children. If it renders HTML, wrap it in <Html>.'
            );
          }
        } else if (child.type === 'JSXElement' && isMapElement(child)) {
          // deck.gl 9 replaced the map's camera props with its own on each update. Drop them, so
          // they can't override the view state from `<Html>` and hold the map at an old camera.
          const attributes = child.openingElement.attributes.filter(
            a => !(a.type === 'JSXAttribute' && MAP_CAMERA_PROPS.has(String(a.name.name)))
          );
          if (attributes.some(a => a.type !== 'JSXAttribute')) {
            report(
              child,
              `<${nameOf(child)}> spreads props. If they hold camera props, such as viewState or longitude, remove those: the map now takes its camera from <${htmlName}>, and they would override it.`
            );
          }
          child.openingElement.attributes = attributes;
          const hasInteractive = attributes.some(
            a => a.type === 'JSXAttribute' && a.name.name === 'interactive'
          );
          /**
           * The function child's parameter. Another name when the map already reads a
           * `viewState` of the app's, which the parameter would hide.
           */
          const parameter = j(child).find(j.Identifier, {name: 'viewState'}).size()
            ? 'deckViewState'
            : 'viewState';
          // The view state first, so the map's own options win. An app's view state can hold
          // more than the camera, such as `maxZoom`, and must not replace what the map sets.
          child.openingElement.attributes = [
            j.jsxSpreadAttribute(j.identifier(parameter)),
            ...attributes,
            ...(hasInteractive
              ? []
              : [
                  j.jsxAttribute(
                    j.jsxIdentifier('interactive'),
                    j.jsxExpressionContainer(j.literal(false))
                  )
                ])
          ];
          const render = j.arrowFunctionExpression([j.identifier(parameter)], child);
          children.push(
            jsx(
              htmlName,
              [j.jsxAttribute(j.jsxIdentifier('behind'))],
              [newline(), j.jsxExpressionContainer(render), newline()]
            )
          );
          importHtml();
          changed = true;
        } else if (child.type === 'JSXElement' && nameOf(child) === htmlName && htmlBinding) {
          // Already migrated: `<Html>` holds HTML, a map or a function child as it is
          children.push(child);
        } else if (child.type === 'JSXElement' && isDeckElement(child)) {
          children.push(child);
          /** Where the element's name is imported from. */
          const {source} = bindings.get(rootIdentifier(child.openingElement.name));
          // A namespace of `@deck.gl/react` components needs no change
          if (
            child.openingElement.name.type === 'JSXMemberExpression' &&
            !source.startsWith('@deck.gl/react')
          ) {
            report(
              child,
              `<${nameOf(child)}> is a deck.gl class used through a namespace import. Import its component by name from the matching '@deck.gl/react' subpath.`
            );
          }
          j(child)
            .find(j.JSXElement)
            .filter(p => isMapElement(p.node))
            .forEach(p =>
              report(
                p.node,
                'A map inside a view. Move it out of the view into <Html behind viewId="...">, with the view state from the function child.'
              )
            );
          // `<Html>` takes a function child; a view does not
          if (nameOf(child) !== htmlName) {
            j(child)
              .find(j.JSXExpressionContainer)
              .filter(
                p =>
                  /Function/.test(p.node.expression.type) &&
                  p.parent.node.type === 'JSXElement' &&
                  nameOf(p.parent.node) !== htmlName
              )
              .forEach(p =>
                report(
                  p.node,
                  'A view has a function child. Move it into <Html viewId="...">, whose function child receives the view state.'
                )
              );
          }
        } else if (child.type === 'JSXElement' && isHtmlElement(child)) {
          html.push(child);
        } else {
          // A component the codemod can't classify: a custom layer, or one that renders HTML
          children.push(child);
          report(
            child,
            `${child.type === 'JSXElement' ? `<${nameOf(child)}>` : 'A fragment'} is a child of DeckGL that the codemod does not recognize. If it renders HTML, wrap it in <Html>; if it is a layer class, make a component with createLayerComponent.`
          );
        }
      }
      if (html.length) {
        const body = html.flatMap(node => [newline(), node]);
        // Content in `<Html>` takes pointer input, which then does not reach deck.gl. In deck.gl
        // 9 a pan could start on an HTML child, so content that can't take input passes it on.
        const passesInput = !html.some(mayTakeInput);
        if (passesInput) {
          // A class name can still make the content scroll or react to `:hover`
          report(
            html.find(node => node.loc) || path.node,
            `<${htmlName} pointerEvents="none"> lets a pan start on this HTML, as in deck.gl 9. Remove pointerEvents if the content scrolls, shows a tooltip or reacts to :hover.`
          );
        }
        const attributes = passesInput ? [pointerEventsNone()] : [];
        children.push(jsx(htmlName, attributes, [...body, newline()]));
        importHtml();
        changed = true;
      }
      path.node.children = children.length
        ? [...children.flatMap(node => [newline(), node]), newline()]
        : [];
    });

  // --- `ref.current.deck` is `ref.current` ----------------------------------------------------
  /** Whether the expression at `path` is `ref.current` for one of the recorded refs. */
  const isRefCurrent = path =>
    /MemberExpression$/.test(path.node.type) &&
    !path.node.computed &&
    path.node.property.type === 'Identifier' &&
    path.node.property.name === 'current' &&
    isRef(path.get('object'));
  /** Whether the identifier at `path` is bound by the variable declarator `declarator`. */
  const isBoundBy = (path, declarator) => {
    const {name} = path.node;
    const declaringScope = path.scope && path.scope.lookup(name);
    const bindings = (declaringScope && declaringScope.getBindings()[name]) || [];
    return bindings.some(binding => binding.parent.node === declarator);
  };
  /** Whether the variable that `declarator` declares is assigned again after it is declared. */
  const isReassigned = declarator => {
    const {name} = declarator.id;
    const assigned = root
      .find(j.AssignmentExpression, {left: {type: 'Identifier', name}})
      .filter(p => isBoundBy(p.get('left'), declarator))
      .size();
    const updated = root
      .find(j.UpdateExpression, {argument: {type: 'Identifier', name}})
      .filter(p => isBoundBy(p.get('argument'), declarator))
      .size();
    return assigned + updated > 0;
  };
  /**
   * Declarators of variables that hold `ref.current`, as in `const current = deckRef.current`.
   * A variable assigned again may hold something else, whose `deck` field stays.
   */
  const instanceVariables = new Set();
  root.find(j.VariableDeclarator).forEach(path => {
    if (!path.node.init || !isRefCurrent(unwrapPath(path.get('init')))) {
      return;
    }
    const {id} = path.node;
    if (id.type === 'Identifier') {
      if (!isReassigned(path.node)) {
        instanceVariables.add(path.node);
      } else {
        report(
          path.node,
          `${id.name} holds the DeckGL ref's value and is assigned again. The ref is now the Deck instance, not an object with a deck field; check the reads of ${id.name}.`
        );
      }
    } else if (id.type === 'ObjectPattern') {
      /** The `deck` field the pattern reads, as in `const {deck} = deckRef.current`. */
      const deckField = id.properties.find(
        property =>
          /^(Object)?Property$/.test(property.type) &&
          !property.computed &&
          property.key.type === 'Identifier' &&
          property.key.name === 'deck'
      );
      if (!deckField) {
        return;
      }
      if (id.properties.length === 1 && deckField.value.type === 'Identifier') {
        // `const {deck: name} = deckRef.current` is `const name = deckRef.current`
        path.node.id = j.identifier(deckField.value.name);
        changed = true;
      } else {
        report(
          path.node,
          'This reads deck from the DeckGL ref with other fields or a default. The ref is now the Deck instance; read the instance itself in place of its deck field.'
        );
      }
    }
  });
  /** Whether the identifier at `path` is a variable that holds `ref.current`. */
  const isInstanceVariable = path =>
    path.node.type === 'Identifier' &&
    [...instanceVariables].some(declarator => isBoundBy(path, declarator));

  for (const type of [j.MemberExpression, j.OptionalMemberExpression]) {
    root
      .find(type)
      .filter(path => {
        const {property, computed} = path.node;
        if (computed || property.type !== 'Identifier' || property.name !== 'deck') {
          return false;
        }
        // `deckRef.current.deck`, `deckRef.current!.deck`, `(deckRef.current as T).deck`, and
        // `current.deck` after `const current = deckRef.current`
        const object = unwrapPath(path.get('object'));
        return isRefCurrent(object) || isInstanceVariable(object);
      })
      .forEach(path => {
        // `ref.current?.deck.pickObject()` keeps its `?.`, now on the next access
        const parent = path.parent.node;
        if (
          path.node.optional &&
          /MemberExpression$/.test(parent.type) &&
          parent.object === path.node
        ) {
          parent.optional = true;
        }
        path.replace(path.node.object);
        // `deckRef.current!.deck!` is `deckRef.current!`, not `deckRef.current!!`
        if (
          path.node.type === 'TSNonNullExpression' &&
          path.parent.node.type === 'TSNonNullExpression'
        ) {
          path.parent.replace(path.node);
        }
        changed = true;
      });
  }

  return changed ? root.toSource({quote: 'single', objectCurlySpacing: false}) : undefined;
}

module.exports = transform;
module.exports.parser = 'tsx';
