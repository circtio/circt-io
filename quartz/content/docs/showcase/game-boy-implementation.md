---
title: "Game Boy system"
tags:
  - showcase
  - gameboy
  - ruby
---

The Game Boy model connects an SM83 processor to a memory mapper, timers, DMA, LCD, audio, serial link and joypad. Synthetic boot and cartridge programs isolate instruction fetch, tile rendering and wake-up behavior.

## SM83 instruction fetch

The first instructions load `HL` with `$8000`, `B` with 16 and `A` with `$55`. Match each opcode read to the destination register in the trace. The timestamps count LCD dots. One instruction spans multiple dots.

<div data-lab="gameboy" data-preset="fetch"></div>

The [SM83 implementation](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-gameboy/lib/circt/examples/gameboy/hdl/cpu/sm83.rb) connects the register file, ALU and instruction sequencing. The [system wrapper](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-gameboy/lib/circt/examples/gameboy/hdl/gameboy.rb) exposes the surrounding machine to the runner.

The book’s palette program starts in a synthetic boot ROM. At the [cartridge fetch](https://circt.io/blog/game-boy-cartridge/#machine) on dot 486, `cart_rd = 1` and `ext_bus_addr = $0100`. Compare `cart_do` and `debug_ir` to verify that the opcode `$3E` reached the CPU.

## Tile bitplanes and palette mapping

The program writes sixteen copies of `$55` into tile zero. Each row has two bytes, one per bitplane. Identical alternating bits in both planes produce alternating color indices 0 and 3. The program writes `$E6` to the background palette and `$91` to LCD control. Changing a tile byte changes the pattern of color indices. Changing the palette remaps the shades for those indices.

<div data-lab="gameboy" data-preset="stripes"></div>

With the default tile and palette, the first two pixels have shade values 2 and 3 at dots 538 and 539. **Tests** checks these samples. The [LCD fixture](https://github.com/circtio/circt-workspace/blob/main/spec/examples/gameboy/hdl/lcd_fixture.rb) makes the display test repeatable across engines. Capture a frame at the same boundary before comparing pixels.

## Joypad wake-up after STOP

The STOP program writes and reads the speed-control register on a monochrome machine, stops, then loads `$5A` into `A` and halts after wake-up. Compare the CPU clock enable and program counter before and after a joypad input. The LCD stays disabled in this fixture. A frame-based step would hide the event.

<div data-lab="gameboy" data-preset="stop"></div>

## Joypad polling and VBlank interrupts

The [joypad read](https://circt.io/blog/game-boy-joypad/#machine) in the palette program shows which buttons software can see through the selected row. At dot 66,115 the CPU reads `$EE` with Right held. Set **Hold for frame 2** to **A** and leave the direction row selected. The accumulator now reads `$EF` because the A button belongs to the other row.

The interrupt version runs a [VBlank handler](https://circt.io/blog/game-boy/#machine) that samples the joypad once per frame. With the default press and release, frame 3 differs from frame 2 at 11,520 pixels and matches frame 1. The browser computes those counts from captured LCD output. Probe `lcd_vsync` to locate the frame boundary in hardware.

## Test the timer control register in Ruby

Save this as `timer.rb` and run `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib timer.rb` from the [workspace](../installation/getting-started). The timer register selector maps 0–3 to DIV, TIMA, TMA and TAC. Only TAC's low three bits store configuration. Its upper five bits read high.

```ruby
require 'circt/examples/gameboy'

timer = CIRCT::Examples::GameBoy::Timer.new('timer')
timer.set_input(:cpu_addr, 3)
timer.propagate
raise 'TAC reset' unless timer.get_output(:cpu_do) == 0xf8

{ cpu_sel: 1, cpu_wr: 1, cpu_di: 5, reset: 0, ce: 1 }.each do |pin, value|
  timer.set_input(pin, value)
end
[0, 1].each do |clk|
  timer.set_input(:clk_sys, clk)
  timer.propagate
end
timer.set_input(:cpu_wr, 0)
timer.propagate
raise 'TAC write' unless timer.get_output(:cpu_do) == 0xfd
```

The [timer](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-gameboy/lib/circt/examples/gameboy/hdl/timer.rb) selects a divider bit and detects a falling edge. Overflow and interrupt timing require several enabled clocks. The [timer tests](https://github.com/circtio/circt-workspace/blob/main/spec/examples/gameboy/hdl/timer_spec.rb) cover those transitions.

At [Serial and timer requests](https://circt.io/blog/game-boy-peripherals/#machine), the CPU has read the interrupt flags into `A`. Set **Timer** to **Off** at dot 4816. The value changes from `$EC` to `$E8`, clearing the timer request in bit 2 while the serial request in bit 3 remains set.

## Game Boy runner and cartridge input

`bundle exec circt examples gameboy --demo` runs a built-in demo. A local cartridge goes in the positional slot, as in `bundle exec circt examples gameboy path/to/local.gb`. The default IR path needs a compiled engine. `--mode ruby` selects the reference model. The separate `import` command uses `examples/gameboy/reference` and `circt/examples/gameboy/import` to stage external HDL.

Follow the [Game Boy implementation series](https://circt.io/blog/series/game-boy/) or [open the full board](https://circt.io/simulator/?runner=gameboy) to use LCD controls, local media and compatible checkpoints.
