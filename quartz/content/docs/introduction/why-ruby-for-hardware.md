---
title: "Hardware generation in Ruby"
date: 2025-01-22
tags:
  - introduction
  - ruby
  - dsl
---

A Ruby method can generate multiple circuits from one definition. A two-bit counter rolls over every four increments. A three-bit counter rolls over every eight. Both use the same reset and increment logic.

The method constructs a component class during *elaboration*. The resulting circuit updates its state on clock edges during simulation.

## Parameterize the counter width

After [setting up the workspace](../installation/getting-started), save this as `counter.rb` in the workspace root.

```ruby
require 'circt/dsl'

def counter(bits)
  Class.new(CIRCT::SequentialComponent) do
    include CIRCT::DSL::Behavior
    include CIRCT::DSL::Sequential

    input :clk
    input :rst
    output :q, width: bits

    sequential clock: :clk, reset: :rst, reset_kind: :sync,
               reset_values: { q: 0 } do
      q <= q + lit(1, width: bits)
    end
  end
end

[2, 3].each do |bits|
  dut = counter(bits).new('counter')
  samples = 6.times.map do |cycle|
    dut.set_input(:rst, cycle.zero? ? 1 : 0)
    [0, 1].each do |level|
      dut.set_input(:clk, level)
      dut.propagate
    end
    dut.get_output(:q)
  end
  puts "#{bits} bits  #{samples.join(' ')}"
end
```

Run it in the direct Ruby interpreter.

```sh
RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib counter.rb
```

```text
2 bits  0 1 2 3 0 1
3 bits  0 1 2 3 4 5
```

The first rising edge resets both counters. Four increments later, the two-bit counter wraps from `11` to `00` while the three-bit counter advances from `011` to `100`.

## Elaboration and simulation

The `bits` argument sets the output width and the width of the constant one. The `sequential` block describes the register update. The loop over six cycles is a testbench. Increasing the simulation length from six to ten cycles also covers the three-bit rollover.

The [Ruby SDK](https://github.com/circtio/circt-rb) uses this pattern in its [counter tests](https://github.com/circtio/circt-rb/blob/main/test/counter_vectors.rb). It records inputs and expected outputs at both clock levels so the same cases can check compiled models. The [register test](../installation/first-circuit) adds an enable signal and assertions.

## Counter rollover in the simulator

The simulator uses a four-bit counter. At the sixteenth increment the output transitions from `1111` to `0000`. Compare the samples before and after that edge, then study [feedback and priority in the CPU8 program counter](https://circt.io/blog/counter/).

<div data-lab="counter"></div>
