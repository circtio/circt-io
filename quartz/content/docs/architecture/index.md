---
title: "Compiler architecture"
tags:
  - architecture
  - compiler
---

The Ruby frontend elaborates component definitions into hardware MLIR. A **design** contains a verified circuit and its selected top module. A **model** targets one simulator backend. A **session** holds one execution's register and memory state.

| Task | Guide |
| --- | --- |
| Inspect modules, signals and types | [CIRCT and MLIR](./circt-ir-overview) |
| Compile a Ruby component and identify a failing stage | [Compilation pipeline](./compilation-pipeline) |
| Analyze a transformation in isolation | [Dialects and passes](./dialects-and-passes) |
| Select a compiler input and simulation engine | [Frontends and backends](./frontends-and-backends) |
| Save a design, model or source map | [Artifacts and caching](./artifacts) |
| Register another compiler input format | [Custom frontends](./custom-frontends) |
| Integrate another simulator | [Backend plugins](./backend-plugins) |

After [installing the compiler](../installation/dev-environment), inspect the five-bit inverter in [CIRCT and MLIR](./circt-ir-overview). The [RTL simulation guide](../simulation/rtl-simulation) covers model execution.
