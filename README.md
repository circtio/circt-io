# circt.io

[Simulate a circuit](https://circt.io/#examples), [read the engineering blog](https://circt.io/blog/)
or [open the simulator](https://circt.io/simulator/). Six interactive series
start with gates and follow the handwritten CPU8, MOS 6502, Apple II, Game
Boy and RISC-V projects. Each of the 20 articles includes a running hardware model, a
downloadable Ruby test and a [coding agent task](https://circt.io/docs/tools/coding-agents)
that reproduces a specific failure.
Front ends are swappable. Ruby is the first one featured on the site.
JavaScript, Python and Rust appear only as upcoming front ends.

Choose a model, program, input pins and a view in the
[embed builder](https://circt.io/#embed). The articles use the same public
widgets. This example traces signed overflow with adjustable operands.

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

Use Node 22 or newer, npm, Ruby 3.3 with Bundler, Git with symlink support
and Bun 1.4.5. The [workspace](https://github.com/circtio/circt-workspace)
documents native build prerequisites. From this repository, create a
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
    test/integration/editor_half_adder.test.ts test/integration/editor_verification_panel.test.ts
)
```

On a minimal Linux machine, use Playwright's `--with-deps` option to install
the browser's system libraries. Now run these commands in `circt-io`.

```sh
(cd quartz && npm ci && npx --no-install quartz build -o ../quartz-output)
node site/build.mjs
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
`node site/test-labs.mjs --installed`. Both modes verify the baseline
and the failing assertion for each of the 20 agent tasks.
`--compiled` also exports and verifies Verilog. `ruby site/test-docs.rb` checks component pins and runs lightweight
examples without building a native backend. Add `--compiled` with a compiler
installed or `--native` to run every example with the interpreter extensions
built. These checks use the same `CIRCT_WEB` setting as the build.

## Author an interactive article

1. Add the slug, title, description and optional demo override to the
   correct series in [site/articles.mjs](site/articles.mjs). Order sets
   chapter numbers and previous/next links. The same metadata supplies the
   homepage, blog, link previews, RSS, sitemap and search results.
2. Write the article body in `posts/<slug>.html`. Insert `{{lab}}`
   exactly once and place the runnable example at `labs/<slug>/example.rb`.
   The build highlights and distributes that exact source. Add companion
   `assets/essays/<slug>.js` and `.css` files as needed. The template supplies
   the heading, navigation and next article. Use the shared
   [site controls](assets/site.js) to connect text to a model. Link
   to implementations using GitHub’s `blob/main` URLs. The build pins
   those links to the exact workspace and component revisions, and
   the link checker verifies the referenced files and line ranges.
3. Add a reader interaction to [site/test-articles.mjs](site/test-articles.mjs).
   Use the model’s sample or trace events for interactive output. Reference
   measurements in `site/fixtures/` are only for regression tests.
4. Add a focused failure case in `site/processor-cases.mjs` or
   `site/system-cases.mjs`. The lab test checks that the edit applies once
   to a copy of the example and triggers the intended assertion.

```html
<p>Take <button data-target="machine" data-action="step">one step</button>.
   The accumulator now holds <output data-target="machine" data-pin="acc_out">…</output>.</p>
<circt-widget id="machine" demo="cpu" view="inspect" data-start-clock="15"
  probes="acc_out,mem_addr,mem_write_en" probe="acc_out"></circt-widget>
```

In a processor article, `data-start-clock` tells the site's host script to
seek to a clock after the worker starts. Use it on models that support
`seek`. The public `probes` attribute sets the order of the schematic wires
and waveform lanes. `probe` selects the initial signal. See the
[embedding guide](https://circt.io/docs/tools/embedding) for fixed circuits,
available signals and time units.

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

The earlier [reference pages](site/reference.mjs) retain their original
addresses. The Markdown documentation lives under
[quartz/content/docs](quartz/content/docs). Quartz generates these pages
before the site build adds the current navigation, articles and search data.

The [@circtai header](https://circt.io/brand/x/circt-agentic-hardware.png)
keeps “Agentic hardware development.” clear of the profile controls.
See the [phone preview](https://circt.io/brand/x/mobile-preview.png),
[crop preview](https://circt.io/brand/x/crop-preview.png) and
[avatar](https://circt.io/brand/avatar.png). The [artwork guide](site/brand/README.md)
also covers the original half-adder design.
