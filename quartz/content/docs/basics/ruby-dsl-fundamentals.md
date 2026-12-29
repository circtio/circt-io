---
title: "The Ruby hardware DSL"
tags:
  - basics
  - ruby
  - dsl
---

The CIRCT domain-specific language (DSL) uses Ruby classes to define components. Parameters determine the circuit structure during elaboration. The testbench drives each instance’s input pins and checks its outputs during simulation.

## Build a masked write

A write mask selects which bits of the current value to replace. Each set bit selects the corresponding input bit. Save this as `merge.rb` and run it from the [workspace](../installation/getting-started) with `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib merge.rb`.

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

In the first row, the mask preserves the high nibble of `0xf0` and replaces the low nibble with `0x1` from `0x31`. The merged byte is `0xf1`. The second row configures the same class for a four-bit datapath.

## Ports, parameters and expressions

| Construct | Meaning |
| --- | --- |
| `parameter :bits, default: 8` | Set a default width that each instance can override. |
| `input` and `output` | Name the pins. An omitted width means one bit. |
| `wire :pending, width: 4` | Declare a named internal signal available to the block or a connection. |
| `behavior do … end` | Describe combinational expressions. All paths should drive a value. |
| `kept = …` | Give an expression a Ruby name. It has no clock or storage. |
| `merged <= …` | Drive an output with the expression on the right. |
| `set_input`, `propagate`, `get_output` | Drive a specific value, let the circuit settle, read its result. |

Use `local(:name, expr, width: n)` when a named intermediate expression needs an explicit width. Use `lit(number, width: n)` to give a constant its hardware width. Parenthesize expressions when Ruby operator precedence could change their meaning.

## Ruby conditions and hardware multiplexers

A Ruby `if` is useful for a fixed option such as building a debug port. A selector pin can change on every cycle. Use `mux(select, when_high, when_low)` or `case_select` for that decision. In Ruby even the integer zero is truthy. For a signal object, `if enable` selects the same branch at elaboration regardless of the simulated pin value.

The mask above uses four bitwise operations. Toggle the inputs below to isolate what each gate contributes, then follow [carry propagation in the address adder](https://circt.io/blog/full-adder/).

<div data-lab="gates"></div>

For state that survives a clock edge, use a [sequential block](../components/sequential-logic). For the exact behavior of slices and compound expressions, see [Signals and types](./signals-and-types).
