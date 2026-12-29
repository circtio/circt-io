---
title: Your first circuit
date: 2025-02-05
tags:
  - installation
  - tutorial
---

A register can keep a number after its input changes. We’ll store `0x42`, put `0xFF` on the input, then check whether the register remembered the original number.

Start in the workspace root from [Getting started](./getting-started). Only the optional export step needs the compiler.

## Describe the register

Save this as `byte_register.rb`.

```ruby
# byte_register.rb
require 'circt/dsl'

class ByteRegister < CIRCT::SequentialComponent
  include CIRCT::DSL::Behavior
  include CIRCT::DSL::Sequential

  input :clk
  input :rst
  input :en
  input :d, width: 8
  output :q, width: 8

  sequential clock: :clk, reset: :rst, reset_kind: :sync,
             reset_values: { q: 0 } do
    q <= mux(en, d, q)
  end
end
```

On each rising edge of `clk`, the multiplexer picks `d` when `en` is high and the current value of `q` when `en` is low. Feeding the old value back is how the register holds a byte. The synchronous reset takes priority over both choices on that edge.

## Test four rising edges

Save this as `check_register.rb` beside the first file.

```ruby
require_relative 'byte_register'

reg = ByteRegister.new('demo')
# reset, enable, data, expected output
[
  [1, 0, 0x00, 0x00],
  [0, 1, 0x42, 0x42],
  [0, 0, 0xff, 0x42],
  [1, 1, 0xff, 0x00]
].each do |reset, enable, data, expected|
  reg.set_input(:rst, reset)
  reg.set_input(:en, enable)
  reg.set_input(:d, data)
  [0, 1].each do |clk|
    reg.set_input(:clk, clk)
    reg.propagate
  end

  actual = reg.get_output(:q)
  printf "rst=%d en=%d d=%02X q=%02X\n", reset, enable, data, actual
  raise "expected #{expected}, got #{actual}" unless actual == expected
end
```

Each row drives the clock low, then high. Both calls to `propagate` matter. If the simulator only sees successive high values, there’s no new rising edge.

```sh
RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib check_register.rb
```

The script prints each input and output in hexadecimal and stops on the first mismatch.

```text
rst=1 en=0 d=00 q=00
rst=0 en=1 d=42 q=42
rst=0 en=0 d=FF q=42
rst=1 en=1 d=FF q=00
```

In row three, the data changes but the output holds. In row four, both reset and enable are high. The zero in `q` tells us reset won. Try setting the third row’s enable to 1 without changing its expected output. Which assertion fails?

## Watch the enable input

The lab uses the component library register. Turn enable off and change its data. Step the clock and check which value stays on the output. Turn enable on and step again. Use the Ruby test above to check the synchronous reset on this guide's own design.

<div data-lab="register"></div>

## Export the register

After [installing the compiler](./dev-environment#install-the-pinned-compiler), use Bundler to load the same class and print its Verilog.

```sh
bundle exec ruby -r./byte_register -e 'puts ByteRegister.to_verilog(top_name: "ByteRegister")'
```

Find `module ByteRegister` and the `posedge clk` block in the output. The reset branch comes first, followed by the choice between new data and the previous value.

For a larger example, [step through CPU8](https://circt.io/blog/series/cpu8/). Watch the accumulator hold its value while the processor fetches the next instruction.
