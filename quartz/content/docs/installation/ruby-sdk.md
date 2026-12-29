---
title: "Ruby SDK"
tags:
  - installation
  - ruby
  - packages
---

The Ruby SDK is split into small gems. A test that only needs gates can load the component library. A compiler service can inspect a design without loading the Ruby hardware frontend. The workspace pins the versions used together in these guides.

## Pick an entry point

From the [initialized workspace](./getting-started), use `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib example.rb` for simple components. For full SDK programs follow [Development environment](./dev-environment), then use `bundle exec ruby example.rb`.

| Require path | What it provides |
| --- | --- |
| `circt/dsl` | `CIRCT::Component`, `CIRCT::SequentialComponent` and the reference interpreter |
| `circt/components` | Reusable `CIRCT::HDL` gates, arithmetic units, registers and storage |
| `circt/test` | `CIRCT::Test.check` for input vectors and assertions |
| `circt/core` | `CIRCT.compile`, `CIRCT::Compiler`, verified designs, the host and code generation |
| `circt/import` | Typed import reports, mixed sources and staged VHDL |
| `circt/raise` | Regeneration of supported MLIR as Ruby components |
| `circt/synth` | Gate-level lowering |
| `circt/sim` | Model loading, sessions and the backend registry |
| `circt/sim/rust` | Native interpreter, JIT and ahead-of-time compiler |
| `circt/sim/arcilator` | LLVM-based simulation |
| `circt/sim/verilator` | Verilator simulation of generated SystemVerilog |
| `circt/sim/gates` | Parallel gate-level simulation |
| `circt/debug` | Probes, watchpoints, breakpoints and waveform capture |
| `circt/tui` | Terminal debugger |
| `circt/diagram` | Schematics, hierarchy and graph output |
| `circt/cli` | CLI and task implementations |
| `circt` | SDK umbrella, built-in session adapters and compatibility layer |

For an individual gem name, replace the slash in a require path with a dash, including both slashes in `circt/sim/gates`. The [entry point tests](https://github.com/circtio/circt-rb/blob/main/test/entrypoints.rb) load each in isolation. `circt/verifier` is a focused entry point in `circt-core`.

## Load a component

Save the following as `half_adder.rb`. The two one-bit inputs can produce a two-bit answer. The carry travels on its own wire.

```ruby
require 'circt/components'
require 'circt/test'

adder = CIRCT::HDL::HalfAdder.new('half')
vectors = [0, 1].product([0, 1]).map do |a, b|
  { inputs: { a: a, b: b },
    outputs: { sum: (a + b) & 1, cout: (a + b) >> 1 } }
end
p CIRCT::Test.check(adder, vectors).last
```

Run `bundle exec ruby half_adder.rb`. The final row has `sum` equal to 0 and `cout` equal to 1. The [test API](../basics/testing-with-rspec) raises on the first mismatched pin.

## Load one board

The example gems are separate from the SDK. The umbrella `require 'circt/examples'` loads board code on demand. A focused require such as `require 'circt/examples/cpu8'` brings in one board directly.

| Suffix after `circt/examples/` | Entry point inside `CIRCT::Examples` |
| --- | --- |
| [cpu8](../showcase/8bit-cpu) | `CPU8::Harness` |
| [mos6502](../showcase/building-a-6502) | `MOS6502::CPU`, `MOS6502::Assembler` |
| [apple2](../showcase/apple-ii-system) | `Apple2::Apple2` |
| [gameboy](../showcase/game-boy-implementation) | `GameBoy::Gameboy` |
| [riscv](../showcase/risc-v-rv32i) | `RISCV::CPU`, `RISCV::Pipeline::CPU` |
| [ao486](../showcase/ao486) | `AO486::Import::CpuImporter` |
| [sparc64](../showcase/sparc64) | `SPARC64::Import::SystemImporter` |

The five handwritten designs support Ruby simulation. Importers require the full compiler setup. `circt/examples/gameboy/import` selects the separate Game Boy import path. Set `CIRCT_EXAMPLES_ROOT` before requiring the gem if a runner needs assets outside the usual workspace layout.

## Package a change

Use `bundle exec rake packages:check` from the workspace. It builds and checks the gems in isolation, which catches references to undeclared neighbors. When using installed native plugins, build their libraries before starting a new Ruby process. See [installation and engine selection](./dev-environment#add-native-simulation).

## Frontend roadmap

| Frontend | Status |
| --- | --- |
| JavaScript | Coming soon |
| Python | Coming soon |
| Rust | Coming soon |
