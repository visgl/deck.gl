## Example: Use deck.gl with Next.js

A [Next.js](https://nextjs.org) App Router app that renders deck.gl with `@deck.gl/react`.

- `app/page.tsx` is a server component. It renders `AirportsMap`.
- `app/airports-map.tsx` starts with `'use client'`, because `DeckGL` creates a browser renderer.
  The server renders its wrapper and canvas markup, and deck.gl starts after hydration, so it
  needs no `ssr: false`.
- The airports load in an effect, so they are fetched in the browser only.
- `package.json` sets `"type": "module"`, because some of deck.gl's dependencies are ES modules only.

See [Using deck.gl with React](https://deck.gl/docs/get-started/using-with-react#using-deckgl-with-ssr).

## Usage

To install dependencies:

```bash
npm install
# or
yarn
```

Commands:
* `npm start` is the development target, to serve the app and hot reload.
* `npm run build` is the production target, to create the final bundle and write to disk.
* `npm run serve` serves the production build.
* `yarn start-local` runs the app against the deck.gl source. Build the packages from the root
  of the deck.gl checkout first (`yarn build`). It runs `next dev --webpack` and resolves
  `@deck.gl/*` to the packages in the checkout.
