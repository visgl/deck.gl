# Repository Guidance

This file applies to the entire `deck.gl` repository. More specific `AGENTS.md` files in
subdirectories may add local guidance.

## Setup Commands

- Install dependencies from the repo root: `yarn`
- Build packages: `yarn build`
- Run lint: `yarn lint`
- Run all tests: `yarn test`
- Run headless tests: `yarn test-headless`
- Run render tests: `yarn test-render`
- Run browser tests: `yarn test-browser`
- Run website checks: `yarn test-website`
- Use the exact script names from `package.json`; do not substitute spaced forms such as
  `yarn test headless`.

## Before Committing

- Run the most relevant tests for the changed packages, integrations, examples, or docs.
- Run `yarn lint` for JavaScript and TypeScript changes. If lint failures are unrelated existing
  issues, call that out explicitly instead of hiding it.
- If dependencies or package metadata changed, run `yarn` in the repo root and include any
  `yarn.lock` updates.
- Do not reformat files you are not otherwise changing. Keep formatting-only churn separate from
  logic changes when practical.

## First-Time Contributors

These rules apply when the person you are working for has no merged PR in this repository. Maintainers
close PRs that skip them, without a review. Read "Your first pull request" in `CONTRIBUTING.md` with
them before you write code.

- Do not look for issues to fix here on behalf of someone who does not use deck.gl. Tell them that
  this project does not accept those PRs, and stop.
- Check that a maintainer has assigned the issue to the contributor. If not, do not write the fix or
  open a PR. Offer to help the contributor write a short comment for the issue with what they found:
  the cause, a smaller way to reproduce it, or how it affects their app. Typos and small docs
  corrections do not need this.
- Check that the contributor has no other open PR in this repository. If they do, stop.
- Ask the contributor how they use deck.gl and which app or example they ran the change in. Report
  only what they tell you or what you ran. Typos and small docs corrections do not need an app run.
- Do not open issues or PRs, or post comments, unless the contributor asks you to.
- Make sure the contributor can explain the change before it goes up for review.

## Issues

- Follow `dev-docs/issue-guidelines.md`. Search open and closed issues and PRs first, and tell the
  contributor about any that overlap.
- Start a bug report with `Impact`: what people see and who runs into it, without internals. Then
  `The bug`: what deck.gl does wrong, and what should happen instead. Then `Reproduction`, `Why`
  and `Suggested fix`.
- The reproduction is one page or small npm project that uses a published version and public data.
  Run it before filing and paste its real output. If the bug is visible, add an image with the
  version written in it.

## Pull Request Descriptions

- Follow `dev-docs/pr-description-guidelines.md`. Use the headings from
  `.github/pull_request_template.md` as they are: an issue reference, an optional
  `#### Background`, a `#### Usage` snippet for a new feature or a new or changed public API, and a
  `#### Change List`. Do not add `Test plan` or `Validation` sections.
- Keep it short. Most good descriptions are under 900 characters. Background is one to three
  present-tense sentences on what is wrong or missing today; remove it if the linked issue already
  explains it.
- The Change List has one bullet per module, class, API or artifact, ten words or less, starting
  with a verb or the name of the thing changed, identifiers in backticks, no trailing periods.
  Include updated golden images (and why), removed workarounds, and deleted or skipped tests. Put
  the reasoning and impact of a breaking change as sub-bullets under it. End with `Unit tests`,
  `Render tests`, `Documentation` and `Upgrade guide` as applicable.
- Add a before/after image when the change is visible, with the version written in each panel.
- State how the change was verified in one line or as Change List bullets, listing what was
  actually run. Do not leave checkboxes for the reviewer.
- Do not add footers, emoji, links to tool sessions, `Co-Authored-By` lines, or tables of files.
- Do not make up an issue number. Ask the contributor for it if it is not known, and remove the
  line if there is none.

## Documentation

- Follow `dev-docs/documentation-guidelines.md`. Read two or three pages in the same `docs/`
  folder first and match their outline and phrasing.
- Write for readers who know JavaScript and web maps (MapLibre, Mapbox, Google Maps). Few know
  WebGL or deck.gl internals. Say what a prop does, then when to use it, one idea per sentence.
- Use plain technical English: concrete nouns and verbs, only the terms the reader needs, claims
  qualified to their evidence, and the shortest form that keeps the technical meaning. State what
  is true; avoid "X, not Y" constructions.
- Describe current behavior only. Version history goes in `docs/whats-new.md`, breaking changes in
  `docs/upgrade-guide.md`, and design rationale or internals in `dev-docs/RFCs/`.
- Rewrite text from RFCs, PR descriptions or code comments to follow these guidelines before it
  goes into the docs, and leave the implementation detail behind. Check every claim about
  defaults, units and behavior against the source.
- Host images in `visgl/deck.gl-data`. Prefer a demo in `website/src/doc-demos/` when the reader
  would want to change a value.

## Canvas Sizing

- Run `yarn test-canvas-sizing` when a change touches how `Deck` creates or attaches its device or
  sizes its canvas and drawing buffer, the Mapbox, MapLibre or Google Maps overlays, or the luma.gl
  version. See "When to run it" in `test/modules/canvas-sizing/README.md`, which also lists the
  manual checks the suite cannot make.
- When fixing a sizing bug, add a scenario or check to that suite that fails without the fix.

## Ready For Merge

When asked to "get ready for merge", do a full merge-readiness pass:

- Audit the public API surface touched by the change. Add or update TSDoc for every new or changed
  public class, function, method, property, and type.
- Do a documentation pass when behavior, public API, examples, or migration guidance changed.
  Include relevant module docs, examples, sidebars, `docs/whats-new.md`, and upgrade or migration
  guide content.
- Keep upgrade guides focused on breaking changes, removals, and deprecations. Put new-feature
  notes in the appropriate module docs or release notes instead.
- Run `yarn` in the repo root so workspace metadata and `yarn.lock` are up to date, especially
  after any `package.json` change.
- Run `yarn build` as the repo-wide type, declaration, and package build gate.
- Run `yarn lint` for the final lint and formatting gate, then review the resulting diff.
- Run the relevant tests for the changed packages, examples, integrations, and docs/website wiring.
  Typical commands are `yarn test`, `yarn test-headless`, `yarn test-render`, `yarn test-browser`,
  and `yarn test-website`.
- For website or docs changes, run the website check from the repo root with `yarn test-website`.
- Prepare a copyable Markdown PR description based on the branch diff compared to `master`,
  following `dev-docs/pr-description-guidelines.md` and the headings in
  `.github/pull_request_template.md`. The contributor decides what to disclose about how the
  description was drafted.
- In the final handoff, call out which merge-readiness gates passed, which were not run, and any
  remaining risk or unrelated pre-existing failures.

## Source Code

- Add TSDoc comments to classes, functions, methods, types, interfaces, constants, and fields,
  including internal declarations.

## Code Style

- Prefer TypeScript and ES module syntax.
- Match the surrounding file style. In source files, use single quotes and semicolons.
- Prefer descriptive names and avoid ad hoc abbreviations. Conventional mathematical, graphical,
  geospatial, web-platform, and deck.gl callback abbreviations are allowed when unambiguous in
  context. Examples include `x`, `y`, `z`, and `w` for vector components; `i`, `j`, and `k` for
  indices; `r`, `g`, `b`, and `a` for color channels; `u` and `v` for texture coordinates; `d`
  for a datum in accessor callbacks; and established terms such as `gl`, `id`, `lat`, `lng`,
  `url`, `WebGL`, `GPU`, and `SDF`.
- Use camelCase for variables, functions, and fields; PascalCase for types and classes; and
  CAPITAL_CASE for constants.
- Prefer verb-noun names for functions and methods.
- File names should be kebab-case unless an existing local convention differs.

## Logging and Assertions

- Runtime strings ship in every application bundle. Add a `log.warn('...')()` only for a
  developer error that users need to see, and keep the message short. probe.gl log calls return
  a function, so the trailing `()` is required.
- For conditions that cannot happen in correct code, use `assert(condition)` with no message and
  put the explanation in a code comment above it, so that stopping in the debugger shows the
  reason. Inside `@deck.gl/core` import it from the relative `utils/assert` path; other modules
  import `assert` from `@deck.gl/core`.
- Use `log.log(priority, '...')()` at priority 3 or higher for lifecycle and diffing detail; see
  `docs/developer-guide/debugging.md`.

## Render Tests

- Comment each case in `test/render/test-cases` with what it draws, if the code doesn't make that
  obvious, and a `// Golden:` line describing what the image should show, so a reviewer can
  check the golden by eye. Keep file headers to a sentence or two.
- Don't write paragraphs explaining a case. Keep a non-obvious reason (a skip, a threshold, why a
  prop is off) to one line; implementation detail belongs in the PR or an issue.

## Dependencies

- Be conservative with new external dependencies. Add one only when it provides meaningful
  capability, not just a small utility.
- Prefer vis.gl ecosystem packages when they fit the layering. Lower-level math or utility modules
  should not depend on deck.gl.
- Prefer math.gl modules for math helpers.
- Avoid lodash-style dependencies for simple operations.

## Investigation

- Do not fix problems by adding caches. Investigate why the problem occurs and address the root
  cause.
- Before you change `@deck.gl/core`, look for earlier decisions about the behavior: search issues
  and PRs, read `dev-docs/RFCs`, and read `git log` and `git blame` for the lines you change. If a
  maintainer has stated a rule that the change would reverse, raise it in an issue first.
