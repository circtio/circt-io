---
title: "Ruby SDK"
tags:
  - installation
  - ruby
  - packages
---

The Ruby SDK is split into small gems. A test that only needs gates can load the component library. A compiler service can inspect a design without loading the Ruby hardware frontend. The workspace pins the versions used together in these guides.

## Install from RubyGems

Use Ruby 3.1 or later. The [CIRCT prerelease](https://rubygems.org/gems/circt/versions/0.1.0.pre.1) installs the 17 SDK gems, including the test library and CLI. Building `fiddle` requires a C compiler, Make and the development headers for libffi and your Ruby version. For system Ruby on Debian or Ubuntu, install `build-essential`, `ruby-dev` and `libffi-dev`.

```sh
gem install circt --pre
ruby -rcirct -e 'puts CIRCT::VERSION'
circt --help
```

The examples use version `0.1.0.pre.1`. To pin this version with Bundler, add `gem 'circt', '0.1.0.pre.1'` to your Gemfile. Run `bundle install` and prefix Ruby commands with `bundle exec`. For small circuits that only need the interpreter, [install the DSL alone](./getting-started#install-the-interpreter).

## Ruby entry points

With the installed SDK, run `ruby example.rb`. From an [initialized source checkout](./getting-started#get-the-workspace), use `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib example.rb` for simple components. For full SDK programs follow [Development environment](./dev-environment), then use `bundle exec ruby example.rb`.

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

## Test a library half adder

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

Run `ruby half_adder.rb` with the SDK installed. The final row has `sum` equal to 0 and `cout` equal to 1. The [test API](../basics/testing-with-rspec) raises on the first mismatched pin.

## Board packages

Install the [seven board libraries](https://rubygems.org/gems/circt-examples/versions/0.1.0.pre.1) to run the processor and system examples. The assembler command below encodes a 6502 load of 42 as the bytes `[169, 42]`.

```sh
gem install circt-examples --pre
ruby -rcirct/examples -e 'p CIRCT::Examples::MOS6502::Assembler.new.assemble(%q(LDA #$2A))'
```

For a Bundler project add `gem 'circt-examples', '0.1.0.pre.1'` to the same Gemfile. The full system runners use the workspace. ROM images and disks are separate inputs.

The umbrella `require 'circt/examples'` loads board code on demand. A focused require such as `require 'circt/examples/cpu8'` brings in one board directly.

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

## Package isolation checks

Use `bundle exec rake packages:check` from the workspace. It builds and checks the gems in isolation, which catches references to undeclared neighbors. When using installed native plugins, build their libraries before starting a new Ruby process. See [installation and engine selection](./dev-environment#add-native-simulation).

## Frontend roadmap

Ruby is the first supported language for writing components. The compiler accepts [interchangeable frontends](../architecture/frontends-and-backends) that emit a common design representation. The Ruby DSL, test API and examples are available now. Additional language frontends are planned.

| Frontend | Status |
| --- | --- |
| JavaScript | Coming soon |
| Python | Coming soon |
| Rust | Coming soon |
