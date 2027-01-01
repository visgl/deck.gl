# Issue Guidelines

How to write a deck.gl issue that others can understand and act on.

An issue is read by people who hit the same problem, by the person who fixes it, and by the reviewer of that fix. The PR links to the issue and leaves the explanation out, so the issue is the record of what went wrong and who it affected.

If you use deck.gl and only have time for part of this, send what you have. A page that shows the problem helps the most. Maintainers and coding assistants should cover every section.


## Before you file

* Search open and closed [issues](https://github.com/visgl/deck.gl/issues) and [pull requests](https://github.com/visgl/deck.gl/pulls). If someone has reported the problem, comment there with what you found.
* Check that it still happens in the latest release.
* File one problem per issue.


## Bug reports

* **Impact** - What people see, and who runs into it, in one to three sentences. Name the layer, the map library or the setting that brings it on.
* **The bug** - What deck.gl does wrong, and what should happen instead. If it is visible, add an image or a recording.
* **Reproduction** - A page anyone can run, what it shows, and what it should show.
* **Why** (optional) - The cause, with the class or function where it happens.
* **Suggested fix** (optional) - One idea, often a question. Link an earlier fix for the same problem if there is one.

[#11066](https://github.com/visgl/deck.gl/issues/11066) is a complete example.

### Impact

Start with what a person notices. The internals go under Why.

Something looks wrong, from [#11811](https://github.com/visgl/deck.gl/issues/11811):

> Dashed lines made of many short pieces, such as circles and GPS tracks, have light seams across them. They look hatched instead of solid.

An interaction fails, from [#11779](https://github.com/visgl/deck.gl/issues/11779):

> Hover and click miss most of a large 3D tile when the camera is low and tilted. `deck.pickObject()` returns `null` for points that are clearly on the tile. This affects `Tile3DLayer` when a tile is larger than the screen.

An app breaks, from [#11496](https://github.com/visgl/deck.gl/issues/11496):

> An app that saves deck.gl's view state and restores it later can end up in the wrong place. An app that passes the view state to react-map-gl's `<Map>`, as our docs show, can crash the map. This affects apps that use a `MapView` with a controller, since 9.3.

### The bug

Say what should happen as well as what does, so a reader can tell what is unexpected. The bug report form has a separate box for it. From [#11713](https://github.com/visgl/deck.gl/issues/11713):

> When a layer handles a drag, the map should stay still. Returning `true` from the layer's `onDragStart` marks the drag as handled, but the map pans anyway.

### Reproduction

* Use one HTML page that loads a published deck.gl version from a CDN, with the version number in the URL. Use a small npm project when a page can't show the problem.
* Use public data or a few made-up rows. Leave out private data, access tokens and the name of a private app.
* Remove everything the problem doesn't need.
* Run it exactly as you pasted it, then paste what it printed.
* For a regression, name the last version that worked and the first that didn't.

### Images

* Write the version and what to look for inside the image, above each panel. Images get copied without their captions.
* Show the wrong result next to the right one when you can.
* Describe the image in its alt text.


## Feature requests

Start with what you are trying to build and what stops you today. Then show the API you would like in a short code sample.


## Labels

Maintainers set these. They make it possible to list everything open for one module or one release.

| | Issue | Pull request |
|---|---|---|
| Kind | Issue type: Bug, Feature or Task | Label from the title: `feat` → `feature`, `fix` → `bug`, `docs` → `doc`, `test` → `test`, `chore` or `refactor` → `chore`, `perf` → `perf`, `ci` → `github_actions` |
| Module | Label such as `core`, `mapbox` or `website` | The same label |
| Release | Milestone of the first release with the fix | The same milestone |

An issue with a type doesn't need the `bug` or `feature` label too.


## Notes for AI coding assistants

* Run the reproduction before you file it, and paste its real output. If you could not run it, say so in the issue.
* Tell the contributor about open issues and PRs that overlap, before you file.
* Keep internal classes and functions out of Impact.
* Use short sentences and plain words. Leave out emoji, footers and links to tool sessions.
* Ask the contributor before you post.
