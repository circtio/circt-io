---
title: "FPGA workflow"
tags:
  - synthesis
  - fpga
  - ruby
---

An FPGA toolchain consumes an HDL top, a target device and board constraints. The Ruby project can supply the tested top and its pin contract. The device tools map, place and route the logic, check timing and produce a bitstream.

## Build an observable counter

A board's clock advances too quickly to watch an eight-bit counter by eye. Pick a high bit from a wider counter as the LED output. Keep the clock on its normal routing network. The small simulation below uses four bits so you can check a complete period in 16 edges. The build uses 24 bits.

<!-- test:compiled -->
```ruby
require 'circt/dsl'
require 'circt/core'

def blinker(bits)
  Class.new(CIRCT::SequentialComponent) do
    include CIRCT::DSL::Behavior
    include CIRCT::DSL::Sequential
    input :clk
    input :rst
    wire :count, width: bits
    output :led

    sequential clock: :clk, reset: :rst, reset_kind: :sync,
               reset_values: { count: 0 } do
      count <= count + lit(1, width: bits)
    end
    behavior { led <= count[bits - 1] }
  end
end

dut = blinker(4).new('test')
17.times do |n|
  dut.set_input(:rst, n.zero? ? 1 : 0)
  [0, 1].each do |level|
    dut.set_input(:clk, level)
    dut.propagate
  end
  raise "cycle #{n}" unless dut.get_output(:led) == ((n >> 3) & 1)
end

design = CIRCT.compile(blinker(24), frontend: :ruby, top: 'Blink')
File.write('Blink.v', CIRCT::Codegen.verilog(design))
p design.interface.map(&:to_h)
```

Save this as `blink.rb` and run `bundle exec ruby blink.rb` after [compiler setup](../installation/dev-environment). The exported module has one input clock, one active-high synchronous reset and one LED output. For a 12 MHz input, bit 23 completes a period every 16,777,216 edges, about 1.40 seconds.

## Hand the design to the board tools

1. Select the exact device, package and speed grade. Add `Blink.v` and choose `Blink` as the synthesis top.
2. Constrain `clk` to the oscillator pin and actual clock period. A 12 MHz clock has an 83.33 ns period. Use the board's schematic to choose pins, bank voltages and I/O standards for reset and LED.
3. Supply a reset already synchronous to this clock domain. A physical pushbutton may need synchronization and debouncing in a board wrapper. Check the LED polarity.
4. Synthesize. Look for a 24-bit state path, an incrementer and the output connection. Review clock, unconstrained path, inferred memory and undriven pin warnings.
5. Place and route. Check timing slack and the pin report before generating a bitstream for the selected board. Program the device with its vendor or open-source tools.

## Debug a dark LED

A probe on a lower bit distinguishes a held reset from a slow counter. Verify that the oscillator reaches the expected input and that reset is released on an active edge. Compare the period against the actual board frequency. Running the Ruby test verifies the design logic only. Board constraints and timing still require the target toolchain.

Return to [Verilog export](./verilog-export) to inspect reset polarity or [gate synthesis](./gate-synthesis) for the state and logic breakdown.
