---
title: "Combinational logic"
tags:
  - components
  - logic
  - ruby
---

A combinational block computes its outputs from the current inputs. Set the inputs, propagate once and read the settled outputs. In a full adder, the operands can generate a carry or propagate an incoming carry.

## Full-adder carry generation and propagation

**Generate** is high when both operands are one. **Propagate** is high when exactly one operand is one. A carry enters the next column if this column generates one, or if it propagates a carry from the previous column.

```ruby
require 'circt/dsl'
require 'circt/test'

class AddBit < CIRCT::Component
  input :a
  input :b
  input :cin
  output :sum
  output :cout

  behavior do
    pass = a ^ b
    generate = a & b
    sum <= pass ^ cin
    cout <= generate | (pass & cin)
  end
end

vectors = [0, 1].repeated_permutation(3).map do |a, b, cin|
  total = a + b + cin
  { inputs: { a: a, b: b, cin: cin },
    outputs: { sum: total & 1, cout: total >> 1 } }
end
CIRCT::Test.check(AddBit.new('one'), vectors)
```

In the lab, set both operands to one and toggle carry-in. Carry-out stays high. Now clear one operand and repeat. Carry-out follows carry-in. The lab exposes intermediate probes that the library's `FullAdder` keeps internal.

<div data-lab="adder"></div>

## Select an operation

A mux selects between two expressions. For several operations, use `case_select` with a complete default. This two-bit instruction field reserves value 3. Its default returns zero so a previous result can never leak into the next operation.

```ruby
require 'circt/dsl'
require 'circt/test'

class LogicUnit < CIRCT::Component
  input :a, width: 8
  input :b, width: 8
  input :op, width: 2
  output :y, width: 8

  behavior do
    y <= case_select(op, { 0 => a & b, 1 => a | b, 2 => a ^ b },
                     default: lit(0, width: 8))
  end
end

vectors = [0x03, 0x3f, 0x3c, 0].each_with_index.map do |expected, op|
  { inputs: { a: 0x0f, b: 0x33, op: op }, outputs: { y: expected } }
end
CIRCT::Test.check(LogicUnit.new('logic'), vectors)
```

## Read the arithmetic flags

The [library ALU](https://github.com/circtio/circt-rb/blob/main/gems/circt-components/lib/rhdl/hdl/arithmetic/alu.rb) defaults to eight-bit inputs `a` and `b`, one-bit `cin` and a four-bit `op`. It returns `result`, `cout`, `zero`, `negative` and `overflow`. Choose the named `OP_` constants instead of hard-coding instruction numbers.

| Opcode | Operations in increasing order |
| --- | --- |
| 0–3 | `ADD`, `SUB`, `AND`, `OR` |
| 4–7 | `XOR`, `NOT`, `SHL`, `SHR` |
| 8–11 | `SAR`, `ROL`, `ROR`, `MUL` |
| 12–15 | `DIV`, `MOD`, `INC`, `DEC` |

```ruby
require 'circt/components'
require 'circt/test'

alu = CIRCT::HDL::ALU.new('alu')
add = { op: CIRCT::HDL::ALU::OP_ADD, cin: 0, b: 1 }
p CIRCT::Test.check(alu, [
  { inputs: add.merge(a: 127), outputs: { result: 128, cout: 0, overflow: 1 } },
  { inputs: add.merge(a: 255), outputs: { result: 0, cout: 1, overflow: 0 } }
])
```

The first addition exceeds the signed limit of 127 and sets `overflow`. The second exceeds the unsigned limit of 255 and sets `cout`. Compare the two flags in **Trace**.

<div data-lab="alu"></div>

For a wider product use `Multiplier`, whose two eight-bit inputs produce a 16-bit output. Use `Divider` when the design needs both quotient and remainder plus an explicit `div_by_zero` response. See [Signals and widths](../basics/signals-and-types) before combining a result with a differently sized bus.
