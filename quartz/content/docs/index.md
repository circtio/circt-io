---
title: Documentation
---

[Run your first circuit](./installation/getting-started) with Ruby, or [try a running system](https://circt.io/simulator/) in your browser. The [CIRCT workspace](https://github.com/circtio/circt-workspace) pins compatible versions of the SDKs, compiler tools and simulators.

<div class="topics-grid">

<div class="topic-card">
<h2><a href="./introduction/">Introduction</a></h2>
<p class="topic-desc">How a circuit reaches a simulator</p>
<ul>
<li><a href="./introduction/what-is-circt">What is CIRCT?</a></li>
<li><a href="./introduction/why-ruby-for-hardware">Why Ruby for hardware?</a></li>
<li><a href="./introduction/circt-vs-traditional-hdl">Ruby and traditional HDLs</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./installation/">Installation</a></h2>
<p class="topic-desc">From a checkout to Verilog</p>
<ul>
<li><a href="./installation/getting-started">Getting started</a></li>
<li><a href="./installation/dev-environment">Development environment</a></li>
<li><a href="./installation/first-circuit">Your first circuit</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="https://github.com/circtio/circt-docs">SDK guides</a></h2>
<p class="topic-desc">Write a design or bring your own MLIR</p>
<ul>
<li><a href="https://github.com/circtio/circt-rb">Ruby SDK and interpreter</a></li>
<li><a href="https://github.com/circtio/circt-js">JavaScript SDK</a></li>
<li><a href="https://github.com/circtio/circt-rs">Rust SDK</a></li>
<li><a href="https://github.com/circtio/circt-docs/blob/main/docs/circt.md#extending-the-toolchain">Add a frontend or simulator</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="https://github.com/circtio/circt-docs/blob/main/docs/circt.md">Compiler and tools</a></h2>
<p class="topic-desc">Compile, simulate and inspect hardware</p>
<ul>
<li><a href="https://github.com/circtio/circt-docs/blob/main/docs/cli.md">Command-line reference</a></li>
<li><a href="https://github.com/circtio/circt-docs/blob/main/docs/circt.md#import-and-regeneration">Import HDL and raise it to Ruby</a></li>
<li><a href="https://github.com/circtio/circt-docs/blob/main/docs/circt.md#compile-once-and-run">Run a design on different backends</a></li>
<li><a href="https://github.com/circtio/circt-docs/blob/main/docs/web_simulator.md">Web simulator and desktop app</a></li>
</ul>
</div>

</div>

## Interactive walkthroughs

- [CPU8](https://circt.io/blog/cpu8/) shows how a sum moves from the accumulator to memory.
- [MOS 6502](https://circt.io/blog/mos-6502/) follows an indirect jump at the end of a memory page.
- [Apple II](https://circt.io/blog/apple-ii/) follows a 6502 store across a text screen.
- [RISC-V](https://circt.io/blog/risc-v/) changes a branch instruction one bit at a time.
- [Game Boy](https://circt.io/blog/game-boy/) traces a button press to the first changed pixels.

## Earlier RHDL guides

These pages describe earlier versions of the Ruby components and tools. Some APIs and commands have changed. The current compiler starts from hardware MLIR. Gate synthesis is optional. Use the [migration guide](https://github.com/circtio/circt-docs/blob/main/docs/circt.md#migrating-from-1x) to update older examples.

<div class="topics-grid">

<div class="topic-card">
<h3><a href="./basics/">Basics</a></h3>
<p class="topic-desc">Core language concepts</p>
<ul>
<li><a href="./basics/ruby-dsl-fundamentals">Ruby DSL Fundamentals</a></li>
<li><a href="./basics/signals-and-types">Signals and Types</a></li>
<li><a href="./basics/ports-and-interfaces">Ports and Interfaces</a></li>
<li><a href="./basics/testing-with-rspec">Testing with RSpec</a></li>
</ul>
</div>

<div class="topic-card">
<h3><a href="./components/">Components</a></h3>
<p class="topic-desc">Building blocks of digital design</p>
<ul>
<li><a href="./components/combinational-logic">Combinational Logic</a></li>
<li><a href="./components/sequential-logic">Sequential Logic</a></li>
<li><a href="./components/memory-components">Memory Components</a></li>
<li><a href="./components/state-machines">State Machines</a></li>
</ul>
</div>

<div class="topic-card">
<h3><a href="./architecture/">Architecture</a></h3>
<p class="topic-desc">Historical compiler internals</p>
<ul>
<li><a href="./architecture/circt-ir-overview">Gate-level IR</a></li>
<li><a href="./architecture/dialects-and-passes">Dialects and Passes</a></li>
<li><a href="./architecture/compilation-pipeline">Compilation Pipeline</a></li>
<li><a href="./architecture/frontends-and-backends">Frontends and Backends</a></li>
</ul>
</div>

<div class="topic-card">
<h3><a href="./simulation/">Simulation</a></h3>
<p class="topic-desc">Running and testing designs</p>
<ul>
<li><a href="./simulation/rtl-simulation">RTL Simulation</a></li>
<li><a href="./simulation/gate-level-simulation">Gate-Level Simulation</a></li>
<li><a href="./simulation/browser-simulation">Browser-Based Simulation</a></li>
<li><a href="./simulation/performance-tuning">Performance Tuning</a></li>
</ul>
</div>

<div class="topic-card">
<h3><a href="./synthesis/">Synthesis</a></h3>
<p class="topic-desc">From design to hardware</p>
<ul>
<li><a href="./synthesis/gate-synthesis">Gate Synthesis</a></li>
<li><a href="./synthesis/verilog-export">Verilog Export</a></li>
<li><a href="./synthesis/fpga-workflows">FPGA Workflows</a></li>
<li><a href="./synthesis/legacy-ip-integration">Legacy IP Integration</a></li>
</ul>
</div>

<div class="topic-card">
<h3><a href="./showcase/">Showcase</a></h3>
<p class="topic-desc">Real hardware implementations</p>
<ul>
<li><a href="./showcase/building-a-6502">Building a 6502 Processor</a></li>
<li><a href="./showcase/apple-ii-system">Apple II System Design</a></li>
<li><a href="./showcase/game-boy-implementation">Game Boy Implementation</a></li>
<li><a href="./showcase/risc-v-rv32i">RISC-V RV32I</a></li>
<li><a href="./showcase/8bit-cpu">8-bit CPU Tutorial</a></li>
</ul>
</div>

</div>
