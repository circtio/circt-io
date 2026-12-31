# circt.io

[Simulate a circuit](https://circt.io/#examples), [read the engineering blog](https://circt.io/blog/)
or [open the simulator](https://circt.io/simulator/). Six engineering books
follow programs through digital logic, CPU8, MOS 6502, Apple II, Game Boy
and RISC-V. Each of the 56 chapters includes a running hardware model with a
named checkpoint, editable assertions and a downloadable Ruby test.
For work with a coding agent, share the
[agent instructions](https://circt.io/docs/tools/coding-agents) and the design to inspect.

Front ends are swappable. Ruby is the first one featured on the site.
JavaScript, Python and Rust appear only as upcoming front ends.

Choose a model, program, checkpoint, inputs and view in the
[embed builder](https://circt.io/docs/tools/embedding#configure-an-embed).
The articles use the same public widgets. This example traces signed
overflow with adjustable operands.

```html
<script type="module" src="https://circt.io/embed/v1/embed.js"></script>
<circt-widget demo="alu" view="inspect" inputs="a=127,b=1"></circt-widget>
```

The [embedding guide](https://github.com/circtio/circt-web#embeddable-widgets)
covers the twelve demos, iframe embeds and host controls. The full simulator,
widget code, workers and hardware plans live in
[circt-web](https://github.com/circtio/circt-web). This repository maintains
the site, articles, documentation and tests. Building the site creates a
static `_site/` directory with no server-side runtime.

## Reproduce the Pages build

Use Node 22 or newer, npm, Ruby 3.3 with Bundler, Python 3.12, Git with
symlink support and Bun 1.4.5. The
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
  bundle exec rake web:mruby web:check
  bundle exec ruby web/tools/compile_widgets.rb --check
  cd packages/circt-web
  bun run verify:bundle --desktop
  bun run build:widgets --roms ../../examples/gameboy/software/roms
  bunx playwright install chromium --only-shell
  bun run test:widgets
  RHDL_REQUIRE_CHROMIUM=1 RHDL_TEST_DIST_ONLY=1 bun test \
    test/integration/simulator_workspace.test.ts test/integration/schematic_probe.test.ts \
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
node --test site/test-docs-source.mjs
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
site styles, article scripts, search index and feed in an existing build.
Repeat the full build after changing the widget assets, documentation or
artwork used for social previews.

`node site/test-labs.mjs` runs the downloaded labs against a checkout and
checks all four half-adder inputs. To repeat the exercises against RubyGems,
install `circt` and `circt-examples` at `0.1.0.pre.1` and run
`node site/test-labs.mjs --installed`. Both modes run all 56 chapter
downloads and check that each test catches a fault injected in memory.
`--compiled` also exports and verifies Verilog. `ruby site/test-docs.rb` checks component pins and runs lightweight
examples without building a native backend. Add `--compiled` with a compiler
installed or `--native` to run every example with the interpreter extensions
built. These checks use the same `CIRCT_WEB` setting as the build.

## Author a chapter

1. Define the program, checkpoint IDs and tests in the
   [web package](https://github.com/circtio/circt-web/tree/main/widgets/books).
   The Ruby program emits the same image used by the compiled simulator.
   In a workspace, run `bundle exec ruby web/tools/compile_widgets.rb --check`
   and the program tests before updating `site/workspace.rev`.
2. Register the chapter in [site/books](site/books). Give it a stable slug,
   a specific title, a short description, the checkpoint ID and a mutation
   with the exact failure it must produce. The order in each book controls
   the chapter menu, previous and next links, search results, previews,
   RSS and sitemap.
3. Write the chapter in `posts/<slug>.html`. Start with the observation to
   explain. Use `{{machine}}` and `{{lab}}` once each. Reference a Ruby
   implementation with an exact source range, such as
   `{{source:circt-rb/gems/circt-components/lib/rhdl/hdl/sequential/program_counter.rb#L16-L33}}`.
   Use `{{program:L1-L6}}` for lines in the shared Ruby program. The build
   inserts the actual source text and links to the revision in the workspace.
   For a supplemental component experiment, use a tag such as
   `{{widget:adder}}`. Keep the main program visible.
4. Include `{{architecture}}` in chapter one. Supply the named blocks,
   responsibilities, Ruby locations, chapter links and directed connections
   in the book definition. Lay out their ports and routes in
   [site/maps.mjs](site/maps.mjs). The series page and first chapter use
   the same topology. Simulated values come from the worker in the live lab.
5. Put the chapter checks in `labs/<slug>/check.rb`. The build appends them
   to the book's `program.rb` and publishes the generated file at
   `/labs/<slug>/example.rb`. The lab test runs the exact download, makes
   the proposed mutation in memory and requires the expected failure.
6. Run `node site/build.mjs --series=cpu8` to preview one book in an
   existing build. Run the full build and test commands before publishing.

Inside a chapter, target the main model with a button. The host wires it
to the same public API available to other publishers.

```html
<p>At <button type="button" data-control="seek" data-value="32">clock 32</button>,
   observe the CPU8 write strobe <output data-pin="mem_write_en">…</output>.</p>
<p class="cursor-note"><span>Cursor · clock {{read:ticks}}</span>
   The address bus reads {{read:mem_addr:4}} and write enable is {{read:mem_write_en}}.</p>
```

`{{read:signal}}` follows the selected waveform sample. An optional digit
count formats the value in hexadecimal. Use a signal from the chapter's
opening probes. An ordinary `data-pin` output follows the live worker.

The [embedding guide](https://circt.io/docs/tools/embedding) covers program
IDs, time units, input settings, replay and the distinction between the
live run and the independent reference suite.

The fixture check replays two CPU8 programs one clock at a time and
compares two Game Boy runs with and without input. The browser suite
checks local links, source paths, mobile layout, live prose controls,
all twelve widgets on another origin, documentation search and the full
simulator. Set `CIRCT_SCREENSHOTS` to save test screenshots. To exercise a
deployed site, run `SITE_URL=https://circt.io node site/test.mjs`.

The accessibility check uses axe-core in Chromium, verifies keyboard
scrolling in wide code examples and exercises both documentation themes.
The full scan runs on the assembled site in CI. Use `--full` to scan all guides,
articles and reference pages at both widths. Set `SITE_URL` to check the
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
