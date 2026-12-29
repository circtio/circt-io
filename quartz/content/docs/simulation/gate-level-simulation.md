---
title: "Gate-level simulation"
tags:
  - simulation
  - gates
  - ruby
---

Gate simulation runs a [lowered network](../synthesis/gate-synthesis). Its simulator can pack independent test cases into lanes. A one-bit port with eight lanes can represent all eight combinations of a full adder's inputs in one evaluation.

## Put one truth table into three integers

Label a lane with the binary number `abc`, where `c` is carry-in. Lane 0 holds `000` and lane 7 holds `111`. Read each column from the bottom of the table to the top to obtain a bit mask.

| Lane | a | b | cin | sum | cout |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 | 0 |
| 1 | 0 | 0 | 1 | 1 | 0 |
| 2 | 0 | 1 | 0 | 1 | 0 |
| 3 | 0 | 1 | 1 | 0 | 1 |
| 4 | 1 | 0 | 0 | 1 | 0 |
| 5 | 1 | 0 | 1 | 0 | 1 |
| 6 | 1 | 1 | 0 | 0 | 1 |
| 7 | 1 | 1 | 1 | 1 | 1 |

Build the native gate interpreter with `bundle exec circt-native build gates interpreter` after [compiler setup](../installation/dev-environment). Save this as `lanes.rb` and run `bundle exec ruby lanes.rb`.

<!-- test:native -->
```ruby
require 'circt/components'
require 'circt/sim/gates'

design = CIRCT.compile(CIRCT::HDL::FullAdder, frontend: :ruby, top: 'Add')
netlist = CIRCT::Synth::Lower.from_components(design)
gates = CIRCT::Sim::Native::Netlist::Simulator.new(
  netlist, lanes: 8, backend: :interpreter
)
begin
  gates.poke('Add.a',   0b11110000)
  gates.poke('Add.b',   0b11001100)
  gates.poke('Add.cin', 0b10101010)
  gates.evaluate
  raise 'sum mismatch' unless gates.peek('Add.sum') == 0b10010110
  raise 'carry mismatch' unless gates.peek('Add.cout') == 0b11101000
  p gates.stats
ensure
  gates.close
end
```

`Add.a` names a top-level pin. The eight packed bits are different tests of the same one-bit wire. A wider **bus** has several wires in each lane. Start with `lanes: 1` to compare a byte-wide circuit with a single RTL session.

## Check clocked state against RTL

A gate simulator's `tick` advances the lowered state. An RTL session's `step(:clk)` drives the corresponding low and high clock levels. This example uses a register with no reset and checks only after the first write. Build both native interpreters for this test.

<!-- test:native -->
```ruby
require 'circt/dsl'
require 'circt/sim/gates'
require 'circt/sim/rust'

class BitCell < CIRCT::SequentialComponent
  include CIRCT::DSL::Sequential
  input :d
  input :clk
  output :q
  sequential(clock: :clk) { q <= d }
end

design = CIRCT.compile(BitCell, frontend: :ruby, top: 'Cell')
netlist = CIRCT::Synth::Lower.from_components(design)
gates = CIRCT::Sim::Native::Netlist::Simulator.new(
  netlist, lanes: 1, backend: :interpreter
)
begin
  CIRCT::Session.open(design, backend: :interpreter) do |rtl|
    [1, 0, 1].each do |value|
      rtl.poke(:d, value).step(:clk).expect(:q, value)
      gates.poke('Cell.d', value)
      gates.tick
      raise 'gate mismatch' unless gates.peek('Cell.q') == rtl.peek(:q)
    end
  end
ensure
  gates.close
end
```

`input_names` and `output_names` expose available ports. `stats` reports nets, gates, flip-flops and lanes. Use `run_ticks(n)` when stimulus stays constant. The native gate family offers `:interpreter`, `:jit`, `:compiler` and `:auto` selection. Record the backend used for [performance comparisons](./performance-tuning). This simulator evaluates logic and state transitions. Physical routing delay needs a target-specific timing analysis.
