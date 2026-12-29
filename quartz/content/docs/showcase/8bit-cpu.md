---
title: CPU8 instruction timing
date: 2025-04-20
tags:
  - showcase
  - cpu
  - tutorial
---

CPU8 executes a six-instruction addition program in 21 clocks. The accumulator changes at clock 16, three clocks before the store completes. Compare the instruction trace below with the Ruby harness to distinguish arithmetic from memory writeback.

## Instruction encoding and memory layout

CPU8 has an 8-bit accumulator (ACC) and a 16-bit program counter (PC). Its 16-bit address bus selects one of 65,536 bytes of memory. This program starts at `$20` and uses two scratch locations, `$0E` and `$0F`. The dollar sign marks a hexadecimal number.

| Address | Bytes | Instruction | Effect |
| --- | --- | --- | --- |
| `$20` | `A0 05` | `LDI #$05` | Load 5 into ACC |
| `$22` | `2E` | `STA $0E` | Save 5 at `$0E` |
| `$23` | `A0 03` | `LDI #$03` | Load 3 into ACC |
| `$25` | `3E` | `ADD $0E` | Add the byte at `$0E` to ACC |
| `$26` | `2F` | `STA $0F` | Store the sum at `$0F` |
| `$27` | `F0` | `HLT` | Halt |

The [instruction decoder](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-cpu8/lib/circt/examples/cpu8/hdl/cpu/instruction_decoder.rb#L38-L61) uses the upper four bits to identify the operation. For `$A0`, the next byte supplies a value to load. In `$2E`, the lower four bits already give the store address, `$0E`.

Step through the addition program. Compare `acc_out` after `ADD` with `mem_addr`, `mem_data_out` and `mem_write_en` during `STA`. Open **Tests** to check the arithmetic, store and halt on a separate CPU8 instance.

<div data-lab="cpu"></div>

## Run the CPU8 harness in Ruby

Follow [Getting started](../installation/getting-started) to initialize the workspace packages. Save the following program as `sum.rb` in the workspace root. Run it with `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib sum.rb`. You can run it without installing the CIRCT tools.

```ruby
require 'circt/examples/cpu8'

cpu = CIRCT::Examples::CPU8::Harness.new
a, b = 5, 3
program = [0xA0, a, 0x2E, 0xA0, b, 0x3E, 0x2F, 0xF0]
cpu.load_program(program, 0x20)
cpu.pc = 0x20

puts 'Clocks   PC   ACC   $0E   $0F'
6.times do
  cpu.step
  puts format('%6d  $%02X   %3d   %3d   %3d', cpu.cycle_count, cpu.pc,
              cpu.acc, cpu.read_memory(0x0E), cpu.read_memory(0x0F))
end

raise 'CPU did not halt' unless cpu.halted
raise 'Wrong sum' unless cpu.read_memory(0x0F) == ((a + b) & 0xFF)
```

The [harness](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-cpu8/lib/circt/examples/cpu8/hdl/cpu/harness.rb#L322-L350) connects the CPU to memory and drives the clock. Loading a program copies bytes into memory. Setting `cpu.pc` tells the processor where to start fetching them.

```text
Clocks   PC   ACC   $0E   $0F
     5  $22     5     0     0
     8  $23     5     5     0
    12  $25     3     5     0
    16  $26     8     5     0
    19  $27     8     5     8
    21  $27     8     5     8
```

Each row follows one instruction. The clock count is cumulative. The [control unit](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-cpu8/lib/circt/examples/cpu8/hdl/cpu/control_unit.rb#L134-L142) takes four clocks to fetch and decode `ADD`, read the saved byte and execute the addition. At clock 16 the accumulator holds 8. The bus trace shows the write to `$0F` at clock 18. The instruction-level harness first reports the updated byte at clock 19.

## Verify eight-bit wraparound

Change `a, b = 5, 3` to `a, b = 253, 3` and run the block again. The sum is 256, or `$0100`. The 8-bit accumulator keeps the low byte, so both ACC and the result in memory end at zero. The check in the last line applies the same eight-bit mask to the Ruby sum.

In the simulator above, set the left operand to 253 and the right to 3. Memory at `$0F` stays zero. The built-in test checks `mem_write_en = 1` at clock 18 to distinguish a zero-value write from an idle bus.

The [checksum store](https://circt.io/blog/cpu8/#machine) uses the same operands in a longer program. At clock 32, `mem_write_en = 1` selects a write of zero to `$0D`. Set **Data byte** to `$05` and check that `mem_data_out` changes to `$08` while the address and write enable stay fixed.

## Indirect stores to display memory

In the drawing programs, `$0E` and `$0F` hold the high and low bytes of a display address. The **hash** preset stores `$23` at `$0800` and the **X** preset stores `$58` at `$0B2A`. Inspect the accumulator and the write address when the processor executes its indirect store.

<div data-lab="cpu" data-preset="x"></div>

The [checksum verdict](https://circt.io/blog/cpu8-display/#machine) uses the same address as **X**. At clock 48 the bus carries `$59` (Y) while **Cell byte** still reads zero. Advance to clock 49 to see the committed byte. The [Mandelbrot renderer](https://circt.io/blog/cpu8-mandelbrot/#machine) uses the same indirect store for its first character at `$0800`.

Read the [CPU8 book](https://circt.io/blog/series/cpu8/) or [open a fresh CPU8 board](https://circt.io/simulator/?runner=cpu) to use the full signal, memory and schematic views.
