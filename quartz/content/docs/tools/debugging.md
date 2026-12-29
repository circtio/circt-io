---
title: "Debugging, probes and VCD"
tags:
  - tools
  - debug
  - simulation
---

To isolate a register that changes while enable is low, capture `d`, `en`, `clk` and `q` around the first failing edge. A trace distinguishes incorrect input timing from a faulty state update.

## Record a register trace in VCD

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

## Attach a signal probe in Ruby

Load `circt/debug` with the workspace bundle. `WaveformCapture` groups individual `SignalProbe` objects. This example watches the sum bit only. `DebugSimulator` also supports breakpoints, watched wires and step callbacks.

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

A probe exposes the current value, history, transitions and `value_at(time)`. Use `watch` for a change or an edge and `add_breakpoint` for a predicate on the simulator. Limit the trace to the cycles around the failure.

## Terminal debugger controls

Start `bundle exec circt tui sequential/counter`. Press **Space** for one cycle, **n** for half a cycle, **r** to run, **s** to pause and **R** to reset. **w** adds a watchpoint, **b** adds a breakpoint and **c** continues. Press **?** for help and **q** to quit.

Press the colon key to enter command mode. Start with `list` and copy the full `component.pin` name. Use `set <path> 0x2A`, `print <path>` or `watch <path> change`. Edge watches accept `rising_edge` and `falling_edge`. `break 20` stops on a cycle, `delete <id>` removes a breakpoint and `export trace.vcd` saves the recording.

## Check a register in the browser

Set `rst=0`, `en=1` and `d=42`. Step once, then select **Mark** and **Live** in **Waveforms**. Set `en=0` and `d=99` and step again. In **Trace**, `d` changes while `q` holds 42. Select `q` under **Probe**, enter `42` and choose **Check**.

Set `en=1`, enter `99` as the expected value of `q` and choose **Run until**. The next rising edge loads the byte and triggers the breakpoint. Open **Tests** to run the register suite on a separate instance. Select **Run tests** to repeat it or **CSV** to download the results. The current register and trace stay intact.

<div data-lab="register"></div>

The [browser simulator](../simulation/browser-simulation) exposes board watches and breakpoints. The [embedding guide](./embedding) explains how a host can distinguish a historical selection from a new live sample.
