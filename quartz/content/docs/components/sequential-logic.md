---
title: "Registers, counters and clock edges"
tags:
  - components
  - sequential
  - ruby
---

A register remembers its previous output. Each active clock edge computes its next value from inputs and the **old** state. That distinction is the reason a pair of registers can form a delay line.

## A byte takes two edges

Save this as `delay.rb` and use the [direct Ruby interpreter](../installation/getting-started). The first register sees the input. The second sees the first register's value from the previous edge.

```ruby
require 'circt/dsl'

class Delay < CIRCT::SequentialComponent
  include CIRCT::DSL::Sequential

  input :clk
  input :rst
  input :d, width: 8
  output :first, width: 8
  output :second, width: 8

  sequential clock: :clk, reset: :rst, reset_kind: :sync,
             reset_values: { first: 0, second: 0 } do
    first <= d
    second <= first
  end
end

dut = Delay.new('pipe')
[[1, 0, [0, 0]], [0, 42, [42, 0]], [0, 9, [9, 42]]].each do |rst, d, expected|
  dut.set_input(:rst, rst)
  dut.set_input(:d, d)
  [0, 1].each do |level|
    dut.set_input(:clk, level)
    dut.propagate
  end
  actual = [dut.get_output(:first), dut.get_output(:second)]
  raise "saw #{actual}" unless actual == expected
end
```

Reversing the two assignments leaves the delay unchanged. In a processor, this rule lets each pipeline stage advance its own instruction while the other stages advance theirs.

If a sequential class also needs a combinational `behavior` block, include `CIRCT::DSL::Behavior` alongside `CIRCT::DSL::Sequential`. For example, the [shift register](./#registers-and-counters) stores its parallel output on an edge while a mux continuously selects the serial output.

## Reset and initialization

| Keyword to `sequential` | Contract |
| --- | --- |
| `clock: :clk` | Sample the rising edge. Drive a low level before each high level in a test. |
| `reset: :rst` | Identify a reset input. Omit it for a block with no reset pin. |
| `reset_kind: :sync` | Sample reset on the rising edge. |
| `reset_kind: :async` | Respond when reset is asserted, even between edges. This is the DSL default. |
| `reset_active_low: true` | Make zero the asserted value. Specify polarity explicitly when names could be ambiguous. |
| `reset_values: { q: 0 }` | Set state when reset is asserted. A symbol can name a parameter. |
| `initial_values: { q: 1 }` | Request a power-on value independent of reset. Check target support when exporting. |

<figure class="circuit-figure">
  <div class="drawing wave" aria-hidden="true">
    <div class="wave-labels"><span>clk</span><span>rst</span><span>async q</span><span>sync q</span></div>
    <div class="wave-plot">
      <b class="first">A</b><b class="second">B</b>
      <svg viewBox="0 0 480 160" preserveAspectRatio="none">
        <rect x="112" y="0" width="32" height="160"/>
        <rect x="260" y="0" width="48" height="160"/>
        <path class="marker" d="M112 0V160M288 0V160"/>
        <path class="stimulus" d="M0 30H32V10H96V30H160V10H224V30H288V10H352V30H416V10H480"/>
        <path class="stimulus" d="M0 70H112V50H144V70H260V50H308V70H480"/>
        <path d="M0 90H112V110H480"/>
        <path d="M0 130H288V150H480"/>
      </svg>
    </div>
  </div>
  <figcaption>Both registers start at 1 with writes disabled. At <strong>A</strong>, a reset pulse between clock edges clears only the <a href="#gate-an-update">asynchronous register</a>. At <strong>B</strong>, reset is high on a rising edge, so the <a href="../installation/first-circuit">synchronous register</a> clears too.</figcaption>
</figure>

To test the difference between resets, first store a nonzero byte. Hold the clock low, assert reset and propagate. A synchronous register retains the byte until the next rising edge. The library `Register` uses the default reset kind. The [first circuit](../installation/first-circuit) chooses synchronous reset explicitly.

## Gate an update

A mux on the input implements enable. `q <= mux(en, d, q)` takes new data only when enabled. Holding the previous value avoids modifying the clock. Try disabling the register after a write and presenting another value.

<div data-lab="register"></div>

## Count up, load or hold

The [library counter](https://github.com/circtio/circt-rb/blob/main/gems/circt-components/lib/rhdl/hdl/sequential/counter.rb) has an eight-bit `q`. Reset wins first, then `load` copies `d`, then `en` permits a count in the direction selected by `up`. The `tc` flag indicates 255 while counting up or 0 while counting down. The `zero` flag depends only on `q`.

```ruby
require 'circt/components'
require 'circt/test'

counter = CIRCT::HDL::Counter.new('position')
steps = [[1, 0, 0, 0, 0], [0, 1, 1, 255, 255],
         [0, 0, 0, 12, 255], [0, 0, 1, 12, 0]]
vectors = steps.flat_map do |rst, load, en, d, q|
  pins = { rst: rst, load: load, en: en, d: d, up: 1 }
  [{ inputs: pins.merge(clk: 0), outputs: {} },
   { inputs: pins.merge(clk: 1), commit: true,
     outputs: { q: q, tc: q == 255 ? 1 : 0, zero: q.zero? ? 1 : 0 } }]
end
CIRCT::Test.check(counter, vectors)
```

The [four-bit teaching counter](https://circt.io/blog/counter/) wraps after 15. For a processor address, `ProgramCounter` has a 16-bit load input and a 16-bit increment. When counting depends on multiple named phases, move the control into a [state machine](./state-machines).

## Give a redirect priority over a stall

The fetch unit must pick a new address even if two conditions are true. This controller registers an instruction length and a selector for the next address. The selector values are 0 for advance, 1 for hold and 2 for redirect. A grouped `case_of` matches several opcodes with one entry. An `if_chain` takes the first true condition.

```ruby
require 'circt/dsl'
require 'circt/test'

class NextPc < CIRCT::SequentialComponent
  include CIRCT::DSL::Sequential
  input :clk
  input :op, width: 2
  input :stall
  input :redirect
  output :length, width: 2
  output :source, width: 2

  sequential clock: :clk do
    length <= case_of(op, { [0, 1] => 1, 2 => 2, default: 3 })
    source <= if_chain(width: 2).when_cond(redirect, 2)
                                .when_cond(stall, 1).else_val(0)
  end
end

rows = [[0, 0, 0, 1, 0], [1, 1, 0, 1, 1], [2, 1, 1, 2, 2], [3, 0, 1, 3, 2]]
vectors = rows.flat_map do |op, stall, redirect, length, source|
  [{ inputs: { clk: 0, op: op, stall: stall, redirect: redirect }, outputs: {} },
   { inputs: { clk: 1 }, commit: true, outputs: { length: length, source: source } }]
end
CIRCT::Test.check(NextPc.new('fetch'), vectors)
```

In the third row both requests are high. Swapping the two conditions changes the selected address source from redirect to hold. Inspect a [pipeline hazard](../showcase/risc-v-rv32i#a-pipeline-has-different-hazards) to see why the order matters.
