---
title: "CIRCT and MLIR"
tags:
  - architecture
  - compiler
  - mlir
---

MLIR is a framework for representing programs at different levels of abstraction. The upstream [CIRCT project](https://circt.llvm.org/) gives MLIR a vocabulary for hardware. The Ruby SDK uses that vocabulary to describe components, typed ports, connections and the operations inside each module.

## Inspect a verified design

After [installing the compiler](../installation/dev-environment), save this as `inspect_design.rb` and run `bundle exec ruby inspect_design.rb`. The component's default width is eight. The parameter override selects five bits for this design.

<!-- test:compiled -->
```ruby
require 'circt/components'
require 'circt/core'

design = CIRCT.compile(CIRCT::HDL::BitwiseNot, frontend: :ruby,
                       top: 'Invert5', parameters: { width: 5 })

p design.interface.map(&:to_h)
p design.operations.map(&:name)
puts design.mlir
raise 'wrong pins' unless design.interface.map(&:width) == [5, 5]
raise 'missing inverter' unless design.operations.any? { |op| op.name == 'comb.xor' }
```

Follow the value from input `a` to output `y`. The notation `i5` means a five-bit integer. A negative one at that width has five one bits. XOR with this constant flips every input bit.

| Operation in the output | Meaning |
| --- | --- |
| `hw.module` | Define the named circuit and its public interface |
| `hw.constant` | Create the all-ones value at the selected width |
| `comb.xor` | Combine the constant with `a` |
| `hw.output` | Connect the expression to the module result |

Names beginning with `%` identify individual values. Use the defining operation to follow a value backwards. The order of the printed lines expresses data dependencies. A new line doesn't consume a clock cycle.

## Design inspection API

| Design method | Use it for |
| --- | --- |
| `top_name` and `interface` | Matching a named top and pin types to a testbench |
| `top` and `modules` | Inspecting the top module and module definitions |
| `hierarchy` and `operations` | Traversing typed operations in the selected hierarchy |
| `flat` | Looking through connected instances and finding resolved names |
| `mlir` and `bytecode` | Printing the complete unit or saving verified binary input |
| `debug_map.resolve('y')` | Locating the source operation that drives a signal |

The physical name of an internal wire can include its instance path. If a top pin and a child signal would share a name, the flattened view disambiguates them. Use the actual name in the [schematic](../tools/diagrams) or a trace. Avoid tests that depend on temporary value names.

A verified module has passed structural and type checks. Its truth table can still be wrong. [Test its behavior](../basics/testing-with-rspec) before using the same design for [Verilog export](../synthesis/verilog-export) or native simulation.
