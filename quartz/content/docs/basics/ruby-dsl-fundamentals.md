---
title: "The Ruby hardware DSL"
tags:
  - basics
  - ruby
  - dsl
---

A domain-specific language (DSL) gives Ruby methods a hardware meaning. Declaring a class describes a family of circuits. Instantiating one gives you a set of pins. Driving those pins and observing outputs is the testbench.

## Build a masked write

A cache might update just the low bits of a byte. The mask specifies which new bits to keep. Save this as `merge.rb` and run it from the [workspace](../installation/getting-started) with `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib merge.rb`.

```ruby
require 'circt/dsl'

class Merge < CIRCT::Component
  parameter :bits, default: 8
  input :before, width: :bits
  input :incoming, width: :bits
  input :mask, width: :bits
  output :merged, width: :bits

  behavior do
    kept = before & ~mask
    merged <= kept | (incoming & mask)
  end
end

[[8, 0xf0, 0x31, 0x0f, 0xf1],
 [4, 0x06, 0x09, 0x03, 0x05]].each do |bits, old, data, mask, result|
  dut = Merge.new('update', bits: bits)
  dut.set_input(:before, old)
  dut.set_input(:incoming, data)
  dut.set_input(:mask, mask)
  dut.propagate
  raise 'masked update' unless dut.get_output(:merged) == result
end
```

For the first row, the high nibble of `0xf0` survives. The low nibble of `0x31` contributes a single one. For the second row, the same class builds a four-bit datapath.

## What each line controls

| Construct | Meaning |
| --- | --- |
| `parameter :bits, default: 8` | Pick a size before simulation. The instance can override it. |
| `input` and `output` | Name the pins. An omitted width means one bit. |
| `wire :pending, width: 4` | Declare a named internal signal available to the block or a connection. |
| `behavior do … end` | Describe combinational expressions. All paths should drive a value. |
| `kept = …` | Give an expression a Ruby name. It has no clock or storage. |
| `merged <= …` | Drive an output with the expression on the right. |
| `set_input`, `propagate`, `get_output` | Drive a specific value, let the circuit settle, read its result. |

Use `local(:name, expr, width: n)` when a named intermediate expression needs an explicit width. Use `lit(number, width: n)` to give a constant its hardware width. Parenthesize expressions when Ruby operator precedence could change their meaning.

## Choosing a conditional

A Ruby `if` is useful for a fixed option such as building a debug port. A selector pin can change on every cycle. Use `mux(select, when_high, when_low)` or `case_select` for that decision. In Ruby even the integer zero is truthy. A condition like `if enable` can silently wire the same branch forever.

The mask above uses four bitwise operations. Toggle the inputs below to isolate what each gate contributes, then follow [an adder built from gates](https://circt.io/blog/full-adder/).

<div data-lab="gates"></div>

For state that survives a clock edge, use a [sequential block](../components/sequential-logic). For the exact behavior of slices and compound expressions, see [Signals and types](./signals-and-types).
