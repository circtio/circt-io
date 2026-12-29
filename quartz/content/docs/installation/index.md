---
title: "Installation"
---

Install the Ruby interpreter from RubyGems or run it from a source checkout. Verilog export requires the compiler. A compiled simulation also requires an engine for the target platform.

| Task | Dependencies | Guide |
| --- | --- | --- |
| Inspect a precompiled model | A browser with WebAssembly | [Browser simulator](../simulation/browser-simulation) |
| Run a component test | Ruby 3.1 or later and `circt-dsl` | [Getting started](./getting-started) |
| Verify register timing | Ruby and `circt-dsl` | [Register enable and reset](./first-circuit) |
| Reproduce a failing test with an agent | Ruby, `circt-dsl` and a local coding agent | [Circuit verification with coding agents](../tools/coding-agents) |
| Load a board, debugger or compiler API | The `circt` SDK and any required board gems | [Ruby SDK](./ruby-sdk) |
| Develop the SDK from source | Git with symlinks and Ruby | [Source checkout](./getting-started#get-the-workspace) |
| Generate Verilog or simulate compiled hardware | The pinned compiler and any required engine | [Development environment](./dev-environment) |

For existing RHDL projects, check [API changes and artifact compatibility](../introduction/migration) before upgrading.
