---
title: "Frontends and backends"
tags:
  - architecture
  - compiler
  - simulation
---

A **frontend** translates input into a verified `CIRCT::Design`. A **backend** builds an executable model from that design. Switch frontends at the compiler boundary and reuse the same simulation and export APIs. A prebuilt model runs without loading the original Ruby component class.

## Accepted compiler inputs

Call `CIRCT.compile(input, frontend: name, top: 'Top')`. The frontend determines what `input` means.

| Frontend | Input | Dependencies and useful options |
| --- | --- | --- |
| `:ruby` | Component class or prepared instance | `circt/dsl` or `circt/components`. Classes accept `parameters:`, instances capture loaded memories. |
| `:mlir` | MLIR text or bytecode bytes | `circt/core`. Pass source `files:`, `provenance:` or verified `hints:` for mapping. |
| `:verilog`, `:systemverilog` | Path to the source | `circt/core` and `circt-verilog`. Supply `tool_args:` or `out_dir:` for staged inspection. |
| `:vhdl`, `:mixed` | VHDL or mixed source input | `circt/import` plus GHDL and the Verilog translator. Review the [mixed-source flow](../synthesis/legacy-ip-integration). |
| [Custom frontend](./custom-frontends) | Application-specific object | Register an emitter on one `CIRCT::Compiler`. |

## Simulation targets

| Workflow | When to choose it |
| --- | --- |
| [Direct Ruby](../installation/getting-started) | Iterate on a component without installing the compiler. |
| [Interpreter session](../simulation/rtl-simulation) | Run verified operations and inspect internal values. |
| [JIT or compiled session](../simulation/performance-tuning) | Reuse a model across enough cycles to justify preparation. |
| [Arcilator or Verilator session](../simulation/rtl-simulation) | Cross-check portable scalar ports in a separately compiled model. |
| [Gate simulation](../simulation/gate-level-simulation) | Run a lowered Boolean network over one or more lanes. |
| [Browser simulator](../simulation/browser-simulation) | Open a prepared board, change inputs and inspect the trace. |
| [Backend plugin](./backend-plugins) | Connect a simulator with its own supported targets and build process. |

## Inspect available adapters

This example needs the [workspace bundle](../installation/dev-environment). It reads adapter registrations without compiling a design. An entry in the registry means an adapter is loaded. Its required tools and native libraries must also be installed before the first build.

<!-- test:compiled -->
```ruby
require 'circt/sim/rust'
require 'circt/sim/arcilator'
require 'circt/sim/verilator'

CIRCT::Backends.default.entries.each do |name, entry|
  p [name, entry.profiles, entry.targets, entry.capabilities]
end
raise 'missing interpreter adapter' unless CIRCT::Backends.default.entries.key?(:interpreter)
```

For a deployable output, choose [Verilog export](../synthesis/verilog-export) or [a reusable model directory](./artifacts). These have different consumers and different compatibility requirements.
