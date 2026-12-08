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
 * - `import DeckGL from '@deck.gl/react'` becomes the named import
 * - layer, view and widget classes used as JSX are imported from the `@deck.gl/react` subpaths
 * - a react-map-gl map that is a child of `DeckGL` moves into `<Html behind>`
 * - other HTML children of `DeckGL` move into `<Html>`
 * - `ref.current.deck` becomes `ref.current`, and `DeckGLRef` becomes `Deck`
 * - the `ContextProvider` prop is removed
 *
 * It reports what it leaves for you, with the file and line: function children, expressions
 * among `DeckGL`'s children, maps inside a view, and classes used both as JSX and with `new`.
 *
 * See docs/developer-guide/react/migrate-from-deckgl-react.md.
 */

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

/** Packages whose default or `Map` export is a react-map-gl map. */
const MAP_SOURCE = /^(react-map-gl(\/.*)?|@vis\.gl\/react-(maplibre|mapbox))$/;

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
  root
    .find(j.ImportDeclaration)
    .filter(path => ROOT_SOURCES.has(path.node.source.value))
    .forEach(path => {
      path.node.specifiers = (path.node.specifiers || []).map(specifier => {
        if (specifier.type === 'ImportDefaultSpecifier') {
          rootNames.add(specifier.local.name);
          changed = true;
          return j.importSpecifier(j.identifier('DeckGL'), j.identifier(specifier.local.name));
        }
        if (specifier.type === 'ImportSpecifier' && specifier.imported.name === 'DeckGL') {
          rootNames.add(specifier.local.name);
        }
        return specifier;
      });
    });
  if (rootNames.size === 0) {
    return undefined;
  }

  /** Adds `name` to the import from `source`, creating the import after the last one if needed. */
  const addImport = (source, name, {type = false} = {}) => {
    const existing = root
      .find(j.ImportDeclaration)
      .filter(
        path => path.node.source.value === source && type === (path.node.importKind === 'type')
      );
    if (existing.size()) {
      const node = existing.get().node;
      if (!node.specifiers.some(s => s.type === 'ImportSpecifier' && s.imported.name === name)) {
        node.specifiers.push(j.importSpecifier(j.identifier(name)));
      }
      return;
    }
    const declaration = j.importDeclaration(
      [j.importSpecifier(j.identifier(name))],
      j.literal(source)
    );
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
          addImport(subpath, specifier.imported.name);
          if (local !== specifier.imported.name) {
            const added = root
              .find(j.ImportDeclaration)
              .filter(p => p.node.source.value === subpath)
              .get().node.specifiers;
            added[added.length - 1].local = j.identifier(local);
          }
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

  // --- `DeckGLRef` is the `Deck` instance -----------------------------------------------------
  root
    .find(j.ImportDeclaration)
    .filter(path => ROOT_SOURCES.has(path.node.source.value))
    .forEach(path => {
      const before = path.node.specifiers.length;
      path.node.specifiers = path.node.specifiers.filter(
        s => !(s.type === 'ImportSpecifier' && s.imported.name === 'DeckGLRef')
      );
      if (path.node.specifiers.length !== before) {
        root.find(j.Identifier, {name: 'DeckGLRef'}).forEach(p => {
          p.node.name = 'Deck';
        });
        addImport('@deck.gl/core', 'Deck', {type: true});
        changed = true;
      }
      if (path.node.specifiers.length === 0) {
        j(path).remove();
      }
    });

  // --- `DeckGL` elements ----------------------------------------------------------------------
  /** Whether a JSX element is a deck.gl layer, view, widget or the root. */
  const isDeckElement = element => {
    const name = element.openingElement.name;
    const binding = name.type === 'JSXIdentifier' ? bindings.get(name.name) : null;
    return Boolean(binding && /^(@deck\.gl\/|deck\.gl$)/.test(binding.source));
  };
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

  /** Names of refs passed to a `DeckGL` element. */
  const refNames = new Set();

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
        if (
          attribute.name.name === 'ref' &&
          value &&
          value.type === 'JSXExpressionContainer' &&
          value.expression.type === 'Identifier'
        ) {
          refNames.add(value.expression.name);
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
            html.push(child);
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
          const attributes = child.openingElement.attributes;
          const hasInteractive = attributes.some(
            a => a.type === 'JSXAttribute' && a.name.name === 'interactive'
          );
          // The view state first, so the map's own props still win
          child.openingElement.attributes = [
            j.jsxSpreadAttribute(j.identifier('viewState')),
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
          const render = j.arrowFunctionExpression([j.identifier('viewState')], child);
          children.push(
            jsx(
              'Html',
              [j.jsxAttribute(j.jsxIdentifier('behind'))],
              [newline(), j.jsxExpressionContainer(render), newline()]
            )
          );
          addImport('@deck.gl/react', 'Html');
          changed = true;
        } else if (child.type === 'JSXElement' && isDeckElement(child)) {
          children.push(child);
          j(child)
            .find(j.JSXElement)
            .filter(p => isMapElement(p.node))
            .forEach(p =>
              report(
                p.node,
                'A map inside a view. Move it out of the view into <Html behind viewId="...">, with the view state from the function child.'
              )
            );
        } else {
          html.push(child);
        }
      }
      if (html.length) {
        const body = html.flatMap(node => [newline(), node]);
        children.push(jsx('Html', [], [...body, newline()]));
        addImport('@deck.gl/react', 'Html');
        changed = true;
      }
      path.node.children = children.length
        ? [...children.flatMap(node => [newline(), node]), newline()]
        : [];
    });

  // --- `ref.current.deck` is `ref.current` ----------------------------------------------------
  for (const type of [j.MemberExpression, j.OptionalMemberExpression]) {
    root
      .find(type)
      .filter(path => {
        const {object, property, computed} = path.node;
        return (
          !computed &&
          property.type === 'Identifier' &&
          property.name === 'deck' &&
          /MemberExpression$/.test(object.type) &&
          object.property.type === 'Identifier' &&
          object.property.name === 'current' &&
          object.object.type === 'Identifier' &&
          refNames.has(object.object.name)
        );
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
        changed = true;
      });
  }

  return changed ? root.toSource({quote: 'single', objectCurlySpacing: false}) : undefined;
}

module.exports = transform;
module.exports.parser = 'tsx';
