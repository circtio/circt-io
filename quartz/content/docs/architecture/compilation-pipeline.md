---
title: "Compilation pipeline"
tags:
  - architecture
  - compiler
  - ruby
---

Compile after selecting the parameters, memory contents and top module. Keep the returned `CIRCT::Design` and pass it to each consumer. This makes the compiler input reproducible even if a testbench later changes the Ruby object.

<figure class="circuit-figure">
  <div class="drawing">
    <div class="bank">
      <a class="node" href="../basics/ruby-dsl-fundamentals"><span>Ruby</span><small>Elaborate a class</small></a>
      <a class="node" href="../synthesis/legacy-ip-integration"><span>HDL</span><small>Import sources</small></a>
      <a class="node" href="./circt-ir-overview"><span>MLIR</span><small>Read text or bytes</small></a>
    </div>
    <svg class="wires" viewBox="0 0 600 36" preserveAspectRatio="none" aria-hidden="true">
      <path d="M100 0V10Q100 16 106 16H494Q500 16 500 10V0M300 0V36M294 29L300 36L306 29"/>
      <circle cx="300" cy="16" r="3.5"/>
    </svg>
    <a class="node core" href="./artifacts"><strong>CIRCT::Design</strong><small>Selected top and verified bytecode</small></a>
    <svg class="wires" viewBox="0 0 600 36" preserveAspectRatio="none" aria-hidden="true">
      <path d="M300 0V36M100 36V22Q100 16 106 16H494Q500 16 500 22V36M94 29L100 36L106 29M294 29L300 36L306 29M494 29L500 36L506 29"/>
      <circle cx="300" cy="16" r="3.5"/>
    </svg>
    <div class="bank">
      <a class="node" href="../simulation/rtl-simulation"><span>Session</span><small>Build and execute</small></a>
      <a class="node" href="../synthesis/verilog-export"><span>Verilog</span><small>Export the hierarchy</small></a>
      <a class="node" href="../synthesis/gate-synthesis"><span>Netlist</span><small>Lower to gates</small></a>
    </div>
  </div>
  <figcaption>Choose one source at the top. Once verified, the same design can feed all three consumers. Follow any block to inspect its interface.</figcaption>
</figure>

## Follow a design through the compiler

| Stage | Input → result | Check at this boundary |
| --- | --- | --- |
| Elaboration | Ruby class and parameters → component hierarchy | Port widths, instance names, parameter values |
| Emission | Hierarchy → module definitions and connections | Selected top and reachable children |
| Verification | Hardware MLIR → verified bytecode | Compiler release, diagnostics, unknown operations |
| Projection | Verified unit → typed module views | Top interface and source locations |
| Target preparation | Design → netlist, HDL or backend model | Target capabilities and test vectors |

`CIRCT.compile` creates a compiler for a single call. Keep a `CIRCT::Compiler` object when you need [local registered frontends](./custom-frontends).

## Capture the contents of a ROM

Run this with `bundle exec ruby capture.rb` after [compiler setup](../installation/dev-environment). Each compile captures the current image in an initialized ROM. The first design retains its own identity when the Ruby testbench replaces a byte.

<!-- test:compiled -->
```ruby
require 'circt/components'
require 'circt/core'

rom = CIRCT::HDL::ROM.new('boot')
rom.load_contents([0x10, 0x20])
first = CIRCT.compile(rom, frontend: :ruby, top: 'Boot')

rom.load_contents([0x11, 0x20])
second = CIRCT.compile(rom, frontend: :ruby, top: 'Boot')
raise 'image change missing' if first.fingerprint == second.fingerprint
raise 'interface changed' unless first.interface.map(&:to_h) == second.interface.map(&:to_h)
puts first.fingerprint, second.fingerprint
```

Use a **class** with `parameters:` to specialize the hardware. Use an **instance** when a loader has already initialized memory or chosen parameter values. An instance has fixed parameters and cannot accept a second set at compile time. Distinct child images can require distinct definitions even if both children share a Ruby class.

## Compile a saved unit

This independent example reloads bytes directly. `frontend: :mlir` takes the contents, so use `File.binread` for a file. Supply the top explicitly when a library contains more than one possible root.

<!-- test:compiled -->
```ruby
require 'circt/core'
require 'circt/components'

original = CIRCT.compile(CIRCT::HDL::FullAdder, frontend: :ruby, top: 'Add')
loaded = CIRCT.compile(original.bytecode, frontend: :mlir, top: 'Add')
raise 'wrong top' unless loaded.top_name == 'Add'
raise 'changed interface' unless loaded.interface.map(&:to_h) == original.interface.map(&:to_h)
puts CIRCT::Codegen.verilog(loaded)
```

Text and bytecode can describe the same hardware while carrying different build fingerprints. Use a shared [test vector suite](../tools/verification) to check behavior. Use the [artifact identity](./artifacts) to decide whether a stored model matches a build.

## Locate a failed stage

A `CIRCT::FrontendError` points to input dispatch, frontend options or a source translator. A `CIRCT::InvalidModule` reports verifier diagnostics. If top selection fails, inspect the module names and pass the exact symbol, including case. A successful import can still contain an external declaration or operation an engine cannot execute. Check the [import report](../synthesis/legacy-ip-integration) and the engine's supported profile before building a model.
