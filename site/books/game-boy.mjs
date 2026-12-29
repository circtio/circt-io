const hdl = 'circt-rb-examples/gems/circt-gameboy/lib/circt/examples/gameboy/hdl/';

export default {
  id: 'game-boy', name: 'Game Boy', title: 'The Game Boy from reset to LCD scanout',
  level: 'Handheld', demo: 'gameboy', preset: 'palette',
  description: 'Trace a button press through the SM83, video RAM and the LCD controller. Replace a polling loop with a VBlank handler and compare three frames pixel by pixel.',
  goal: 'Connect the program counter to a particular byte on the display. Explain exactly when the CPU can observe an input, when the video hardware can use a write and how to detect a missed interrupt.',
  prerequisites: 'Read Ruby arrays, loops and bit operations. The chapters introduce the instruction set, bus timing and display pipeline as the diagnostic uses them.',
  program: 'A 256-byte boot image fills a tile and enables the LCD. A small cartridge selects the joypad row and updates the palette. Two variants exercise the timer, audio mixer and serial link, then service input once per frame.',
  blocks: [
    { id: 'clock', label: 'SpeedControl', chapter: 'game-boy-architecture',
      detail: 'Divides the system clock into enable pulses. The diagnostic uses speedup mode to advance one display dot per edge.',
      source: hdl + 'speedcontrol.rb#L34-L49' },
    { id: 'cpu', label: 'SM83', chapter: 'game-boy-cpu',
      detail: 'Fetches one byte at a time. A 16-bit address, read and write strobes and an eight-bit data path connect it to memory and devices.',
      source: hdl + 'cpu/sm83.rb#L53-L74' },
    { id: 'irq', label: 'Interrupts', chapter: 'game-boy',
      detail: 'Latches five request sources in IF. The IE mask gates requests to the CPU. Acknowledgement selects a vector and clears one source.',
      source: hdl + 'gb.rb#L666-L686' },
    { id: 'rom', label: 'Boot and cartridge', chapter: 'game-boy-cartridge',
      detail: 'An address below $0100 selects the boot byte at reset. A write to $FF50 exposes the cartridge at the same addresses, including the VBlank vector.',
      source: hdl + 'gb.rb#L519-L529' },
    { id: 'decode', label: 'Address decoder', chapter: 'game-boy-vram',
      detail: 'Splits CPU accesses among memory regions and registers. A priority multiplexer returns one byte, with interrupt acknowledgement first.',
      source: hdl + 'gb.rb#L551-L571' },
    { id: 'io', label: 'I/O registers', chapter: 'game-boy-peripherals',
      detail: 'P1 selects the joypad row. Other addresses control the serial shifter, timer and audio channels. Timer, link and button edges can request service.',
      source: hdl + 'gb.rb#L479-L515' },
    { id: 'ram', label: 'VRAM and RAM', chapter: 'game-boy-vram',
      detail: 'Video RAM has separate CPU and display ports. Work RAM holds general data. The high RAM at $FF80–$FFFE holds the diagnostic’s stack.',
      source: hdl + 'gb.rb#L314-L344' },
    { id: 'video', label: 'Pixel processing unit', chapter: 'game-boy-lcd',
      detail: 'Fetches map entries and two bitplanes from VRAM. It merges background and object pixels, looks up a shade and signals line and frame timing.',
      source: hdl + 'ppu/video.rb#L324-L355' },
    { id: 'lcd', label: 'LCD output', chapter: 'game-boy-palette',
      detail: 'A valid pulse qualifies a two-bit shade. The runner collects 160 samples per visible line and 144 lines per frame.',
      source: hdl + 'gameboy.rb#L54-L65' }
  ],
  links: [
    ['clock', 'cpu', 'Clock enable'], ['cpu', 'decode', 'Address and write data'],
    ['decode', 'cpu', 'Read byte'], ['irq', 'cpu', 'Interrupt request'],
    ['decode', 'rom', 'Address'], ['rom', 'decode', 'Opcode or data'],
    ['decode', 'ram', 'CPU port'], ['ram', 'video', 'Tile bytes'],
    ['video', 'ram', 'PPU address'], ['decode', 'video', 'LCD registers'],
    ['video', 'lcd', 'Shade and valid'], ['decode', 'io', 'I/O writes'],
    ['io', 'decode', 'Reads'], ['io', 'irq', 'Requests'], ['video', 'irq', 'VBlank and STAT']
  ],
  chapters: [
    {
      slug: 'game-boy-architecture', title: 'The hardware behind a button press', checkpoint: 'reset',
      description: 'Map the processor, address decoder and display pipeline. Establish the clock and input schedule for a three-frame experiment.',
      mutation: { from: 'measure.call(speedup: 1)', to: 'measure.call(speedup: 0)', failure: 'lost a dot',
        task: 'Leave the divider enabled in the fast run. Count missing enable pulses and relate the error to the units on the waveform.' }
    },
    {
      slug: 'game-boy-cpu', title: 'Reset and the first SM83 instruction', checkpoint: 'fetch',
      description: 'Load a 16-bit address over an eight-bit bus. Locate the edge that latches an opcode and the two reads that supply its operands.',
      mutation: { from: '0x21, 0x00, 0x80', to: '0x21, 0x80, 0x00', failure: 'bad byte order',
        task: 'Swap the two immediate bytes. Explain how all three reads can pass while the destination points outside VRAM.' }
    },
    {
      slug: 'game-boy-registers', title: 'Instruction decode, register writes and flags', checkpoint: 'decrement',
      description: 'Track one DEC B through the SM83 control logic and arithmetic unit. Use the flags to predict the next branch.',
      mutation: { from: '0x05,                   # DEC B', to: '0x04,                   # INC B', failure: 'wrong decrement or flags',
        task: 'Replace DEC B with INC B. Trace the changed arithmetic operation and identify the flag that controls loop exit.' }
    },
    {
      slug: 'game-boy-vram', title: 'Filling a tile through the CPU port of VRAM', checkpoint: 'tile',
      description: 'Count the store strobes in a sixteen-iteration loop. Read the resulting tile through the second port of the video memory.',
      mutation: { from: '0x06, 0x10,', to: '0x06, 0x0f,', failure: 'tile store sequence',
        task: 'Run the loop one iteration short. Locate the missing address and identify the row and plane that will render incorrectly.' }
    },
    {
      slug: 'game-boy-cartridge', title: 'Switching from boot ROM to cartridge', checkpoint: 'handoff',
      description: 'Separate the jump to $00FC from the write that removes the boot overlay. Revisit address zero and test a banked cartridge.',
      mutation: { from: '0xe0, 0x50]', to: '0xe0, 0x51]', failure: 'boot overlay still active',
        task: 'Redirect the boot-disable write. Compare what the CPU fetches at $0100 and $0000 before drawing a conclusion about the overlay.' }
    },
    {
      slug: 'game-boy-lcd', title: 'From a tile map to the first LCD pixel', checkpoint: 'pixels',
      description: 'Follow a map address, two plane reads and a palette lookup. Verify the bit order with a row containing all four colors.',
      mutation: { from: 'vram[0, 2] = [0x55, 0x33]', to: 'vram[0, 2] = [0x33, 0x55]', failure: 'wrong bitplane order',
        task: 'Swap the low and high planes. Determine which color indices exchange places and why a tile made of identical bytes hides this fault.' }
    },
    {
      slug: 'game-boy-dma', title: 'Scanline timing, sprites and OAM DMA', checkpoint: 'blanking',
      description: 'Distinguish LCD mode from pixel validity. Read the sprite search logic and measure the four bus phases that transfer each object byte.',
      mutation: { from: 'cycle % 4 == 3', to: 'cycle % 4 == 2', failure: 'wrong DMA sample phase',
        task: 'Drive the correct source byte one cycle early. Show that address ownership remains correct even though the object table is corrupt.' }
    },
    {
      slug: 'game-boy-peripherals', title: 'Timer overflow, serial transfer and audio routing', checkpoint: 'devices',
      description: 'Run a cartridge that drives three peripherals while the display scans. Recover the serial byte, identify two pending requests and move a DAC level between channels.',
      mutation: { from: '[3, 5]].each', to: '[3, 4]].each', failure: 'timer reload delay',
        task: 'Select divider bit 9 in place of bit 3. Explain why the expected reload disappears from the eleven-cycle window.' }
    },
    {
      slug: 'game-boy-joypad', title: 'Reading the joypad and waking from STOP', checkpoint: 'joypad',
      description: 'Trace an active-low input through row selection, a P1 read and interrupt capture. Compare a polling loop with a stopped clock.',
      mutation: { from: 'advance.call(8, 0xfe)', to: 'advance.call(8, 0xef)', failure: 'failed to resume',
        task: 'Hold A in place of Right with directions selected. Predict which input reaches the wake condition and inspect the clock enable.' }
    },
    {
      slug: 'game-boy-palette', title: 'Changing the palette during VBlank', checkpoint: 'palette',
      description: 'Trace the branch that writes BGP. Predict the first pixel of frame two and count all the pixels that should change.',
      mutation: { from: '0x3e, 0xe4, 0xe0, 0x47', to: '0x3e, 0xe6, 0xe0, 0x47', failure: 'wrong background shade',
        task: 'Write the original palette on a press. Check that the input and timing still pass and isolate the two bits that changed the result.' }
    },
    {
      slug: 'game-boy', title: 'A VBlank handler for press and release', checkpoint: 'frames',
      description: 'Replace polling with an interrupt, inspect the saved PC and compare three complete frames. Test a pending request before the CPU reaches HALT.',
      mutation: { from: '0x3e, 1, 0xe0, 0x0f', to: '0x3e, 2, 0xe0, 0x0f', failure: 'interrupt sequence at dot 135',
        task: 'Request LCD STAT with only VBlank enabled. Trace IE and the stack pointer to explain why the CPU never reaches $0040.' }
    }
  ]
};
