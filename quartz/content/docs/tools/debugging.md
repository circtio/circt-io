---
title: "Debugging, probes and VCD"
tags:
  - tools
  - debug
  - simulation
---

Start with the first value that disagrees with the specification. If a register changes while enable is low, capture the data, enable, clock and output around the failing edge. Looking only at the final output loses the evidence.

## Capture three updates

After [installing the native interpreter](../installation/dev-environment#add-native-simulation), save this as `trace.rb` and run `bundle exec ruby trace.rb`. It creates `register.vcd`. The middle edge presents 99 while enable is low, so the output should remain 42.

<!-- test:native -->
```ruby
require 'circt/components'
require 'circt/sim/rust'

design = CIRCT.compile(CIRCT::HDL::Register, frontend: :ruby, top: 'Reg')
CIRCT::Session.open(design, backend: :interpreter, debug: true) do |sim|
  raise 'trace unavailable' unless sim.capabilities.include?(:trace)
  sim.reset(:rst, clock: :clk)
  vcd = sim.trace do |dut|
    dut.poke(:en, 1).poke(:d, 42).step(:clk).expect(:q, 42)
    dut.poke(:en, 0).poke(:d, 99).step(:clk).expect(:q, 42)
    dut.poke(:en, 1).step(:clk).expect(:q, 99)
  end
  raise 'invalid VCD' unless vcd.include?('$enddefinitions')
  File.write('register.vcd', vcd)
  p sim.model.origins('q')
end
```

Open the Value Change Dump (VCD) file in a waveform viewer. Align `clk`, `en` and `q`. Each settled evaluation and commit supplies a sample. A trace time step describes the simulation's sampling order. A physical propagation delay requires timing data from the target.

The block stops recording even if an assertion fails. For interactive use, `trace` without a block starts capture and `finish_trace` returns the VCD. `debug: true` stores [source locations](../architecture/artifacts) so a failed expectation can name the Ruby file and line that drive the signal.

## Inspect a Ruby component directly

Load `circt/debug` with the workspace bundle. `WaveformCapture` groups individual `SignalProbe` objects. This example watches the sum bit only. `DebugSimulator` also supports breakpoints, watched wires and step callbacks when you own a larger testbench.

<!-- test:compiled -->
```ruby
require 'circt/components'
require 'circt/debug'

adder = CIRCT::HDL::FullAdder.new('add')
capture = CIRCT::Debug::WaveformCapture.new
probe = capture.add_probe(adder.outputs.fetch(:sum), name: 'sum')
capture.start_recording
[0, 1, 0].each do |bit|
  adder.set_input(:a, bit)
  adder.propagate
  capture.capture_snapshot
  raise 'wrong sum' unless probe.current_value == bit
end
capture.stop_recording
puts capture.to_vcd
```

A probe exposes the current value, history, transitions and `value_at(time)`. Use `watch` for a change or an edge and `add_breakpoint` for a predicate on the simulator. A short focused trace is easier to compare than a complete boot.

## Use the terminal debugger

Start `bundle exec circt tui sequential/counter`. Press **Space** for one cycle, **n** for half a cycle, **r** to run, **s** to pause and **R** to reset. **w** adds a watchpoint, **b** adds a breakpoint and **c** continues. Press **?** for help and **q** to quit.

Press the colon key to enter command mode. Start with `list` and copy the full `component.pin` name. Use `set <path> 0x2A`, `print <path>` or `watch <path> change`. Edge watches accept `rising_edge` and `falling_edge`. `break 20` stops on a cycle, `delete <id>` removes a breakpoint and `export trace.vcd` saves the recording.

## Inspect a live sample

Set a byte, step once and mark that sample. Disable the register, change the byte and step again. In **Timing**, compare the stored output with the data pin. Use **Live** to return to the latest sample. The history cursor changes what you inspect while the live machine keeps its own state.

<div data-lab="register"></div>

The [browser simulator](../simulation/browser-simulation) exposes board watches and breakpoints. The [embedding guide](./embedding) explains how a host can distinguish a historical selection from a new live sample.
