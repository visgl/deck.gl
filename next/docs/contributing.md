# Contributing to deck.gl

**Thanks for taking the time to contribute!**

PRs and bug reports are welcome, and we are actively looking for new maintainers.

## Setting Up Dev Environment[​](#setting-up-dev-environment "Direct link to Setting Up Dev Environment")

The **master** branch is the active development branch.

Building deck.gl locally from the source requires node.js `>=22`. Further limitations on the Node version may be imposed by [puppeteer](https://github.com/puppeteer/puppeteer#usage) and [headless-gl](https://github.com/stackgl/headless-gl#supported-platforms-and-nodejs-versions). We use [yarn](https://yarnpkg.com/en/docs/install) to manage the dependencies of deck.gl. The root packages and website use Yarn 4 with the `node-modules` linker. Standalone examples use Yarn 4 with separate lockfiles and installs. Run `corepack enable yarn` so each directory uses its pinned version. The project's automated builds use Node [corepack](https://github.com/nodejs/corepack) to manage the yarn version. For local development, you can use [nvm](https://github.com/nvm-sh/nvm) or any other Node version manager of your choice - a `.nvmrc` configuration file is provided.

```
git checkout master

yarn install

yarn bootstrap

yarn test
```

## Running Tests[​](#running-tests "Direct link to Running Tests")

deck.gl uses [Vitest](https://vitest.dev/) with browser mode for testing. Tests are organized into three projects:

| Command                   | Description                                              | Use Case                                    |
| ------------------------- | -------------------------------------------------------- | ------------------------------------------- |
| `yarn test`               | Full test suite (node + headless browser + render tests) | CI validation                               |
| `yarn test-fast`          | Lint + node smoke tests only                             | Pre-commit hook (fast)                      |
| `yarn test-headless`      | Browser unit tests in headless Chromium                  | Quick browser test validation               |
| `yarn test-browser`       | Browser unit + interaction tests in headed Chromium      | Local debugging with visible browser        |
| `yarn test-ci`            | Full suite with coverage                                 | CI pipeline                                 |
| `yarn test-canvas-sizing` | Canvas sizing QA across integrations and pixel ratios    | Changes to canvas, device or overlay sizing |

### Test Projects[​](#test-projects "Direct link to Test Projects")

* **node**: Fast smoke tests (`*.node.spec.ts`) - \~15 tests, runs in Node.js
* **headless**: Full unit tests (\~618 tests) - runs in headless Chromium via Playwright
* **browser**: Headed browser unit + interaction tests - useful for debugging but resource-intensive

### Notes[​](#notes "Direct link to Notes")

* The `test-browser` command runs in headed mode which consumes more resources. If tests timeout or fail to collect, use `test-headless` instead.
* Render/golden-image comparisons run in `yarn test-render`, not in the headed `browser` project.
* Pre-commit hooks run `test-fast` for quick validation. Full test suite runs in CI.
* Render and interaction tests use golden image comparison and require the Playwright browser to be installed (`npx playwright install chromium`).

See [additional instructions](#troubleshooting) for Windows, Linux and Apple M1.

Run the website:

```
yarn build

cd website

yarn

yarn start
```

Run the layer browser application:

```
cd examples/layer-browser

yarn

yarn start-local
```

If you consider opening a PR, here is some documentation to get you started:

* vis.gl [developer process](https://www.github.com/visgl/tsc/tree/master/developer-process)
* [deck.gl API design guidelines](https://github.com/visgl/deck.gl/tree/master/dev-docs/deckgl-api-guidelines.md)
* [PR description guidelines](https://github.com/visgl/deck.gl/tree/master/dev-docs/pr-description-guidelines.md)
* [Documentation guidelines](https://github.com/visgl/deck.gl/tree/master/dev-docs/documentation-guidelines.md)

## Your first pull request[​](#your-first-pull-request "Direct link to Your first pull request")

A small group maintains deck.gl, and review time is what we have least of. We accept first pull requests from people who use deck.gl. If a contribution takes more effort to review than it took you to create, something is wrong.

An open issue is not a request for a PR. The most helpful thing you can do is comment with what you found: the cause, a smaller way to reproduce it, or how it affects your app. That helps us choose the right fix, and we credit findings we use. Maintainers often plan to make the fix themselves.

If you have not had a PR merged here before:

1. **Share what you found on the issue first.** Say how you use deck.gl and how the problem affects you. If a PR from you is the best next step, a maintainer will assign the issue to you.
2. **Open one PR at a time.** Wait until it is merged or closed before you open the next.
3. **Show the change working in an app.** Name the app or example you ran and what you saw, with before and after images if the change is visual. Passing tests are not enough.
4. **Know your change.** Explain why it works and what else it affects, and answer review comments yourself.

You can skip steps 1 and 3 for typos and small corrections to the docs.

**We close first PRs that skip these steps, without a review.** You are welcome to come back once you have followed them.

## Testing examples with modified deck.gl source[​](#testing-examples-with-modified-deckgl-source "Direct link to Testing examples with modified deck.gl source")

Each example can be run so that it is built against the deck.gl source code in this repo instead of building against the installed version of deck.gl. This enables using the examples to debug the main deck.gl library source.

To do so use the `yarn start-local` command present in each example's directory. See [vite.config.local.mjs](https://github.com/visgl/deck.gl/blob/master/examples/vite.config.local.mjs) for details.

### Working with other vis.gl dependencies[​](#working-with-other-visgl-dependencies "Direct link to Working with other vis.gl dependencies")

Deck.gl has a number of dependencies that fall under vis.gl, and there may be times when it is necessary to make a change in one of these. Thus for development it is necessary to checkout a copy of such a dependency and make local changes.

When running an example using `yarn start-local` you can use local version of [luma.gl](https://github.com/visgl/luma.gl/) or [math.gl](https://github.com/uber-web/math.gl) by appending the `--env.local-luma` or `--env.local-math` option.

It is possible to test against the local source of other dependency libraries by modifying [examples/vite.config.local.mjs](https://github.com/visgl/deck.gl/blob/master/examples/vite.config.local.mjs).

## Publishing[​](#publishing "Direct link to Publishing")

Maintainers publish releases by following the vis.gl [publish checklist](https://github.com/visgl/tsc/blob/master/developer-process/publish-checklist.md), which also covers verifying a release and recovering a partial one. Notes for deck.gl:

* `yarn publish-prod` and `yarn publish-beta` push a version tag. The [release workflow](https://github.com/visgl/deck.gl/blob/master/.github/workflows/release.yml) then publishes every package to npm. To run it again for an existing tag, use `gh workflow run release.yml --ref vX.Y.Z`. This only works for tags whose `release.yml` has the `workflow_dispatch` trigger; for older tags, re-push the tag as described in the checklist.
* Pushing to a `X.Y-release` branch deploys the website when its minor version matches `deck.gl@latest`. Each push to `master` deploys the website to `/next/`.
* pydeck is published to PyPI separately, see [bindings/pydeck/PUBLISH.md](https://github.com/visgl/deck.gl/blob/master/bindings/pydeck/PUBLISH.md).

## Community Governance[​](#community-governance "Direct link to Community Governance")

vis.gl is part of the [OpenJS Foundation](https://openjsf.org/). See the organization's [Technical Charter](https://github.com/visgl/tsc/blob/master/CHARTER.md).

### Technical Steering Committee[​](#technical-steering-committee "Direct link to Technical Steering Committee")

deck.gl development is governed by the vis.gl Technical Steering Committee (TSC). Current members:

* [Xiaoji Chen](https://github.com/Pessimistress) - chairperson
* [Ib Green](https://github.com/ibgreen)
* [Felix Palmer](https://github.com/felixpalmer)
* [Chris Gervang](https://github.com/chrisgervang)

### Maintainers[​](#maintainers "Direct link to Maintainers")

* [Andrew Duberstein](https://github.com/ajduberstein) - pydeck, json
* [Xintong Xia](https://github.com/xintongxia) - layers
* [Georgios Karnas](https://github.com/georgios-uber) - glTF
* [Kyle Barron](https://github.com/kylebarron) - tiles
* [Dario D'Amico](https://github.com/damix911) - ArcGIS
* [Javier Aragón](https://github.com/padawannn) - MVT, CARTO
* [Ilan Gold](https://github.com/ilan-gold) - tiles

Maintainers of deck.gl have commit access to this GitHub repository, and take part in the decision making process.

If you are interested in becoming a maintainer, read the [governance guidelines](https://github.com/visgl/tsc/blob/master/GOVERNANCE.md).

The vis.gl TSC meets bi-weekly at the Open Visualization Biweekly Meeting via [zoom](https://zoom-lfx.platform.linuxfoundation.org/meetings/ojsf?view=month). The [OpenJS Slack](https://slack-invite.openjsf.org/) can also be utilized to reach out to the TSC in the `#deckgl` channel.

## Code of Conduct[​](#code-of-conduct "Direct link to Code of Conduct")

Please be mindful of and adhere to the OpenJS Foundation's [Code of Conduct](https://github.com/openjs-foundation/cross-project-council/blob/main/CODE_OF_CONDUCT.md) when contributing to deck.gl.

## Troubleshooting[​](#troubleshooting "Direct link to Troubleshooting")

### Develop on Linux[​](#develop-on-linux "Direct link to Develop on Linux")

To run the test suite, you may need to install additional dependencies (verified on Ubuntu LTS):

* [headless-gl dependencies](https://github.com/stackgl/headless-gl#system-dependencies) for the Node tests
* [puppeteer dependencies](https://github.com/puppeteer/puppeteer/blob/main/docs/troubleshooting.md#chrome-headless-doesnt-launch-on-unix) for the integration tests

Verify that everything works by running `yarn test`.

### Develop on Windows[​](#develop-on-windows "Direct link to Develop on Windows")

It's possible to set up the dev environment in [Windows Subsystem for Linux](https://docs.microsoft.com/en-us/windows/wsl/install-win10).

On WSL 2 with [WSLg](https://learn.microsoft.com/windows/wsl/tutorials/gui-apps), Windows already provides an X server. Run `echo "$DISPLAY"` to check the display. If it is unset, run `export DISPLAY=:0`. Skip the external X server setup below.

If you use an external X server instead, configure X11 forwarding:

* Install [VcXsrv](https://sourceforge.net/projects/vcxsrv/).

* Run `xlaunch.exe`, choose multiple windows, display 0, start no client, disable native opengl, disable access control. [reference](https://github.com/Microsoft/WSL/issues/2855#issuecomment-358861903)

* If working with WSL2, allow WSL to access your X server with [firewall rules](https://github.com/cascadium/wsl-windows-toolbar-launcher#firewall-rules).

* Set `DISPLAY` using the command for your WSL version:

  ```
  # WSL 1

  export DISPLAY=localhost:0

  # WSL 2 with an external X server

  export DISPLAY=$(grep -m 1 nameserver /etc/resolv.conf | awk '{print $2}'):0.0
  ```

You can test that it is set up successfully with:

```
sudo apt-get install mesa-utils

glxgears
```

You should see a window open with gears turning at this point.

Follow instructions for [developing on linux](#develop-on-linux).

### Develop on MacOs on Apple Silicon (M1 chip)[​](#develop-on-macos-on-apple-silicon-m1-chip "Direct link to Develop on MacOs on Apple Silicon (M1 chip)")

To install dependencies specify that you explicitly need the arm64 version

```
arch -arm64 brew install pkg-config cairo pango libpng jpeg giflib librsvg
```

You also need a system-wide Python available (`python`). For example, it can be installed using Homebrew and then symlinked:

```
brew install python

sudo ln -s /opt/homebrew/bin/python3 /opt/homebrew/bin/python
```

After this `yarn bootstrap` can be run with

```
CPLUS_INCLUDE_PATH=/opt/homebrew/include yarn bootstrap
```
