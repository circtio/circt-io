---
title: What is CIRCT?
date: 2025-01-20
tags:
  - introduction
  - circt
---

[LLVM CIRCT](https://circt.llvm.org/) is a collection of hardware compiler tools built on MLIR. The [circtio workspace](https://github.com/circtio/circt-workspace) uses those tools to connect hardware descriptions, simulators and applications. The Ruby hardware language you’ll see in older examples is called RHDL. New Ruby examples use the `CIRCT` namespace.

To see a design run before installing anything, [step through the CPU8 program](https://circt.io/blog/cpu8/). The program fits in eight bytes. Its processor has registers, an arithmetic unit and a controller that sequences memory reads and writes.

## What connects the tools?

Different source languages can describe the same circuit. MLIR is the shared representation that lets the compiler inspect that circuit. CIRCT defines groups of operations called dialects. For example, `hw.module` declares a hardware module, `comb.mux` chooses between two values and the `seq` dialect describes state such as registers.

| Starting point | How it reaches the compiler |
| --- | --- |
| [Ruby SDK](https://github.com/circtio/circt-rb) | Elaborate components, ports and behavior into hardware MLIR. |
| [JavaScript SDK](https://github.com/circtio/circt-js) or [Rust SDK](https://github.com/circtio/circt-rs) | Generate or read MLIR, check it and produce bytecode. |
| [Existing HDL](./circt-vs-traditional-hdl) | Import Verilog or SystemVerilog with `circt-verilog`. Mixed VHDL projects use GHDL staging. |
| [Another frontend](https://github.com/circtio/circt-docs/blob/main/examples/frontend.rb) | Supply hardware MLIR and identify the top module. |

Compiling a new design requires the pinned CIRCT tools. Verification checks the MLIR and the compiler selects a top module. The resulting design carries bytecode and available source information. You can also raise supported imported designs into editable Ruby.

## What runs a simulation?

The simulation backend chooses how to turn the verified design into an executable model.

- The Rust interpreter, JIT and compiler consume a binary execution plan.
- Arcilator lowers the circuit through LLVM.
- Verilator uses SystemVerilog emitted by `firtool`.
- Gate simulation uses a separate synthesis step when you want to inspect or exercise the resulting gates.

A saved model can run on its matching runtime and target without reinstalling the compiler. In the [browser simulator](https://circt.io/simulator/), a worker runs WebAssembly while the page handles controls and display.

Ruby also has a direct interpreter. You can change a component, drive its inputs and inspect outputs in a shell with just Ruby. To compare that reference against compiled models, use the same pin changes and expected outputs on each.

## Try a design

[Run an inverter](../installation/getting-started) or [build an eight-bit register](../installation/first-circuit). The [component guide](https://github.com/circtio/circt-docs/blob/main/docs/components.md) covers reusable building blocks. The [compiler guide](https://github.com/circtio/circt-docs/blob/main/docs/circt.md#compile-once-and-run) shows how to open sessions with different backends.
