# deck.gl 10 codemods

[jscodeshift](https://github.com/facebook/jscodeshift) transforms that move an app from deck.gl 9 to deck.gl 10. They make the edits that need no judgment, and print the file and line of what they leave for you.

## Run

Get this folder, then run its entry point on your source:

```bash
curl -L https://codeload.github.com/visgl/deck.gl/tar.gz/master | tar -xz --strip-components=3 deck.gl-master/scripts/codemods/v10
npx jscodeshift --parser tsx -t v10/index.cjs src
```

The React transform uses the `typescript` package of your project to rename the `DeckGLRef` type. It reads no `tsconfig.json`. Without `typescript`, it leaves `DeckGLRef` and reports it.

`index.cjs` runs every transform below, in order. To run one, pass its `transform.cjs`. Add `--dry --print` to see the result without writing files. Format the result with your own formatter.

## Transforms

| Folder | Moves | Guide |
|---|---|---|
| `react/` | deck.gl 9's `@deck.gl/react` to deck.gl 10's | [Migrating from the previous API](../../../docs/developer-guide/react/migrate-from-deckgl-react.md) |

## Adding one

- A folder with a `transform.cjs` that returns the new source, or `undefined` when it changes nothing, and reports manual steps with `api.report`.
- To rename an import, find its uses with `lib/import-references.cjs`, which asks TypeScript's checker. Matching identifiers by name also renames a local variable or type that has the same name.
- `fixtures/input` and `fixtures/output`, one file per case. A case with no output file is one the transform leaves alone.
- A line in `TRANSFORMS` in `index.cjs`, and a row in the table above.
- `test/modules/codemods.node.spec.ts` runs every folder's fixtures.
