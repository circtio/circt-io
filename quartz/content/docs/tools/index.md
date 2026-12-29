---
title: "Developer tools"
tags:
  - tools
---

The CLI, Ruby test API and browser simulator operate on different stages of a design. Use a Ruby test to reproduce a failing input, a probe to identify the first incorrect signal and a compiled model to verify the fix across backends.

| Task | Guide |
| --- | --- |
| Scope a patch to one component and verify the agent's output against a fixed test | [Circuit verification with coding agents](./coding-agents) |
| Inspect a component, run a board or export Verilog | [Command-line reference](./cli) |
| Pause on a signal change or record a waveform | [Debugging, probes and VCD](./debugging) |
| Render a component hierarchy and trace a connection | [Diagrams and visualizer](./diagrams) |
| Embed a compiled model and export samples as CSV | [Circuit embeds](./embedding) |
| Package the simulator and Ruby terminal | [Desktop simulator](./desktop) |
| Run scoped regression suites and compare backends in CI | [Verification and conformance](./verification) |

The [Ruby SDK](../installation/ruby-sdk) lists package entry points for local programs. The [browser simulator](../simulation/browser-simulation) runs precompiled [system models](../showcase/).
