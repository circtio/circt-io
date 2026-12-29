---
title: "Register a simulator backend"
tags:
  - architecture
  - simulation
  - ruby
---

A backend turns a verified design into a runnable model and opens independent runtimes over that model. The compiler continues to choose how the input is read. The registry decides where the result can run.

## A table-driven engine

The workspace includes a [small Ruby backend](https://github.com/circtio/circt-workspace/blob/main/examples/backends/truth_table.rb). It enumerates a combinational design with the native interpreter once. The resulting table needs one index per input combination. A three-bit input has eight rows. Twelve bits require 4,096 rows.

Save this in the workspace root as `table.rb`. Install the [native interpreter](../installation/dev-environment#add-native-simulation) and run `bundle exec ruby table.rb`.

<!-- test:native -->
```ruby
require 'circt/components'
require 'circt/sim/rust'
require 'circt/test'
root = ENV.fetch('CIRCT_WORKSPACE', Dir.pwd)
require File.join(root, 'examples/backends/truth_table')

design = CIRCT.compile(CIRCT::HDL::BitwiseNot, frontend: :ruby,
                       top: 'Not3', parameters: { width: 3 })
registry = CIRCT::Backends.new
registry.register(:table, TruthTable::Builder.new, capabilities: [:signals])
vectors = 8.times.map { |a| { inputs: { a: a }, outputs: { y: 7 - a } } }

CIRCT::Session.open(design, backend: :table, registry: registry) do |sim|
  p CIRCT::Test.check(sim, vectors)
end
```

The table supports at most twelve input bits, one output of 1–64 bits and combinational logic only. Multiple outputs would need a different encoding. A sequential design would also need to include its current state in each transition.

## Implement a builder

| Method | Responsibilities |
| --- | --- |
| `build(design, target:, **options)` | Validate supported constructs and widths, lower the design, return a model or in-memory handle. |
| `open(model)` | Allocate a new runtime with private state for this session. |

`CIRCT::Model.build` can store a file with its [build identity](./artifacts). Record the backend name, target, engine version, tool dependencies, options and capabilities. The registry checks a persisted model's backend, target, design fingerprint and top. A private in-memory handle leaves identity checks to the plugin.

## Implement and test a runtime

For `:signals`, implement `has_signal?`, `poke`, `peek`, `evaluate`, `tick` and `close`. The session passes string names. Reject attempts to drive outputs. `evaluate` settles inputs and `tick` commits pending edges using old state before exposing the next outputs. A combinational engine can make `tick` an alias of `evaluate`.

Register only the supported `targets:`, `profiles:` and `capabilities:`. Defaults select the current Ruby platform and `hw-comb-seq-1`. The session intersects registry capabilities with those in a saved manifest. Add trace or checkpoint operations only when the runtime implements them. Unsupported operations raise `CIRCT::Sim::Unsupported`.

Test the smallest and largest supported widths, a rejected circuit, two sessions with different inputs, a cache reload and cleanup after an assertion failure. The [session contract](../simulation/rtl-simulation) and [verification guide](../tools/verification) cover the same checks from the caller's side.
