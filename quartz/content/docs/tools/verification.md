---
title: "Verification and conformance"
tags:
  - tools
  - testing
  - ruby
---

Compare a Ruby component with a compiled model by replaying the same inputs at the same clock phases. For a rising-edge register, sample once after the low phase settles and once after the high phase commits. This detects a register that updates half a cycle early even when its final value is correct.

## Compare register behavior across backends

Save this as `parity.rb`. Run `bundle exec ruby parity.rb` after [building the native interpreter](../installation/dev-environment#add-native-simulation). This example checks both the Ruby reference and the compiled model against expected results, then compares the returned samples.

<!-- test:native -->
```ruby
require 'circt/components'
require 'circt/test'
require 'circt/sim/rust'

steps = [
  { inputs: { clk: 0, rst: 1, en: 0, d: 0 }, outputs: { q: 0 } },
  { inputs: { clk: 1 }, commit: true, outputs: { q: 0 } },
  { inputs: { clk: 0, rst: 0, en: 1, d: 37 }, outputs: { q: 0 } },
  { inputs: { clk: 1 }, commit: true, outputs: { q: 37 } },
  { inputs: { clk: 0, en: 0, d: 99 }, outputs: { q: 37 } },
  { inputs: { clk: 1 }, commit: true, outputs: { q: 37 } }
]
part = CIRCT::HDL::Register
reference = CIRCT::Test.check(part.new('reference'), steps)
design = CIRCT.compile(part, frontend: :ruby, top: 'Reg')
CIRCT::Session.open(design, backend: :interpreter) do |sim|
  raise 'parity failure' unless CIRCT::Test.check(sim, steps) == reference
end
```

The fourth row commits `q = 37`. The last two rows verify that `q` holds 37 with `en = 0` even though `d` changes to 99. A mismatch reports the vector index, inputs, output pin, expected value and observed value. To check another backend, keep the vectors fixed and change `backend:`.

## Run the reference tests in CI

The [workspace CI job](https://github.com/circtio/circt-workspace/blob/main/.github/workflows/tests.yml) runs the Ruby reference model before installing gems or compiler tools. From an [initialized checkout](../installation/getting-started#get-the-workspace), run these checks in separate CI steps or a shell that stops on failure.

```sh
ruby --disable-gems packages/circt-workspace/verify.rb
RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib -rcirct/dsl spec/fixtures/circt/accumulator.rb
```

The first command verifies the workspace packages. The [accumulator fixture](https://github.com/circtio/circt-workspace/blob/main/spec/fixtures/circt/accumulator.rb) checks 256 cycles against an independent arithmetic model. It prints 514 samples, two per cycle plus two for an asynchronous reset. On failure, retain the seed, cycle, inputs and values with the commit ID. Include these in a [coding agent task](./coding-agents) so the agent can reproduce the failure and rerun the original check.

## Select a regression suite

Install the [workspace bundle](../installation/dev-environment) and run the spec for the component under test. Broader suites require external tools, native engines, reference submodules and sometimes guest software. `bundle exec rake deps:check` reports missing dependencies.

| Command | Coverage |
| --- | --- |
| `bundle exec rspec spec/rhdl/hdl/arithmetic/full_adder_spec.rb` | A single component's expectations |
| `bundle exec rspec spec/rhdl/sim/session_spec.rb` | Session capabilities and runtime behavior |
| `bundle exec rake 'spec:short[gameboy]'` | Short checks scoped to one board |
| `bundle exec rake 'pspec:med[riscv]'` | Parallel component and integration checks for RISC-V |
| `bundle exec rake pspec:full` | Long-running hardware imports, firmware, cross-tool tests and board boots |
| `bundle exec rake spec:bench:quick` | Timing information for choosing test groups |

A complete short run also uses Icarus Verilog and the Apple II reference RTL. Prepare `examples/apple2/reference` with `git submodule update --init --recursive -- examples/apple2/reference`. Set `RHDL_FAIL_ON_PENDING=1` when a skipped prerequisite should fail the run. Use `SPEC_OPTS=--dry-run` to inspect selection before a large run.

## Verify SDK packages and artifact formats

- `bundle exec rake packages:verify` checks pinned revisions, links and documentation.
- `bundle exec rake packages:check` builds and loads the SDK and example gems in isolation.
- `bundle exec rake packages:native` also exercises installed engines and replays the shared [clocked counter cases](https://github.com/circtio/circt-conformance/blob/main/counter.json). The Ruby [conformance test](https://github.com/circtio/circt-rb/blob/main/test/conformance.rb) reopens a saved model without the host tools.
- `bundle exec rake packages:contracts` validates generated artifacts against the [artifact contracts](https://github.com/circtio/circt-contracts). These cover model ABI 1, source map v1, the counter fixture and the version 1 RHDP plan envelope.
- `bundle exec rake web:check` verifies shipped browser engines and the production bundle. `bun run verify:bundle` in `web` checks workers and assets. [Desktop](./desktop) adds the terminal requirement.

The RHDP execution plan has a 76-byte little-endian header containing a magic value, version, payload size, model ID and checksum. It is specific to the plan engines. A Verilator or Arcilator model has a different artifact format. See [Artifacts](../architecture/artifacts) for portability and cache identity.

## Investigate board-specific failures

Reduce a boot failure to a program counter, bus transaction or peripheral write that first differs from the reference. Record the guest image version, model ID, reset state, trace unit and selected backend. For the optional CPU8 ArcToGPU comparison, `bundle exec rake deps:check_gpu` checks host support. Set `RHDL_ENABLE_ARCILATOR_GPU=1` only on a compatible host to require actual GPU execution in the [board parity spec](https://github.com/circtio/circt-workspace/blob/main/spec/examples/8bit/hdl/cpu/arcilator_gpu_parity_spec.rb).
