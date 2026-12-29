const hardware = 'circt-rb-examples/gems/circt-cpu8/lib/circt/examples/cpu8/hdl/cpu';

export default {
  id: 'cpu8', name: 'CPU8', level: 'Processor', demo: 'cpu', preset: 'checksum',
  title: 'CPU8 from instruction fetch to text output',
  description: 'Follow a checksum through an eight-bit processor, then trace the same memory interface through a Mandelbrot renderer.',
  goal: 'Read the Ruby hardware description alongside a running CPU. Use a clock trace to distinguish a bad instruction, a wrong arithmetic result, a missing write and a misdirected branch.',
  prerequisites: 'Read Ruby arrays and integer expressions. The digital logic book covers register enables, multiplexers and clock edges.',
  program: 'A 27-byte program adds a data byte and a check byte, saves the low eight bits, and prints Y or N through a pointer. The final chapter runs the existing 80 × 24 Mandelbrot binary.',
  blocks: [
    { id: 'memory', label: '64 KiB RAM', detail: 'One address selects a byte of code or data. The harness supplies reads and commits writes.',
      source: hardware + '/harness.rb#L404-L425', chapter: 'cpu8' },
    { id: 'decoder', label: 'Instruction decoder', detail: 'The latched opcode and Z flag select the length, ALU operation and next PC source.',
      source: hardware + '/instruction_decoder.rb#L37-L57', chapter: 'cpu8-program' },
    { id: 'control', label: 'Control unit', detail: 'A clocked state machine schedules bus requests, operand latches and register updates.',
      source: hardware + '/control_unit.rb#L133-L152', chapter: 'cpu8-fetch' },
    { id: 'counter', label: 'PC and stack pointer', detail: 'The 16-bit PC addresses code. Calls use an eight-bit stack pointer and save one return byte.',
      source: hardware + '/cpu.rb#L258-L279', chapter: 'cpu8-branch' },
    { id: 'bus', label: 'Address selection', detail: 'Route the PC, an operand, a stack address or a pair of pointer bytes onto the address bus.',
      source: hardware + '/cpu.rb#L323-L335', chapter: 'cpu8-display' },
    { id: 'alu', label: 'ALU and accumulator', detail: 'Combine ACC with a latched byte. An enabled register captures either the ALU result or a load.',
      source: hardware + '/cpu.rb#L244-L256', chapter: 'cpu8-alu' },
    { id: 'zero', label: 'Zero flag', detail: 'A one-bit register holds the zero test across stores and operand fetches for a later branch.',
      source: hardware + '/cpu.rb#L233-L238', chapter: 'cpu8-branch' },
    { id: 'display', label: 'Text memory view', detail: 'The host reads 1,920 bytes at $0800 as 24 rows of 80 characters.',
      source: 'circt-web/widgets/books/cpu8/program.rb#L3-L14', chapter: 'cpu8-mandelbrot' }
  ],
  links: [
    ['memory', 'decoder', 'Opcode'], ['decoder', 'control', 'Length and operation'],
    ['control', 'counter', 'Load or advance'], ['counter', 'bus', 'PC or SP'],
    ['control', 'bus', 'Address select'], ['bus', 'memory', 'Address'],
    ['control', 'memory', 'Read or write'], ['memory', 'alu', 'Operand'],
    ['control', 'alu', 'Load enable'], ['alu', 'zero', 'Zero test'],
    ['zero', 'decoder', 'Z'], ['alu', 'memory', 'Store byte'], ['memory', 'display', '$0800–$0F7F']
  ],
  chapters: [
    {
      slug: 'cpu8-architecture', title: 'The CPU8 processor and its memory interface', checkpoint: 'bus',
      description: 'Map the registers, control unit and external memory. Define the observable result of a checksum program before tracing its first clock.',
      mutation: { from: 'board.pc = entry', to: 'board.pc = 0', failure: 'first fetch address',
        task: 'Start the processor at zero while keeping the program at $0020. Identify the first incorrect bus request and restore the entry address.' }
    },
    {
      slug: 'cpu8-program', title: 'Encoding the checksum program', checkpoint: 'opcode',
      description: 'Read the 27-byte image as instructions and operands. Trace how the decoder finds the next opcode in a stream of variable-length instructions.',
      mutation: { from: '0xa0, data, 0x2c', to: '0xa0, data, 0x21', failure: 'instruction boundaries',
        task: 'Replace the one-byte store at $0028 with a two-byte store without inserting its operand. Locate the first skipped opcode and repair the encoding.' }
    },
    {
      slug: 'cpu8-fetch', title: 'Clocking a load and a store', checkpoint: 'pointer',
      description: 'Trace the first eight clocks. Compare an immediate load with a memory load and identify which edge captures each operand.',
      mutation: { from: '0xa0, high, 0x2e', to: '0x11, high, 0x2e', failure: 'immediate path',
        task: 'Change LDI to a direct LDA of the same length. Locate the extra read and restore the instruction that loads the pointer byte itself.' }
    },
    {
      slug: 'cpu8-alu', title: 'Addition, carry and signed overflow', checkpoint: 'add',
      description: 'Follow the memory operand through the ALU and into ACC. Separate the carry bit, signed overflow and the registered zero flag.',
      mutation: { from: '0x3c, 0x2d', to: '0x4c, 0x2d', failure: 'ADD result',
        task: 'Substitute SUB for ADD while preserving the operand address. Use the ALU inputs to distinguish a bad operation from a bad memory read.' }
    },
    {
      slug: 'cpu8', title: 'Detecting a missing memory write', checkpoint: 'store',
      description: 'Prove that CPU8 stored a zero even when RAM already contained zero. Check the transaction and its effect separately.',
      mutation: { from: '0x3c, 0x2d', to: '0x3c, 0x00', failure: 'sum write',
        task: 'Replace the checksum store with a one-byte NOP. Explain why the display still prints Y and identify the missing bus event.' }
    },
    {
      slug: 'cpu8-branch', title: 'Conditional branches and return addresses', checkpoint: 'branch',
      description: 'Explain the five-clock difference between the two verdicts. Use a call above $00FF to measure the width of a saved return address.',
      mutation: { from: '0xf8, 0x00, 0x35', to: '0xf9, 0x00, 0x35', failure: 'branch selection',
        task: 'Replace JZ_LONG with JMP_LONG. Find the input that reveals the fault at the PC selector before any text is written.' }
    },
    {
      slug: 'cpu8-display', title: 'Indirect addressing and memory-mapped text', checkpoint: 'display',
      description: 'Resolve a pair of pointers, trace the verdict into a character cell and move it across a page boundary. Verify the reverse path with an indirect load.',
      mutation: { from: '0x20, 0x0e, 0x0f', to: '0x20, 0x0f, 0x0e', failure: 'indirect write',
        task: 'Reverse the two pointer locations in the store. Find the unexpected write address and restore high-byte-first addressing.' }
    },
    {
      slug: 'cpu8-mandelbrot', title: 'Rendering the Mandelbrot set on CPU8', checkpoint: 'pixel',
      description: 'Follow the first coordinate through the fixed-point arithmetic and escape test. Verify the 80 × 24 frame in text RAM when the processor halts.',
      mutation: { from: 'code = mandelbrot_image', to: "code = mandelbrot_image.tap { |bytes| bytes[0x042f] = '.'.ord }",
        failure: 'first pixel write', task: 'Change the escaped-point character in the binary. Verify that the magnitude lookup is still correct and locate the wrong byte on the display bus.' }
    }
  ]
};
