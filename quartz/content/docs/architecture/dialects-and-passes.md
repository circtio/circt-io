---
title: "Dialects and passes"
tags:
  - architecture
  - compiler
  - mlir
---

A dialect groups related operations. A pass transforms or checks those operations. For example, a pass can fold constant expressions or turn a procedural process into a register and a mux. The Ruby SDK targets the `hw-comb-seq-1` execution profile. A simulator can support that profile while imposing its own limits on memories, widths or clocks.

## Know which layer you are looking at

| Vocabulary | Role in this toolchain |
| --- | --- |
| `hw` | Modules, instances, constants, aggregates and outputs |
| `comb` | Combinational arithmetic, selections, comparisons and bit operations |
| `seq` | Clocks and state such as registers and memory operations |
| `moore`, `llhd` | Source and signal semantics during HDL import |
| `arith`, `scf` and control flow | Computations or processes that may require further lowering |
| `sv` | SystemVerilog constructs on the export path |
| `arc` | Simulation-oriented lowering for the Arcilator path |

The [SystemVerilog importer](../synthesis/legacy-ip-integration) can encounter processes, waits, procedural assignments and multiple drivers. The compiler normalizes supported signal operations, lowers processes when needed, canonicalizes expressions and resolves remaining signals by identity. Inspect `design.provenance` for passes recorded by an import. A normalized design should preserve meaningful state and connectivity.

## Count what a module contains

After [compiler setup](../installation/dev-environment), run this with Bundler. The example prints an operation histogram for each definition, then asks the focused verifier to check the complete module text.

<!-- test:compiled -->
```ruby
require 'circt/components'
require 'circt/core'

design = CIRCT.compile(CIRCT::HDL::Register, frontend: :ruby, top: 'StoreByte')
design.hierarchy.each do |name, mod|
  puts name
  p mod.operations.map(&:name).tally
end
verified = CIRCT::Verifier.compile(design.mlir)
raise 'no bytecode' if verified.bytecode.empty?
File.write('store.mlir', design.mlir)
```

Use a scratch directory or choose a fresh file name. A standalone verifier client only needs `require 'circt/verifier'` and the matching `circt-opt`. `CIRCT::Verifier.verify!` returns a fingerprint. `compile` also returns bytecode.

## Inspect a pass in isolation

In the directory containing `store.mlir`, print the canonicalized unit without changing the original.

```sh
circt-opt --version
circt-opt --canonicalize --cse store.mlir
```

Canonicalization simplifies operations. Common subexpression elimination (`--cse`) can share identical computations. Compare the module's input and output types and the clock and reset feeding each register. Avoid using operation counts as a correctness test. Check reset between edges and on the edge by replaying [RTL tests](../simulation/rtl-simulation).

`CIRCT::Tooling` wraps external translators and staged preparation for Arcilator. `CIRCT::Host` provides compiled helpers for projection, signal normalization and related conversions. Use [the compiler entry points](./compilation-pipeline) for normal application code so verification and top selection stay together.
