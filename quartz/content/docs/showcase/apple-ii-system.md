---
title: "Apple II system"
tags:
  - showcase
  - apple2
  - ruby
---

The Apple II CPU and video controller share RAM. The clock phase selects which address reaches memory. A CPU store to the text page changes the character that the display reads on a later scan line.

<figure class="circuit-figure">
  <fieldset class="drawing">
    <legend>RAM address by clock phase</legend>
    <div class="bank address-bank">
      <label class="node">
        <span><input type="radio" name="ram-phase" class="cpu-address" checked>CPU</span>
        <strong>phi0 = 1</strong>
        <small>Address $0401</small>
      </label>
      <label class="node">
        <span><input type="radio" name="ram-phase" class="video-address">Video</span>
        <strong>phi0 = 0</strong>
        <small>Address $0400</small>
      </label>
    </div>
    <svg class="wires" viewBox="0 0 600 36" preserveAspectRatio="none" aria-hidden="true">
      <path class="cpu-input" d="M150 0V9Q150 16 157 16H300"/>
      <path class="video-input" d="M450 0V9Q450 16 443 16H300"/>
      <path d="M300 16V36M294 29L300 36L306 29"/>
      <circle cx="300" cy="16" r="3.5"/>
    </svg>
    <div class="node core">
      <span>Address multiplexer</span>
      <strong class="cpu-output">ram_addr = $0401</strong>
      <strong class="video-output">ram_addr = $0400</strong>
    </div>
    <svg class="wires" viewBox="0 0 600 36" preserveAspectRatio="none" aria-hidden="true">
      <path d="M300 0V36M294 29L300 36L306 29"/>
    </svg>
    <div class="node">
      <span>Shared RAM</span>
      <output class="ram-output" aria-live="polite">
        <strong class="cpu-output">ram_we = 1</strong>
        <small class="cpu-output">Store the CPU byte at $0401</small>
        <strong class="video-output">ram_we = 0</strong>
        <small class="video-output">Read the display byte at $0400</small>
      </output>
    </div>
  </fieldset>
  <figcaption>Switch the clock phase to follow the selected address. This example holds <code>cpu_we</code> high and <code>ras_n</code> low. Only the CPU phase can enable a write. The <a href="#trace-a-text-store">running board</a> below drives the actual pins.</figcaption>
</figure>

## Trace a text store

The program starts at `$0200`. It selects text mode, then writes the display page from `$0400` through `$07FF`. A step in this experiment advances to a text-page store. Observe the address, write enable and byte before looking at the changed character.

<div data-lab="apple2"></div>

The screen has 24 rows and 40 columns. Its rows are interleaved in memory. For row `r` and column `c`, the address is `$0400 + (r & 7) × $80 + (r >> 3) × $28 + c`. The first bytes of rows 0, 1 and 8 are `$0400`, `$0480` and `$0428`. Incrementing a pointer through the text page visits the screen out of reading order.

The book’s keyboard echo program starts in column 39. Its trace counts master clock ticks. Compare the [indexed store](https://circt.io/blog/apple-ii-bus/#machine) at tick 564 with the [text RAM readback](https://circt.io/blog/apple-ii/#machine) at tick 569. The CPU writes `$C1` to `$0427`, then `ram_do` returns `$C1` with the write enable low.

At the [wrapped store](https://circt.io/blog/apple-ii-cursor/#machine), the second key goes to `$0400`. Change **Wrap at** to **41 columns** and seek to tick 1424. The byte `$C2` appears at `$0428`, the start of row 8. This is how an off-by-one error in the cursor code can move text down eight rows.

## Read a glyph locally

A text byte selects a glyph. A row within the glyph selects its pixel pattern. The [character ROM](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-apple2/lib/circt/examples/apple2/hdl/character_rom.rb) has a nine-bit address and five output bits. Save this as `glyph.rb` and run `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib glyph.rb` in the [workspace](../installation/getting-started).

```ruby
require 'circt/examples/apple2'

rom = CIRCT::Examples::Apple2::CharacterROM.new('characters')
rows = 8.times.map do |row|
  rom.set_input(:addr, (1 << 3) | row)
  [0, 1].each do |clk|
    rom.set_input(:clk, clk)
    rom.propagate
  end
  rom.get_output(:dout)
end
raise 'glyph mismatch' unless rows == [4, 10, 17, 17, 31, 17, 17, 0]
rows.each { |bits| puts format('%05b', bits).tr('01', '.#') }
```

The address selects character index 1. The sequence produces a five-pixel-wide letter A with a solid middle bar. This test exercises the ROM in isolation. The browser decodes text directly from RAM. The current [video generator](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-apple2/lib/circt/examples/apple2/hdl/video_generator.rb#L85-L100) feeds five zero bits into the text shifter in place of the ROM output, so a correct character in the browser verifies memory contents only.

## Keyboard strobe and character echo

Select **A** to send the PS/2 scan code `$1C`. The program polls `$C000` until bit 7 indicates a new key. It stores `$C1` at `$0400`, reads `$C010` to clear the strobe, then reads `$C000` again. The second store writes `$41` to `$0401`. Open **Tests** to verify the two bytes for `A`, `B` and `2`.

<div data-lab="apple2" data-preset="keyboard"></div>

The [system top](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-apple2/lib/circt/examples/apple2/hdl/apple2.rb) connects the CPU, timing generator, video generator, keyboard, speaker switch and Disk II controller. `ram_addr`, `ram_we`, `d` and `ram_do` cross the memory interface. The `$C0xx` region also selects the speaker, video switches, game port and slot I/O.

## Slot 6 and disk media

The [Disk II data access](https://circt.io/blog/apple-ii-peripherals/#machine) shows a read at `$C0EC` on tick 1966. The browser diagnostic has no disk mounted. Use the [Ruby controller test](https://circt.io/blog/apple-ii-peripherals/#lab) to follow reads with a synthetic slot ROM and track bytes.

Run `bundle exec circt examples apple2 --demo` for the local runner. Use [disk tools](../tools/cli#work-with-apple-ii-disk-images) for media you have rights to use. The [Apple II implementation series](https://circt.io/blog/series/apple-ii/) follows the complete path. [Open a fresh Apple II](https://circt.io/simulator/?runner=apple2) to inspect memory, save a dump and follow the schematic.
