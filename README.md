# circt.io

[Simulate a circuit](https://circt.io/#examples), [read the books](https://circt.io/books/)
or [open the simulator](https://circt.io/simulator/). Six books teach digital
logic design from a single gate to a computer that runs Linux. They are
written in [circt-books](https://github.com/circtio/circt-books), and this
site shows a pinned revision of them.

Open the [hardware archive](https://circt.io/simulator/#archive) from
**Projects** in the simulator. Try the [PDP-1](https://circt.io/simulator/#archive/pdp1),
choose **Pause**, then **Open in simulator** to inspect the machine at the
same clock.

For work with a coding agent, share the
[agent instructions](https://circt.io/docs/tools/coding-agents) and the design to inspect.

Ruby is the only language available on the site today. JavaScript, Python and
Rust are described as planned.

Choose a model, program, checkpoint, inputs and view in the
[embed builder](https://circt.io/docs/tools/embedding#configure-an-embed).
This example shows
signed overflow, with inputs that the reader can change.

```html
<script type="module" src="https://circt.io/embed/v1/embed.js"></script>
<circt-widget demo="alu" view="inspect" inputs="a=127,b=1"></circt-widget>
```

The [embedding guide](https://github.com/circtio/circt-web#embeddable-widgets)
covers the twelve demos, iframe embeds and host controls. The full simulator,
widget code, workers and hardware plans live in
[circt-web](https://github.com/circtio/circt-web). This repository maintains
the site, its tests, and the presentation of the books and the documentation.
Building the site creates a static `_site/` directory with no server-side
runtime.

## Reproduce the Pages build

Use Node 22 or newer, npm, Ruby 3.3 with Bundler, Python 3.12, Rust with
Cargo, Git with symlink support and Bun 1.4.5. The
[workspace](https://github.com/circtio/circt-workspace) documents native
build prerequisites. From this repository, create a
**new** pinned workspace at the sibling path, or set `CIRCT_WEB` to the
absolute path of `packages/circt-web` in an existing workspace checkout
with the pinned revision available locally.

```sh
git clone --no-checkout https://github.com/circtio/circt-workspace.git ../circt-workspace
git -C ../circt-workspace checkout --detach "$(cat site/workspace.rev)"
git -C ../circt-workspace submodule update --init --depth 1 -- packages
```

Activate [Emscripten](https://emscripten.org/docs/getting_started/downloads.html)
3.1.74 in your shell for the Ruby runtime. The complete site
uses the workspace's matching cartridge, boot ROM and checkpoints. The web
repository also supports a standalone build without Game Boy media.

```sh
(
  set -e
  cd ../circt-workspace
  ruby packages/circt-workspace/verify.rb
  bundle install
  (cd packages/circt-web && bun install --frozen-lockfile)
  bundle exec rake deps:circt
  export PATH="$HOME/.local/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/.local/lib:${LD_LIBRARY_PATH:-}"
  bundle exec circt-native build rust interpreter
  bundle exec rake web:mruby web:check
  bundle exec ruby web/tools/compile_widgets.rb --check
  cd packages/circt-web
  bun run verify:bundle --desktop
  bun run build:widgets --roms ../../examples/gameboy/software/roms
  bunx playwright install chromium --only-shell
  bun run test:widgets
  RHDL_REQUIRE_CHROMIUM=1 RHDL_TEST_DIST_ONLY=1 bun test \
    test/integration/simulator_workspace.test.ts test/integration/schematic_probe.test.ts \
    test/integration/project_sidebar.test.ts test/integration/hardware_archive.test.ts \
    test/integration/terminal_mirb.test.ts test/integration/editor_tab.test.ts \
    test/integration/editor_program.test.ts
)
```

On a minimal Linux machine, use Playwright's `--with-deps` option to install
the browser's system libraries. The SystemVerilog import example needs
the workspace's pinned Slang reader. From `circt-io`, run the following.

```sh
python3.12 -m venv .vendor/slang
.vendor/slang/bin/python -m pip install --only-binary=:all: pyslang==10.0.0
export CIRCT_SLANG_PYTHON="$PWD/.vendor/slang/bin/python"
(cd quartz && npm ci)
node --test site/test-docs-source.mjs site/test-books-source.mjs
node site/build.mjs
node site/test-books.mjs
node site/test-labs.mjs --compiled
ruby site/test-docs.rb --compiled
bun site/test-recordings.ts
node site/test.mjs
node site/test-accessibility.mjs --full
node site/serve.mjs
```

Open [localhost:8080](http://127.0.0.1:8080/). Set `PORT` to use a different
port. `node site/build.mjs --content-only` updates the authored HTML,
books, site styles, search index and feed in an existing build.
Repeat the full build after changing the widget assets, documentation or
artwork used for social previews.

`node site/test-labs.mjs` runs the downloaded half adder against a checkout,
checks all four inputs and makes sure that its test catches the fault. To
repeat this against RubyGems, install `circt` at `0.1.0.pre.1` and run
`node site/test-labs.mjs --installed`. Add `--compiled` to export and verify
Verilog too. The labs of the books are run in their own repository.

`ruby site/test-docs.rb` checks component pins and runs lightweight examples
without building a native backend. The `--compiled` checks use the compiler
and the native Rust interpreter to run the state machine example. Use
`--native` to run every example once both interpreter extensions are built.
These checks use the same `CIRCT_WEB` setting as the build.

## Update the books

The text, drawings and listings of the [books](https://circt.io/books/) are
edited in [circt-books](https://github.com/circtio/circt-books), never here.
There `python3 build/web.py` writes each volume's `web/` folder: a `book.json`
with the parts and pages in order, one HTML file for each page, and pictures.
Commit that folder and the PDF with the manuscript.

[site/books.rev](site/books.rev) names the revision that the site shows, as
[site/workspace.rev](site/workspace.rev) does for the documentation. Clone the
repository next to this one, or set `CIRCT_BOOKS` to a checkout.

```sh
git clone https://github.com/circtio/circt-books.git ../circt-books
git -C ../circt-books rev-parse HEAD > site/books.rev
node site/build.mjs --content-only
```

The build reads the committed files of that revision and nothing else. It
colors the code, adds the menus, and makes the index, search entries, feed and
sitemap. Add `--books-working-tree` to preview uncommitted text locally. CI
rejects that option. Short names, covers and simulator links are in
[site/books.mjs](site/books.mjs), and the page layout is in
[site/book-pages.mjs](site/book-pages.mjs). The [moved pages](site/moved.json)
send the addresses of the former articles to the chapters that cover them.
When a chapter gets a new title its address changes too, so add the old one.
The one-line descriptions of the chapters are in the `[summaries]` table of
each volume's `book.toml`.

The [embedding guide](https://circt.io/docs/tools/embedding) covers program
IDs, time units, input settings, checkpoints and the built-in tests.

The fixture check replays two CPU8 programs one clock at a time and
compares two Game Boy runs with and without input. The browser suite
reads every book from beginning to end and checks local links, source paths,
mobile layout, all twelve widgets on another origin, documentation search and the full
simulator. Set `CIRCT_SCREENSHOTS` to save test screenshots. To exercise a
deployed site, run `SITE_URL=https://circt.io node site/test.mjs`.

The accessibility check uses axe-core in Chromium, verifies keyboard
scrolling in wide code examples and exercises both documentation themes.
The full scan runs on the assembled site in CI. Use `--full` to scan all guides,
books and reference pages at both widths. Set `SITE_URL` to check the
public build. The browser loads axe-core only during testing.

## Publish

[Pages CI](.github/workflows/deploy.yml) builds and tests pull requests
and publishes successful builds of `main`. Only the assembled artifact
is uploaded. To adopt new models, update [site/workspace.rev](site/workspace.rev)
to the full commit ID from the workspace. That revision pins all components,
including the visualizer and browser. Run the complete build and all checks
against that checkout before publishing.

## Edit documentation

The [guides and reference](https://github.com/circtio/circt-docs/tree/main/docs/public)
are authored once in `circt-docs`. Edit that submodule next to `circt-web`
in the workspace selected by `CIRCT_WEB`. Keep internal links relative
and use explicit `.md` filenames. Quartz resolves those links for the site.
Contributor procedures and unreleased language examples stay on GitHub.

Run `node site/build.mjs --docs-working-tree` to preview uncommitted
documentation locally. Use `node site/serve.mjs` to open the result.
`--content-only` reuses the last Quartz output and cannot refresh guides.
The normal build requires the exact, clean public source pinned through
[site/workspace.rev](site/workspace.rev). It stages the documentation in a
temporary directory alongside the site-owned Markdown, then runs Quartz.
CI rejects the working tree option.

Publish the docs component first, update the workspace gitlink, then
promote that workspace revision here. Run the checks above at the new
revision. The [legacy URL map](site/redirects.json) points retired HTML
pages to the corresponding runnable examples. The
[guide bookmarks](site/guide-bookmarks.json) keep prior section links
working across revisions.

## Account artwork

The [@circtai header](https://circt.io/brand/x/circt-agentic-hardware.png)
keeps “Agentic hardware development.” clear of the profile controls.
See the [phone preview](https://circt.io/brand/x/mobile-preview.png),
[crop preview](https://circt.io/brand/x/crop-preview.png) and
[avatar](https://circt.io/brand/avatar.png). The [artwork guide](site/brand/README.md)
also covers the original half-adder design.
