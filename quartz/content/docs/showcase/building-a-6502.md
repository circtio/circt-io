---
title: "MOS 6502 core"
tags:
  - showcase
  - mos6502
  - ruby
---

The 6502 can jump to an address stored in memory. When the pointer ends at the last byte of a page, the original processor reads the high byte from the **start of the same page**. That single address distinguishes compatible behavior from a conventional 16-bit increment.

## Indirect JMP at a page boundary

The program begins at `$8000`. Its bytes `6C FF 12` encode an indirect jump through `$12FF`. The low byte of the target is `$56`. The second read wraps to `$1200`, which supplies `$78` as the high byte.

<div data-lab="mos6502"></div>

| Pointer | Low-byte read | High-byte read | Destination |
| --- | --- | --- | --- |
| `$12FE` | `$12FE → $34` | `$12FF → $56` | `$5634` |
| `$12FF` | `$12FF → $56` | `$1200 → $78` | `$7856` |

If the second read reached `$1300` it would supply `$9A` and produce `$9A56`. Inspect the sampled `addr` alongside `data`. The model presents the address before a rising edge. After the edge, the data input holds the completed read and the address bus may already point to the next access. The widget keeps both observations.

The 6502 book reaches this jump after a checksum subroutine. Compare two accesses in that program to isolate where the wrap occurs.

- At the [indexed read](https://circt.io/blog/mos-6502-addressing/#machine) on clock 23, adding `X = 4` to `$02FF` carries into the high byte. The core reads `$0303`.
- At the [indirect target latch](https://circt.io/blog/mos-6502/#machine) on clock 96, the pointer fetch keeps the high byte fixed. The read from `$1200` completes `latch = $7856`. Advance to clock 97 to see that value in `pc`.

## Reproduce both targets locally

Save this as `jump.rb` in the [workspace](../installation/getting-started) and run `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib jump.rb`. The harness drives the handwritten core through its pins and supplies memory. Use a fresh harness per pointer so reset and register state cannot carry over.

```ruby
require 'circt/examples/mos6502'

{ 0xfe => 0x5634, 0xff => 0x7856 }.each do |lo, expected|
  cpu = CIRCT::Examples::MOS6502::Harness.new
  cpu.load_program([0x6c, lo, 0x12], 0x8000)
  bytes = { 0x12fe => 0x34, 0x12ff => 0x56, 0x1200 => 0x78, 0x1300 => 0x9a }
  bytes.each { |address, byte| cpu.write_mem(address, byte) }
  cpu.pc = 0x8000
  cpu.step
  puts format('pointer $12%02X, next PC $%04X', lo, cpu.pc)
  raise 'jump target mismatch' unless cpu.pc == expected
end
```

## CPU and harness interfaces

The [CPU](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-mos6502/lib/circt/examples/mos6502/hdl/cpu.rb) connects the instruction decoder, address generator, control unit, arithmetic unit and registers. The [harness](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-mos6502/lib/circt/examples/mos6502/hdl/harness.rb) supplies `step` for an instruction, `clock_cycle` for bus timing, `read_mem` and `write_mem` for setup, and breakpoints for longer programs. Loading `pc` also prepares the opcode fetch. Compare destinations before comparing raw harness clock totals.

The absolute JMP preset takes its target directly from the instruction bytes. Its trace omits both pointer reads.

<div data-lab="mos6502" data-preset="absolute"></div>

`bundle exec circt examples mos6502 --demo` selects the instruction-level emulator by default. Choose `--mode ruby` for the Ruby HDL path. Other runner modes include `ir`, `netlist` and `verilog` with their corresponding dependencies.

Continue with the [6502 implementation series](https://circt.io/blog/series/mos-6502/), [open a fresh 6502 board](https://circt.io/simulator/?runner=mos6502) or follow a store into the [Apple II text page](./apple-ii-system).
