---
title: "Component library"
tags:
  - components
  - reference
  - ruby
---

Start with `require 'circt/components'`. Each of the 57 concrete components lives under `CIRCT::HDL`. Construct one directly in a test or declare it as an [instance of a larger circuit](../basics/ports-and-interfaces).

## Find a part

Each table shows the default pins. A bare name such as `clk` is one bit. The suffix in `a:8` means the pin named `a` carries eight bits. In Ruby use `:a` as the pin name.

- [Gates and bitwise logic](#gates-and-bitwise-logic) and [Routing and encoding](#routing-and-encoding)
- [Arithmetic](#arithmetic) and [Comparison and bit manipulation](#comparison-and-bit-manipulation)
- [Flip-flops and latches](#flip-flops-and-latches) and [Registers and counters](#registers-and-counters)
- [Memory and queues](#memory-and-queues)

## Gates and bitwise logic

The single-bit gates use `a0` and `a1`. The byte-wide operators use `a` and `b`. When disabled, `TristateBuffer` drives zero. Model a high-impedance line separately if your target needs it.

| Component | Inputs | Outputs |
| --- | --- | --- |
| `AndGate` `OrGate` `XorGate` `NandGate` `NorGate` `XnorGate` | `a0` `a1` | `y` |
| `NotGate` `Buffer` | `a` | `y` |
| `TristateBuffer` | `a` `en` | `y` |
| `BitwiseAnd` `BitwiseOr` `BitwiseXor` | `a:8` `b:8` | `y:8` |
| `BitwiseNot` | `a:8` | `y:8` |

## Routing and encoding

A mux selects one input. A demux routes an input to one selected output. The priority encoders return the index of the highest set bit. Check `valid` to distinguish a zero input from an input with only bit zero set.

| Component | Inputs | Outputs |
| --- | --- | --- |
| `Mux2` | `a` `b` `sel` | `y` |
| `Mux4` | `a` `b` `c` `d` `sel:2` | `y` |
| `Mux8` | `in0` `in1` `in2` `in3` `in4` `in5` `in6` `in7` `sel:3` | `y` |
| `Demux2` | `a` `sel` | `y0` `y1` |
| `Demux4` | `a` `sel:2` | `y0` `y1` `y2` `y3` |
| `Encoder4to2` | `a:4` | `y:2` `valid` |
| `Encoder8to3` | `a:8` | `y:3` `valid` |
| `Decoder2to4` | `a:2` `en` | `y0` `y1` `y2` `y3` |
| `Decoder3to8` | `a:3` `en` | `y0` `y1` `y2` `y3` `y4` `y5` `y6` `y7` |

## Arithmetic

For subtraction, `AddSub` raises `cout` on a borrow. `Divider` signals division by zero by setting `div_by_zero` and clearing both results. The [ALU reference](./combinational-logic#read-the-arithmetic-flags) covers all 16 operations and compares signed overflow with unsigned carry.

| Component | Inputs | Outputs |
| --- | --- | --- |
| `HalfAdder` | `a` `b` | `sum` `cout` |
| `FullAdder` | `a` `b` `cin` | `sum` `cout` |
| `RippleCarryAdder` | `a:8` `b:8` `cin` | `sum:8` `cout` `overflow` |
| `Subtractor` | `a:8` `b:8` `bin` | `diff:8` `bout` `overflow` |
| `AddSub` | `a:8` `b:8` `sub` | `result:8` `cout` `overflow` `zero` `negative` |
| `IncDec` | `a:8` `inc` | `result:8` `cout` |
| `Multiplier` | `a:8` `b:8` | `product:16` |
| `Divider` | `dividend:8` `divisor:8` | `quotient:8` `remainder:8` `div_by_zero` |
| `ALU` | `a:8` `b:8` `op:4` `cin` | `result:8` `cout` `zero` `negative` `overflow` |

## Comparison and bit manipulation

For a signed comparison set `signed_cmp` high. Sign extension copies the high bit into every added bit. Zero extension fills them with zeros. See [signals and widths](../basics/signals-and-types) for bit indexing and slicing.

| Component | Inputs | Outputs |
| --- | --- | --- |
| `Comparator` | `a:8` `b:8` `signed_cmp` | `eq` `gt` `lt` `gte` `lte` |
| `ZeroDetect` | `a:8` | `zero` |
| `BarrelShifter` | `a:8` `shift:3` `dir` `arith` `rotate` | `y:8` |
| `BitReverse` | `a:8` | `y:8` |
| `PopCount` | `a:8` | `count:4` |
| `LZCount` | `a:8` | `count:4` `all_zero` |
| `SignExtend` `ZeroExtend` | `a:8` | `y:16` |

## Flip-flops and latches

The latch is level sensitive. With `en` high, reset wins if both `s` and `r` are set. For a flip-flop check [reset timing](./sequential-logic#reset-and-initialization) independently of the clock and enable pins.

| Component | Inputs | Outputs |
| --- | --- | --- |
| `DFlipFlop` `DFlipFlopAsync` | `d` `clk` `rst` `en` | `q` `qn` |
| `JKFlipFlop` | `j` `k` `clk` `rst` `en` | `q` `qn` |
| `TFlipFlop` | `t` `clk` `rst` `en` | `q` `qn` |
| `SRFlipFlop` | `s` `r` `clk` `rst` `en` | `q` `qn` |
| `SRLatch` | `s` `r` `en` | `q` `qn` |

## Registers and counters

The shift register has a serial input `d_in` and a parallel input `d`. A parallel load has priority over a shift. With `dir` low it shifts right, exposing the least significant bit on `d_out`. See the [counter test](./sequential-logic#count-up-load-or-hold) for load, hold and rollover.

| Component | Inputs | Outputs |
| --- | --- | --- |
| `Register` | `d:8` `clk` `rst` `en` | `q:8` |
| `RegisterLoad` | `d:8` `clk` `rst` `load` | `q:8` |
| `ShiftRegister` | `d_in` `clk` `rst` `en` `dir` `load` `d:8` | `q:8` `d_out` |
| `Counter` | `clk` `rst` `en` `up` `load` `d:8` | `q:8` `tc` `zero` |
| `ProgramCounter` | `clk` `rst` `en` `load` `d:16` `inc:16` | `q:16` |
| `StackPointer` | `clk` `rst` `push` `pop` | `q:8` `empty` `full` |

## Memory and queues

A RAM stores 256 bytes. The register file addresses eight registers, each one byte wide. The [memory guide](./memory-components) explains synchronous writes, read timing, initialization and queue boundaries.

| Component | Inputs | Outputs |
| --- | --- | --- |
| `ROM` | `addr:8` `en` | `dout:8` |
| `RAM` | `clk` `we` `addr:8` `din:8` | `dout:8` |
| `DualPortRAM` | `clk` `we_a` `we_b` `addr_a:8` `addr_b:8` `din_a:8` `din_b:8` | `dout_a:8` `dout_b:8` |
| `RegisterFile` | `clk` `we` `waddr:3` `raddr1:3` `raddr2:3` `wdata:8` | `rdata1:8` `rdata2:8` |
| `FIFO` | `clk` `rst` `wr_en` `rd_en` `din:8` | `dout:8` `empty` `full` `count:5` `wr_ptr:4` `rd_ptr:4` |
| `Stack` | `clk` `rst` `push` `pop` `din:8` | `dout:8` `empty` `full` `sp:5` |

## Look up the exact pins

Default widths differ. For example, the full adder takes three individual bits while the ripple adder takes two bytes and a one-bit carry. From the [workspace](../installation/getting-started), save this as `ports.rb` and run `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib ports.rb`. Change the list to inspect any part above.

```ruby
require 'circt/components'

%w[FullAdder RippleCarryAdder RegisterFile].each do |name|
  part = CIRCT::HDL.const_get(name, false)
  puts name
  part._ports.each do |pin|
    puts "  #{pin.direction} #{pin.name} (#{pin.width})"
  end
end

ports = CIRCT::HDL::Register._ports(width: 16)
raise 'width mismatch' unless ports.find { |pin| pin.name == :q }.width == 16
```

`_ports` is class metadata in this SDK revision. It reports default widths unless supplied with parameter overrides. The last two lines check the output of a 16-bit register without constructing an instance. Use this for discovery. Test your design through its public pins.

## Design a controller

Use [state machines](./state-machines) to sequence a read, wait for a response and decide when a result is valid. The [CPU8 walkthrough](https://circt.io/blog/series/cpu8/) shows these decisions spread across a decoder, controller, accumulator and memory bus.
