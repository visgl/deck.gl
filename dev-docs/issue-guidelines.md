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
* **The bug** - What deck.gl does wrong, in one or two sentences. If it is visible, add an image.
* **Reproduction** - A page anyone can run, what it shows, and what it should show.
* **Why** (optional) - The cause, with the class or function where it happens.
* **Suggested fix** (optional) - One idea, often a question. Link an earlier fix for the same problem if there is one.

[#11066](https://github.com/visgl/deck.gl/issues/11066) is a complete example.

### Impact

Start with what a person notices. The internals go under Why.

Before:

> When the `widgets` prop contains two widgets with the same `id`, `WidgetManager` mounts both. On every later update another widget leaks into the DOM, and none of them is removed until `finalize()`.

After:

> When two widgets have the same id by mistake, each update leaves an old copy on the screen. deck.gl gives no warning, and the old copies stay even after the app empties the `widgets` prop.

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
