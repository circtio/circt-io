---
title: Why Ruby for hardware?
date: 2025-01-22
tags:
  - introduction
  - ruby
  - dsl
---

Suppose you need two counters. One wraps every four clocks and the other every eight. Both use the same reset and increment logic. Only the number of bits changes.

In the Ruby frontend, a function can construct a component class. That function runs while you build the design, a step called *elaboration*. The circuit it describes runs when you drive its pins.

## One function, two counters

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

The first rising edge resets each counter. Four more edges reach the interesting case. The two-bit register can store only `00` through `11`, so incrementing 3 leaves `00`. A three-bit register has room for `100`.

## Which part becomes hardware?

The `bits` argument sets the output width and the width of the constant one. The `sequential` block describes the register update. The loop over six cycles is a testbench. Change six to ten to watch the wider counter wrap, without changing either circuit.

The [Ruby SDK](https://github.com/circtio/circt-rb) uses this pattern in its [counter tests](https://github.com/circtio/circt-rb/blob/main/test/counter_vectors.rb). It records inputs and expected outputs at both clock levels so the same cases can check compiled models. For an example with an enable signal and assertions, try [your first circuit](../installation/first-circuit).

## Watch the wrap

The teaching circuit below uses **four** bits. Step past 15 and inspect the sample on each side of the rollover. The clock keeps moving even though the output returns to zero. Try the [counter walkthrough](https://circt.io/blog/counter/) for the source and a timing trace.

<div data-lab="counter"></div>
