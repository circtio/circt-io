---
title: "Migrating from RHDL"
tags:
  - migration
  - ruby
---

The Ruby SDK changes both the namespace and the representation of compiled hardware. For example, `to_ir` now returns hardware MLIR text. Code that needs a typed Ruby module should call `to_circt_nodes`.

## Workspace and package compatibility

If you used the `0.0.1.pre.1` verifier, update your Gemfile to the [full SDK](../installation/ruby-sdk) at `0.1.0.pre.1` and install matching board gems. The public `rhdl` gem belongs to a different project. For source builds, use the [pinned workspace](../installation/getting-started#get-the-workspace) and its local Gemfile to keep all packages on compatible revisions.

The SDK retains `require 'rhdl'` for existing consumers. New designs can load `circt/dsl`, reusable library parts can load `circt/components` and board programs can require an individual board. The [package guide](../installation/ruby-sdk) lists each entry point.

```ruby
require 'circt/components'

adder = CIRCT::HDL::HalfAdder.new('sum')
adder.set_input(:a, 1)
adder.set_input(:b, 1)
adder.propagate
raise unless [adder.get_output(:cout), adder.get_output(:sum)] == [1, 0]
```

Run this smoke test with the Ruby interpreter before changing compilation. It checks both output bits, so a reversed carry and sum will fail.

## API migration table

| Earlier use | Current API |
| --- | --- |
| `to_ir` as a Ruby module | `to_circt_nodes` for the typed top module |
| `to_flat_ir` | `to_flat_circt_nodes` for a flattened typed module |
| `to_circt` for FIRRTL | `to_firrtl` or `to_firrtl_hierarchy` |
| MLIR for one module | `to_mlir`, `to_ir` or `to_circt` |
| MLIR including instantiated children | `to_mlir_hierarchy` or `to_circt_design.mlir` |
| `collect_submodule_specs` | `design.modules` and `design.component_names` preserve parameter specializations |
| A handwritten simulator payload | `CIRCT.compile(component, frontend: :ruby)` and `CIRCT::Session.open(design, backend: :interpreter)` |
| Direct Verilog emission | `to_verilog` invokes the pinned `firtool` on the hierarchy |

New compilation, netlist lowering and export require [the compiler installation](../installation/dev-environment). Apply an explicit top when a library has multiple roots. For a ROM initialized in Ruby, compile the loaded instance to capture its memory image.

## Replay existing simulation artifacts

Existing runtime JSON has a compatibility reader. The native IR simulator accepts `input_format: :circt` for that data and `:plan` for a binary execution plan. For new work, save the whole [model directory](../architecture/artifacts) with its manifest. Use a matching runtime and target, and rebuild if validation fails.

Re-run the same inputs on the original Ruby reference and the new session. Compare the value before each edge as well as after it. A missing clock transition can otherwise look like a broken import. See the [workspace migration table](https://github.com/circtio/circt-workspace/blob/main/CHANGELOG.md#circt-api-migration) for the original call names.
