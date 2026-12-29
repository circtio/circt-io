---
title: "Compiler architecture"
tags:
  - architecture
  - compiler
---

A component is a recipe. A **design** captures a verified circuit with one selected top module. A **model** contains what a specific simulator needs to run it. A **session** owns one execution of the model, including its current register and memory values.

| Question | Guide |
| --- | --- |
| Which wires, types and operations are in a circuit? | [CIRCT and MLIR](./circt-ir-overview) |
| How does a Ruby class become verified hardware? | [Compilation pipeline](./compilation-pipeline) |
| What can change during lowering? | [Dialects and passes](./dialects-and-passes) |
| Which inputs and outputs work together? | [Frontends and backends](./frontends-and-backends) |
| How do I save a design, model or source map? | [Artifacts and caching](./artifacts) |
| How do I compile my own input format? | [Custom frontends](./custom-frontends) |
| How do I register another simulator? | [Backend plugins](./backend-plugins) |

For a first experiment, [set up the compiler](../installation/dev-environment) and inspect the five-bit inverter in [CIRCT and MLIR](./circt-ir-overview). For an end-to-end test, [drive a session](../simulation/rtl-simulation).
