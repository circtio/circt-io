---
title: "Documentation"
---

[Run your first Ruby circuit](./installation/getting-started), [try a live adder](https://circt.io/blog/full-adder/) or [open a running board](https://circt.io/simulator/). The guides use the [pinned workspace](https://github.com/circtio/circt-workspace) so the same design can be tested, compiled, inspected and exported.

<div class="topics-grid">

<div class="topic-card">
<h2><a href="./installation/">Start here</a></h2>
<p class="topic-desc">Set up a workspace and run one circuit.</p>
<ul>
<li><a href="./installation/getting-started">Getting started</a></li>
<li><a href="./installation/first-circuit">Your first circuit</a></li>
<li><a href="./installation/dev-environment">Development environment</a></li>
<li><a href="./installation/ruby-sdk">Ruby SDK entry points</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./introduction/">Concepts</a></h2>
<p class="topic-desc">Connect familiar software patterns to hardware.</p>
<ul>
<li><a href="./introduction/what-is-circt">What is CIRCT?</a></li>
<li><a href="./introduction/why-ruby-for-hardware">Why Ruby for hardware?</a></li>
<li><a href="./introduction/circt-vs-traditional-hdl">Ruby and traditional HDLs</a></li>
<li><a href="./introduction/migration">Migrating from RHDL</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./basics/">Ruby hardware DSL</a></h2>
<p class="topic-desc">Build and test reusable interfaces.</p>
<ul>
<li><a href="./basics/ruby-dsl-fundamentals">DSL fundamentals</a></li>
<li><a href="./basics/signals-and-types">Signals and widths</a></li>
<li><a href="./basics/ports-and-interfaces">Ports and interfaces</a></li>
<li><a href="./basics/testing-with-rspec">Test vectors and RSpec</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./components/">Component library</a></h2>
<p class="topic-desc">Choose a part or write your own.</p>
<ul>
<li><a href="./components/combinational-logic">Combinational logic</a></li>
<li><a href="./components/sequential-logic">Registers and counters</a></li>
<li><a href="./components/memory-components">RAM, ROM and queues</a></li>
<li><a href="./components/state-machines">State machines</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./simulation/">Simulation</a></h2>
<p class="topic-desc">Step a clock, read a bus and compare models.</p>
<ul>
<li><a href="./simulation/browser-simulation">Browser simulator</a></li>
<li><a href="./simulation/rtl-simulation">RTL sessions</a></li>
<li><a href="./simulation/gate-level-simulation">Gate simulation</a></li>
<li><a href="./simulation/performance-tuning">Measuring performance</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./synthesis/">Import and export</a></h2>
<p class="topic-desc">Carry a module into another design.</p>
<ul>
<li><a href="./synthesis/verilog-export">Verilog export</a></li>
<li><a href="./synthesis/legacy-ip-integration">Import HDL and regenerate Ruby</a></li>
<li><a href="./synthesis/gate-synthesis">Gate synthesis</a></li>
<li><a href="./synthesis/fpga-workflows">FPGA workflow</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./tools/">Tools and workflows</a></h2>
<p class="topic-desc">Debug a circuit and share it with a team.</p>
<ul>
<li><a href="./tools/cli">Command-line reference</a></li>
<li><a href="./tools/debugging">Debugging and VCD</a></li>
<li><a href="./tools/diagrams">Diagrams and visualizer</a></li>
<li><a href="./tools/embedding">Embed a live circuit</a></li>
<li><a href="./tools/desktop">Desktop simulator</a></li>
<li><a href="./tools/verification">Verification and conformance</a></li>
</ul>
</div>

<div class="topic-card">
<h2><a href="./architecture/">Compiler architecture</a></h2>
<p class="topic-desc">Explore the verified design and extend the toolchain.</p>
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
<p class="topic-desc">Trace handwritten hardware and imported reference designs.</p>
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

## Learn by building

The [engineering journal](https://circt.io/blog/) traces real implementations from [gates and adders](https://circt.io/blog/series/foundations/) through an [eight-bit processor](https://circt.io/blog/series/cpu8/) and a [6502](https://circt.io/blog/series/mos-6502/). Follow a memory-mapped display on the [Apple II](https://circt.io/blog/series/apple-ii/), a clocked LCD on the [Game Boy](https://circt.io/blog/series/game-boy/) or a supervisor-mode store on [RISC-V](https://circt.io/blog/series/risc-v/).
