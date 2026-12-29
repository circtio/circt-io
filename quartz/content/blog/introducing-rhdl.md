---
title: "Introducing RHDL"
date: 2025-01-15
tags:
  - announcement
  - ruby
---

*Originally published January 15, 2025. The project now uses the CIRCT name. This archived introduction updates the example for the current Ruby SDK. For older projects, see [Migrating from RHDL](https://circt.io/docs/introduction/migration).*

The first idea behind RHDL was small. A Ruby method could describe a piece of hardware, then a test written in the same language could apply inputs and check the result. A counter is a good place to see why those two pieces of code do different jobs.

## One line of state

Save this as `four.rb` at the [workspace root](https://circt.io/docs/installation/getting-started). The counter has a clock, a reset pin and a four-bit output. Each rising edge adds one to the previous count.

```ruby
require 'circt/dsl'

class Four < CIRCT::SequentialComponent
  include CIRCT::DSL::Sequential
  input :clk
  input :rst
  output :count, width: 4

  sequential clock: :clk, reset: :rst, reset_values: { count: 0 } do
    count <= count + 1
  end
end

dut = Four.new('four')
17.times do |n|
  dut.set_input(:rst, n.zero? ? 1 : 0)
  [0, 1].each do |level|
    dut.set_input(:clk, level)
    dut.propagate
  end
  value = dut.get_output(:count)
  puts value
  raise 'counter mismatch' unless value == (n & 15)
end
```

Run `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib four.rb`. After reset the output is zero. The next fifteen rising edges fill the register with ones. On the sixteenth increment, the answer needs five bits and the four-bit register wraps to zero.

The class defines the circuit. The loop chooses how long to run it. Double the loop length and you see another rollover. Widen the register and the circuit itself changes.

## Follow the same idea into a processor

[Step the four-bit counter](https://circt.io/blog/counter/) and compare the samples with the printed values. Then follow [the CPU8 implementation](https://circt.io/blog/series/cpu8/) to see a program counter that can also load a new address. The [component library](https://circt.io/docs/components/) documents the reusable parts, and the [compiler guide](https://circt.io/docs/architecture/) explains how a Ruby design reaches a simulation engine or Verilog export.
