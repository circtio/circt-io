---
title: "Measure simulation performance"
tags:
  - simulation
  - performance
  - ruby
---

Separate the time to elaborate, compile and open a model from the time to run it. An engine that prepares quickly can win a five-vector test. A long boot changes the tradeoff.

## Measure a repeatable workload

Run `bundle exec ruby measure.rb` with the [native interpreter](../installation/dev-environment#add-native-simulation). This program builds a model once, warms the runtime and checks the last counter value after each timing run. Its measurements include the Ruby calls needed for each clock.

<!-- test:native -->
```ruby
require 'benchmark'
require 'circt/components'
require 'circt/sim/rust'

design = CIRCT.compile(CIRCT::HDL::Counter, frontend: :ruby, top: 'Count')
backend = :interpreter
model = nil
build_s = Benchmark.realtime do
  model = CIRCT::Backends.default.build(design, backend: backend)
end

n = 1_000
runs = CIRCT::Session.open(model) do |sim|
  sim.poke(:en, 1).poke(:up, 1).poke(:load, 0).poke(:d, 0)
  sim.reset(:rst, clock: :clk)
  32.times { sim.step(:clk) }
  Array.new(5) do
    sim.reset(:rst, clock: :clk)
    seconds = Benchmark.realtime { n.times { sim.step(:clk) } }
    sim.expect(:q, n & 255)
    seconds
  end
end
p backend: backend, model: model.model_id, build_s: build_s,
  median_cycles_per_second: (n / runs.sort[2]).round
```

A repeated build can reuse cached files. Record whether the cache was cold. Use a fresh temporary directory for an uncached run. Keep the top, width, inputs, number of cycles, host and tracing state constant when comparing `:interpreter`, `:jit` and `:compiler`. Include both model preparation and runtime figures.

## Find the expensive boundary

| Observation | Experiment |
| --- | --- |
| Most time goes into startup | Reopen a [saved model](../architecture/artifacts) and time the same workload. |
| The test reads every pin on every edge | Compare the final value and a small watch list. Measure again with full tracing. |
| Many independent inputs use identical combinational logic | Use [packed gate lanes](./gate-level-simulation) and report the number of vectors per evaluation. |
| The browser is busy repainting | Close the waveform and memory panels. Increase `UI Every` to request fewer refreshes. |
| A board seems unresponsive to pause | Reduce `Cycles/Frame` so the last in-flight batch finishes sooner. |

Report the unit you actually measured. An instruction can take several clocks. A Game Boy LCD frame spans many processor and display updates. The browser's [teaching widgets](../tools/embedding) can step at instruction, memory transaction or frame boundaries, so their step counts are unsuitable as raw clock benchmarks.

If a faster engine fails a check, reduce the workload to the first divergent edge. Preserve the vectors, model IDs and a short [trace](../tools/debugging) before changing the design.
