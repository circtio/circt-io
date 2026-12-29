---
title: "Register enable and reset"
date: 2025-02-05
tags:
  - installation
  - tutorial
---

An enabled register samples its data input on a rising clock edge. This eight-bit design stores `0x42`, holds that value when the input changes to `0xFF` and gives synchronous reset priority over enable.

Use the [Ruby interpreter](./getting-started#install-the-interpreter) for the test. Only the optional export step needs the compiler.

## Define the register in Ruby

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
ruby check_register.rb
```

The script prints the control bits and hexadecimal data values, then stops on the first mismatch.

```text
rst=1 en=0 d=00 q=00
rst=0 en=1 d=42 q=42
rst=0 en=0 d=FF q=42
rst=1 en=1 d=FF q=00
```

Row three checks that `q` holds `0x42` while `en` is low. Setting `en` to 1 in that row would load `0xFF` and fail the assertion. In row four, `q` goes to zero despite `en` being high because reset has priority.

## Inspect the enable signal

The simulator uses the library register. Disable writes, change `d` and step the clock. The output should hold its previous value. Enable writes and step again to load `d`. The local Ruby test checks the synchronous reset specific to `ByteRegister`.

<div data-lab="register"></div>

## Export the register

After [installing the compiler](./dev-environment#install-the-pinned-compiler), save `byte_register.rb` in the workspace root. Use Bundler to load the class and print its Verilog.

```sh
bundle exec ruby -r./byte_register -e 'puts ByteRegister.to_verilog(top_name: "ByteRegister")'
```

Find `module ByteRegister` and the `posedge clk` block in the output. The reset branch comes first, followed by the choice between new data and the previous value.

The [CPU8 implementation](https://circt.io/blog/series/cpu8/) uses the same enable pattern to hold the accumulator during instruction fetch.
