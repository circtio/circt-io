---
title: "Signals, widths and signed values"
tags:
  - basics
  - ruby
  - signals
---

Ruby integers grow as needed. Hardware has a fixed number of bits. When an unsigned eight-bit adder produces 256, an eight-bit destination sees zero. Save the ninth bit if the distinction matters.

## Split a carry from the result

Run the example with the [Ruby interpreter](../installation/getting-started). `cat` puts the first argument in the most significant position. The two explicit zero bits widen the inputs, and `local` gives the sum a nine-bit destination.

```ruby
require 'circt/dsl'

class ByteSum < CIRCT::Component
  input :left, width: 8
  input :right, width: 8
  output :byte, width: 8
  output :carry

  behavior do
    zero = lit(0, width: 1)
    total = local(:total, cat(zero, left) + cat(zero, right), width: 9)
    byte <= total[7..0]
    carry <= total[8]
  end
end

dut = ByteSum.new('adder')
dut.set_input(:left, 255)
dut.set_input(:right, 1)
dut.propagate
raise 'lost carry' unless [dut.get_output(:carry), dut.get_output(:byte)] == [1, 0]
```

## Expression reference

For unsigned behavior expressions, let `a` and `b` have widths `m` and `n`. These are the DSL's expression widths before assignment. A narrower destination keeps the low bits.

| Expression | Result |
| --- | --- |
| `a[i]`, `a[high..low]` | One bit or an inclusive slice. Bit 0 is the least significant. |
| `cat(a, b)`, `a.replicate(k)` | `m + n` bits or `k * m` bits |
| `a & b`, `a \| b`, `a ^ b`, `~a` | Bitwise AND, OR, XOR, inversion. Binary results use the wider width. |
| `a + b`, `a - b` | Wider width plus one for addition, wider width for subtraction |
| `a * b` | `m + n` bits |
| `a / b`, `a % b` | `m` bits. Define a policy for a zero divisor. |
| `a << amount`, `a >> amount` | `m` bits. Widen before shifting if high bits matter. |
| `reduce_and(a)`, `reduce_or(a)`, `reduce_xor(a)` | A single bit testing all bits set, any bit set or odd parity |
| `a == b`, `a != b`, `a < b`, `a > b`, `a.ule(b)`, `a.uge(b)` | A one-bit comparison. Use `ule` to avoid the assignment meaning of `<=` on an output. |
| `mux(sel, a, b)` | Select `a` when the one-bit selector is high. Use equal-width arms. |

## Interpret the same bits two ways

`0xFF` represents 255 as an unsigned byte and −1 in two's complement. The library comparator exposes the choice on a pin. Its ordering changes between the two vectors even though the bytes stay the same.

```ruby
require 'circt/components'
require 'circt/test'

cmp = CIRCT::HDL::Comparator.new('cmp')
p CIRCT::Test.check(cmp, [
  { inputs: { a: 255, b: 1, signed_cmp: 0 }, outputs: { gt: 1, lt: 0 } },
  { inputs: { a: 255, b: 1, signed_cmp: 1 }, outputs: { gt: 0, lt: 1 } }
])
```

Use `CIRCT::HDL::SignExtend` to copy the high bit into the upper positions, or `ZeroExtend` to fill them with zeros. Pick boundary vectors around `0x7F`, `0x80` and `0xFF`. A signed overflow and an unsigned carry describe different failures, as the [ALU example](../components/combinational-logic) shows.

## Shift or divide a negative number

For equal-width operands use `slt`, `sle`, `sgt` and `sge` for signed comparisons. The results are one-bit signals. Signed arithmetic still returns fixed-width bit patterns. Compare two ways to halve −5, stored as the byte `0xfb`.

```ruby
require 'circt/dsl'
require 'circt/test'

class Scale < CIRCT::Component
  input :a, width: 8
  output :shifted, width: 8
  output :quotient, width: 8
  output :remainder, width: 8
  output :negative

  behavior do
    two = lit(2, width: 8)
    shifted <= a.shrs(lit(1, width: 8))
    quotient <= a.divs(two)
    remainder <= a.mods(two)
    negative <= a.slt(lit(0, width: 8))
  end
end

CIRCT::Test.check(Scale.new('scaler'), [
  { inputs: { a: 5 },
    outputs: { shifted: 2, quotient: 2, remainder: 1, negative: 0 } },
  { inputs: { a: 0xfb },
    outputs: { shifted: 0xfd, quotient: 0xfe, remainder: 0xff, negative: 1 } }
])
```

An arithmetic right shift copies the sign bit, giving −3 (`0xfd`). Signed division truncates toward zero, giving −2 (`0xfe`) with remainder −1 (`0xff`). This also differs from Ruby integer division, which rounds down. Include a negative odd operand in your tests to catch that difference.
