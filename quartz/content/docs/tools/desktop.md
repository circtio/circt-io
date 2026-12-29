---
title: "Desktop simulator"
tags:
  - tools
  - desktop
---

The desktop application packages the browser simulator with an Electrobun shell and the Ruby terminal. A desktop package must include matching workers, execution plans, WebAssembly binaries and runner assets. The prebuild verifies these inputs before copying the web bundle.

## Prepare a development build

Use a supported desktop host with Bun and the [workspace dependencies](../installation/dev-environment). Activate Emscripten for the Ruby terminal. The `web/desktop` link resolves to the workspace's desktop package. Run these commands from the workspace root.

```sh
bundle exec rake desktop:install
(cd web/desktop && bun run typecheck && bun run test)
(cd web && bun install --frozen-lockfile)
bundle exec rake web:mruby web:check
(cd web && bun run verify:bundle --desktop)
bundle exec rake desktop:dev
```

Open a board, pause it and step an edge. Confirm that signals refresh, the schematic draws, keyboard focus returns to the board and the Ruby terminal starts. A headless worker can run build checks. Opening the application requires a graphical desktop.

## Package the verified build

| Task after `bundle exec rake` | Effect |
| --- | --- |
| `desktop:dev` | Synchronize a verified bundle and launch the development app |
| `desktop:build` | Produce the development package |
| `desktop:release` | Produce the stable package output for the selected host |
| `desktop:clean` | Remove local desktop build artifacts |

The prebuild checks the terminal, simulation workers, schematic workers, binaries, plan IDs, runner descriptors, Game Boy firmware and compatible checkpoints. Optional guest files can be absent from both source and build. The Linux runner has its own descriptor. A failed verification triggers a web rebuild attempt followed by another verification. Resolve the first reported mismatch before packaging again.

## Diagnose a mismatch

`CIRCT_WEB_ROOT` points the desktop prebuild to another web checkout. `CIRCT_WORKSPACE_ROOT` points standalone web tools to a workspace. Check both if the displayed revision differs from the one you tested. Compare the original `web/dist` with the copied simulator files and rerun `bun run verify:bundle --desktop` in `web`.

For a browser deployment of the Ruby terminal, the host also needs cross-origin isolation. The development server sends `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp` and `Cross-Origin-Resource-Policy: same-origin`. See [Browser simulation](../simulation/browser-simulation) for the web-only loop.
