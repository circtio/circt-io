---
title: "Game Boy system"
tags:
  - showcase
  - gameboy
  - ruby
---

The handwritten Game Boy brings together an SM83 processor, memory mapping, timers, DMA, display hardware, audio, serial link and joypad. A tiny boot program makes it possible to isolate what each subsystem contributes. These three experiments use synthetic boot and cartridge bytes.

## Follow instruction fetch

The first instructions load `HL` with `$8000`, `B` with 16 and `A` with `$55`. Step until you can connect an opcode read to the register that changes. Here a sampled LCD clock position and a retired CPU instruction are different units.

<div data-lab="gameboy" data-preset="fetch"></div>

The [SM83 implementation](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-gameboy/lib/circt/examples/gameboy/hdl/cpu/sm83.rb) connects the register file, ALU and instruction sequencing. The [system wrapper](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-gameboy/lib/circt/examples/gameboy/hdl/gameboy.rb) exposes the surrounding machine to the runner.

## Change a tile

The program writes sixteen copies of `$55` into tile zero. Each row has two bytes, one per bitplane. Identical alternating bits in both planes produce alternating color indices 0 and 3. The program writes `$E6` to the background palette and `$91` to LCD control. Change the tile byte first, then the palette. Which change moves the stripes?

<div data-lab="gameboy" data-preset="stripes"></div>

The [LCD fixture](https://github.com/circtio/circt-workspace/blob/main/spec/examples/gameboy/hdl/lcd_fixture.rb) makes the display test repeatable across engines. Capture a frame at the same boundary before comparing pixels.

## Wake a stopped core

The STOP program writes and reads the speed-control register on a monochrome machine, stops, then loads `$5A` into `A` and halts after wake-up. Compare the CPU clock enable and program counter before and after a joypad input. The LCD stays disabled in this fixture. A frame-based step would hide the event.

<div data-lab="gameboy" data-preset="stop"></div>

## Exercise a peripheral in Ruby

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

## Run the system

`bundle exec circt examples gameboy --demo` runs a built-in demo. A local cartridge goes in the positional slot, as in `bundle exec circt examples gameboy path/to/local.gb`. The default IR path needs a compiled engine. `--mode ruby` selects the reference model. The separate `import` command uses `examples/gameboy/reference` and `circt/examples/gameboy/import` to stage external HDL.

Follow the [Game Boy implementation series](https://circt.io/blog/series/game-boy/) or [open the full board](https://circt.io/simulator/?runner=gameboy) to use LCD controls, local media and compatible checkpoints.
