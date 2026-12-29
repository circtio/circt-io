---
title: "Documentation"
---

CIRCT provides a Ruby DSL for hardware design, a test API and a compiler for simulation and Verilog export. [Install the Ruby interpreter](./installation/getting-started), [verify a patch from a coding agent](./tools/coding-agents) or [inspect a processor in the browser](./simulation/browser-simulation).

<div class="topics-grid">

<div class="topic-card">
<h2><a href="./installation/">Installation</a></h2>
<p class="topic-desc">Install the Ruby SDK, CLI and simulation engines.</p>
<ul>
<li><a href="./installation/getting-started">Getting started</a></li>
<li><a href="./installation/first-circuit">Register enable and reset</a></li>
<li><a href="./installation/dev-environment">Development environment</a></li>
<li><a href="./installation/ruby-sdk">Ruby SDK entry points</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./introduction/">Hardware development model</a></h2>
<p class="topic-desc">Distinguish elaboration, compilation and simulation.</p>
<ul>
<li><a href="./introduction/what-is-circt">CIRCT overview</a></li>
<li><a href="./introduction/why-ruby-for-hardware">Hardware generation in Ruby</a></li>
<li><a href="./introduction/circt-vs-traditional-hdl">Ruby and Verilog interoperability</a></li>
<li><a href="./introduction/migration">Migrating from RHDL</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./basics/">Ruby hardware DSL</a></h2>
<p class="topic-desc">Define component ports, signal widths and test vectors.</p>
<ul>
<li><a href="./basics/ruby-dsl-fundamentals">DSL fundamentals</a></li>
<li><a href="./basics/signals-and-types">Signals and widths</a></li>
<li><a href="./basics/ports-and-interfaces">Ports and interfaces</a></li>
<li><a href="./basics/testing-with-rspec">Test vectors and RSpec</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./components/">Component library</a></h2>
<p class="topic-desc">Look up pin names, widths and timing for 57 components.</p>
<ul>
<li><a href="./components/combinational-logic">Combinational logic</a></li>
<li><a href="./components/sequential-logic">Registers and counters</a></li>
<li><a href="./components/memory-components">RAM, ROM and queues</a></li>
<li><a href="./components/state-machines">State machines</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./simulation/">Simulation</a></h2>
<p class="topic-desc">Run a design on a selected backend and compare traces.</p>
<ul>
<li><a href="./simulation/browser-simulation">Browser simulator</a></li>
<li><a href="./simulation/rtl-simulation">RTL sessions</a></li>
<li><a href="./simulation/gate-level-simulation">Gate simulation</a></li>
<li><a href="./simulation/performance-tuning">Measuring performance</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./synthesis/">HDL integration and synthesis</a></h2>
<p class="topic-desc">Import existing HDL, generate Verilog or inspect a gate netlist.</p>
<ul>
<li><a href="./synthesis/verilog-export">Verilog export</a></li>
<li><a href="./synthesis/legacy-ip-integration">Import HDL and regenerate Ruby</a></li>
<li><a href="./synthesis/gate-synthesis">Gate synthesis</a></li>
<li><a href="./synthesis/fpga-workflows">FPGA workflow</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./tools/">Developer tools</a></h2>
<p class="topic-desc">Reproduce failures locally and run regressions in CI.</p>
<ul>
<li><a href="./tools/coding-agents">Circuit verification with coding agents</a></li>
<li><a href="./tools/cli">Command-line reference</a></li>
<li><a href="./tools/debugging">Debugging and VCD</a></li>
<li><a href="./tools/diagrams">Diagrams and visualizer</a></li>
<li><a href="./tools/embedding">Circuit embeds</a></li>
<li><a href="./tools/desktop">Desktop simulator</a></li>
<li><a href="./tools/verification">Verification and conformance</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./architecture/">Compiler architecture</a></h2>
<p class="topic-desc">Inspect MLIR, cache compiled models and register backends.</p>
<ul>
<li><a href="./architecture/circt-ir-overview">CIRCT and MLIR</a></li>
<li><a href="./architecture/compilation-pipeline">Compilation pipeline</a></li>
<li><a href="./architecture/dialects-and-passes">Dialects and passes</a></li>
<li><a href="./architecture/frontends-and-backends">Frontends and backends</a></li>
<li><a href="./architecture/artifacts">Artifacts and caches</a></li>
<li><a href="./architecture/custom-frontends">Custom frontends</a></li>
<li><a href="./architecture/backend-plugins">Backend plugins</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./showcase/">Systems and processors</a></h2>
<p class="topic-desc">Run handwritten Ruby models and compare imported RTL.</p>
<ul>
<li><a href="./showcase/8bit-cpu">CPU8</a></li>
<li><a href="./showcase/building-a-6502">MOS 6502</a></li>
<li><a href="./showcase/apple-ii-system">Apple II</a></li>
<li><a href="./showcase/game-boy-implementation">Game Boy</a></li>
<li><a href="./showcase/risc-v-rv32i">RISC-V</a></li>
<li><a href="./showcase/ao486">AO486 import</a></li>
<li><a href="./showcase/sparc64">SPARC64 import</a></li>
</ul>
</div>

</div>

## Implementation guides

The [implementation guides](https://circt.io/blog/) pair browser experiments with local Ruby tests. Compare [logic gates and adders](https://circt.io/blog/series/foundations/), trace [CPU8 writeback](https://circt.io/blog/series/cpu8/) or inspect [MOS 6502 bus cycles](https://circt.io/blog/series/mos-6502/). System examples cover [Apple II text memory](https://circt.io/blog/series/apple-ii/), [Game Boy LCD timing](https://circt.io/blog/series/game-boy/) and [RISC-V address translation](https://circt.io/blog/series/risc-v/).
