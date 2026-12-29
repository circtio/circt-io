---
title: "Migrating from RHDL"
tags:
  - migration
  - ruby
---

If a previously working script calls `to_ir` and then tries to walk a Ruby object, start here. That method now returns hardware MLIR text. Changing the module prefix alone leaves this difference in place.

## Move the project first

Use [the pinned workspace](../installation/getting-started) and its local Gemfile. The public `rhdl` gem belongs to another project. The public `circt` verifier preview exposes a smaller interface. Keep examples and all SDK gems on the revisions selected together by the workspace.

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

## Choose the representation you need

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

## Recover an older run

Existing runtime JSON has a compatibility reader. The native IR simulator accepts `input_format: :circt` for that data and `:plan` for a binary execution plan. For new work, save the whole [model directory](../architecture/artifacts) with its manifest. Use a matching runtime and target, and rebuild if validation fails.

Re-run the same inputs on the original Ruby reference and the new session. Compare the value before each edge as well as after it. A missing clock transition can otherwise look like a broken import. See the [workspace migration table](https://github.com/circtio/circt-workspace/blob/main/CHANGELOG.md#circt-api-migration) for the original call names.
