---
title: "CIRCT overview"
tags:
  - introduction
  - circt
---

The [CIRCT toolkit](https://github.com/circtio/circt-workspace) combines a Ruby hardware DSL, a test API and simulation backends. The Ruby interpreter evaluates components directly. The compiler uses [LLVM CIRCT](https://circt.llvm.org/) to verify and transform hardware designs for simulation and Verilog export.

Ruby is the first language frontend for defining hardware. [Frontends](../architecture/frontends-and-backends) translate source into a common design representation, so the backend can run the design independently of its source language.

## A combinational testbench

Set A and B to 1 and compare XOR with OR. XOR produces 0 because the inputs agree. OR produces 1 because at least one input is high.

<div data-lab="gates"></div>

This model computes all the gate outputs in parallel. Selecting a gate changes which output you inspect. To run the XOR part of the experiment locally, save this as `xor.rb` and follow [the Ruby setup](../installation/getting-started).

```ruby
require 'circt/dsl'

class Different < CIRCT::Component
  input :a
  input :b
  output :y
  behavior { y <= a ^ b }
end

gate = Different.new('compare')
gate.set_input(:a, 1)
gate.set_input(:b, 1)
gate.propagate
raise unless gate.get_output(:y) == 0
```

`behavior` describes the dependency between wires. The last five lines are the **testbench**. They instantiate the circuit, drive its pins, settle the logic and assert the answer. Change `^` to `|` and the assertion fails for the same two inputs.

## Components, testbenches and compiler inputs

The Ruby DSL builds the hardware description. Parameters fix dimensions such as the number of bits in a register. Running the Ruby that constructs this description is called **elaboration**. Later, changing a pin changes the values flowing through the circuit.

| Software workflow | Hardware operation |
| --- | --- |
| Configure a dependency | Instantiate a component with fixed parameters and connect its ports |
| Run a unit test | Drive input values, settle the circuit and check output values |
| Advance an event loop | Apply a clock edge so registers sample their inputs together |
| Inspect a failing run | Trace signals over time, find the first wrong value and follow its source |
| Produce a build artifact | Compile a verified design to a backend model or export Verilog |

The compiler accepts hardware MLIR, an intermediate representation with operations for modules, combinational logic and state. [Importing HDL](../synthesis/legacy-ip-integration) gives existing Verilog, SystemVerilog and staged VHDL designs a route into the same tools.

## Simulation backends

Use the Ruby interpreter while changing a component. Run the same [pin vectors](../basics/testing-with-rspec) through a compiled model when you want an independent check. The [backend guide](../architecture/frontends-and-backends) explains the different engines, startup costs and debugging controls.

Browser experiments execute precompiled models in WebAssembly workers. Edit the Ruby source locally to change the circuit itself. The [register test](../installation/first-circuit) adds clock, enable and reset signals. The [agent workflow](../tools/coding-agents) uses a fixed truth table to verify a proposed logic change.
