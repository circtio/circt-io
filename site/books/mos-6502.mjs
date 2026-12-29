const hdl = 'circt-rb-examples/gems/circt-mos6502/lib/circt/examples/mos6502/hdl/';

export default {
  id: 'mos-6502', name: 'MOS 6502', level: 'Processor', demo: 'mos6502', preset: 'checksum',
  title: 'Calls, flags and memory on the MOS 6502',
  description: 'Trace a subroutine through the 6502 stack and address bus, then debug an in-place sort one comparison at a time.',
  goal: 'Predict the bus transactions for a program and check them against the handwritten Ruby core. Use the first unexpected address, flag or register value to locate the source of a failure.',
  prerequisites: 'You should be comfortable reading a loop, a byte array and hexadecimal numbers. The first two chapters introduce the 6502 instruction format and the clocked hardware.',
  program: 'A 20-byte program sums four bytes, returns through the stack, stores the result and jumps through a pointer. The final chapter runs the integration suite’s five-element bubble sort on the same core.',
  blocks: [
    { id: 'memory', label: 'Memory and harness', chapter: 'mos-6502-architecture',
      detail: 'The harness clocks the CPU and supplies a byte for each read. The Ruby memory accepts writes in the lower 32 KiB.',
      source: hdl + 'harness.rb#L72-L108' },
    { id: 'instruction', label: 'Instruction register', chapter: 'mos-6502-fetch',
      detail: 'Three independent enables capture the opcode, low operand and high operand from a single eight-bit input.',
      source: hdl + 'registers/instruction_register.rb#L28-L38' },
    { id: 'decoder', label: 'Instruction decoder', chapter: 'mos-6502-decoder',
      detail: 'Maps the opcode to an addressing mode, operation, register selection and flag enables.',
      source: hdl + 'instruction_decoder.rb#L279-L283' },
    { id: 'control', label: 'Control unit', chapter: 'mos-6502-loop',
      detail: 'Sequences fetch, operand, stack, execution and write states. A branch tests the selected status bit.',
      source: hdl + 'control_unit.rb#L238-L258' },
    { id: 'pointers', label: 'PC and stack pointer', chapter: 'mos-6502-decoder',
      detail: 'PC tracks instruction bytes. SP selects one of 256 stack locations in page one. A call writes two bytes of PC minus one.',
      source: hdl + 'cpu.rb#L389-L403' },
    { id: 'address', label: 'Address generation', chapter: 'mos-6502-addressing',
      detail: 'Combines operand bytes with X, Y or PC. Indirect modes first fetch two pointer bytes into an address latch.',
      source: hdl + 'address_gen/address_generator.rb#L47-L82' },
    { id: 'bus', label: 'Bus selectors', chapter: 'mos-6502',
      detail: 'Selects a 16-bit address and the byte to drive on a write. SYNC identifies opcode reads.',
      source: hdl + 'cpu.rb#L599-L627' },
    { id: 'datapath', label: 'Registers and ALU', chapter: 'mos-6502-arithmetic',
      detail: 'A holds the running sum. X and Y index memory. The ALU combines register and operand bytes, with latches for multi-clock operations.',
      source: hdl + 'cpu.rb#L304-L323' },
    { id: 'flags', label: 'Processor status', chapter: 'mos-6502-sort',
      detail: 'Records selected condition bits across instructions. Compare sets carry and zero for the sort’s unsigned branches.',
      source: hdl + 'cpu.rb#L275-L295' }
  ],
  links: [
    ['memory', 'instruction', 'Byte in'], ['instruction', 'decoder', 'Opcode'],
    ['decoder', 'control', 'Type and mode'], ['control', 'instruction', 'Load enables'],
    ['control', 'pointers', 'Load or advance'], ['pointers', 'bus', 'PC or stack'],
    ['instruction', 'address', 'Operand'], ['datapath', 'address', 'X or Y'],
    ['address', 'bus', 'Effective address'], ['address', 'pointers', 'Jump target'],
    ['control', 'bus', 'Select and write'], ['bus', 'memory', 'Address, R/W, byte'],
    ['memory', 'datapath', 'Read data'], ['datapath', 'bus', 'Store data'],
    ['datapath', 'flags', 'N, Z, C, V'], ['flags', 'control', 'Branch condition'],
    ['flags', 'datapath', 'Carry and decimal']
  ],
  chapters: [
    {
      slug: 'mos-6502-architecture', title: 'The 6502 core and its memory bus', checkpoint: 'entry',
      description: 'Map the processor, memory and harness. Predict all three writes made by a four-byte checksum routine.',
      mutation: { from: 'code[4] = 0x20', to: 'code[4] = 0x21', failure: 'unexpected bus writes',
        task: 'Redirect the store to the next byte. Show that the arithmetic still succeeds, then find the incorrect address in the write trace.' }
    },
    {
      slug: 'mos-6502-fetch', title: 'From the reset vector to the first operand', checkpoint: 'operand',
      description: 'Assemble the program and follow the first four reads. Identify the enable that turns a repeated bus value into a saved operand.',
      mutation: { from: '    JSR SUM', to: '    JSR $8108', failure: 'fetch mismatch at clock 4',
        task: 'Move the call target by one page without changing its low byte. Identify the first affected read and repair the target.' }
    },
    {
      slug: 'mos-6502-decoder', title: 'How JSR saves a return address', checkpoint: 'stack',
      description: 'Compare a call with a jump to the same address. Trace the decoder and controller through the two stack writes.',
      mutation: { from: 'call[0] = 0x20', to: 'call[0] = 0x4c', failure: 'missing call frame',
        task: 'Substitute JMP for JSR. Explain why reaching the right address is insufficient evidence that the caller can resume.' }
    },
    {
      slug: 'mos-6502-addressing', title: 'Indexed reads across a page boundary', checkpoint: 'indexed',
      description: 'Follow an address from two operand registers to the RAM bus. Compare absolute indexing, zero-page wrap and two pointer modes.',
      mutation: { from: 'code[14] = 0xff', to: 'code[14] = 0xfe', failure: 'indexed read mismatch',
        task: 'Move the array base down by one byte. Identify the first incorrect address and which element the loop skips.' }
    },
    {
      slug: 'mos-6502-arithmetic', title: 'Carry, overflow and the checksum', checkpoint: 'carry',
      description: 'Explain why the second addition sets both carry and overflow. Find the first flag difference when CLC is replaced with NOP.',
      mutation: { from: 'code[12] = 0x18', to: 'code[12] = 0xea', failure: 'status mismatch at clock 51',
        task: 'Preserve carry between additions. Trace the first status mismatch through the next ADC to the incorrect byte in RAM.' }
    },
    {
      slug: 'mos-6502-loop', title: 'Why the loop branches three times', checkpoint: 'exit',
      description: 'Decode a signed branch displacement and compare the taken and fall-through paths. Test the loop with a zero partial sum.',
      mutation: { from: 'code[17] = 0xd0', to: 'code[17] = 0xf0', failure: 'unexpected loop path',
        task: 'Reverse the branch condition while keeping its displacement. Use the first RTS fetch to locate the premature exit.' }
    },
    {
      slug: 'mos-6502', title: 'Returning, storing and jumping through a pointer', checkpoint: 'dispatch',
      description: 'Reconstruct the return PC from two stack reads, verify the result in RAM and measure the page wrap in JMP ($12FF).',
      mutation: { from: 'code[6] = 0xff', to: 'code[6] = 0xfe', failure: 'wrong pointer reads',
        task: 'Shift the pointer back by one byte. Explain the new high-byte address and why the stored checksum is unchanged.' }
    },
    {
      slug: 'mos-6502-sort', title: 'Debugging an in-place bubble sort', checkpoint: 'swap',
      description: 'Trace a five-element sort through comparisons, swaps and termination. Detect an incomplete pass that still produces a sorted array.',
      mutation: { from: 'CPX #$04', to: 'CPX #$03', failure: 'incomplete comparison pass',
        task: 'Skip the last comparison in each pass. Show why the output test passes on this input, then identify the missing read and repair the bound.' }
    }
  ]
};
