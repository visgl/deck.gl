---
description: "A prompt that makes a first deck.gl map with a coding agent, lines for AGENTS.md, and the docs that agents can read."
---

# Use a coding agent

Give your coding agent the deck.gl docs before it writes code. Agents remember many versions of deck.gl, and the docs show them the one you use.

## Make a map

Copy this prompt into your agent. It works in an empty folder and in a project that you already have.

```text
Use deck.gl to show my data on a map in a web page.

If this project already uses deck.gl, find out which version is installed.
Read https://deck.gl/llms.txt, which lists the docs.
Read the pages for that version before you write code.
Follow the docs when they differ from what you remember.

Start the page and open it in a browser.
Fix any errors in the console.
Then show me a screenshot with the data on the map.

My data:
https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson
```

You get a web page that shows the past month's earthquakes. To map your own data, change the last line to a file or a URL. If you want a certain base map or framework, add it to the first line. If your data comes from DuckDB, add a link to [Using with DuckDB](../developer-guide/using-with-duckdb.md).

## Add deck.gl to AGENTS.md

Many agents read a file named `AGENTS.md` at the start of each task. Add these lines to the one in your project:

```md title="AGENTS.md"
## deck.gl

- To see the installed version, run `npm ls @deck.gl/core`.
- Before you write deck.gl code, read the docs for that version.
  They are listed in https://deck.gl/llms.txt.
- To see which props exist, read the types in `node_modules/@deck.gl`.
- To update a layer, create a new one with the same `id`.
  Never change the props of an existing layer.
- To check your work, open the page in a browser.
  Read the console, and look at a screenshot.
```

## Fix an empty map

If the page shows a base map without your data, ask your agent to check these things in order:

1. **Loading.** Look for errors in the console and for network requests that failed.
2. **Coordinates.** deck.gl uses `[longitude, latitude]`.
3. **Size.** [`ScatterplotLayer`](../api-reference/layers/scatterplot-layer.md) measures its radius in meters, so a small circle disappears on a world map. Set `radiusMinPixels`.
4. **Updates.** To show a change, [pass a new layer](../developer-guide/using-layers.md#updating-layers) with the same `id`.
5. **Base map.** Use the deck.gl package for your base map: [MapLibre](../api-reference/maplibre/overview.md), [Mapbox](../api-reference/mapbox/overview.md) or [Google Maps](../api-reference/google-maps/overview.md).

To check an animation, ask for two screenshots a few seconds apart.

## Find the docs for agents

- [`https://deck.gl/llms.txt`](https://deck.gl/llms.txt) lists the pages of the docs.
- Every page has a Markdown copy. Add `.md` to its address, such as `https://deck.gl/docs/api-reference/layers/scatterplot-layer.md`.
- For an older version, put its number in the address, such as `https://deck.gl/9.4/llms.txt`.

To work on deck.gl itself, start your agent in a copy of the [deck.gl repository](https://github.com/visgl/deck.gl). Its `AGENTS.md` has the commands and the rules for contributors.
