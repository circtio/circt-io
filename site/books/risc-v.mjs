const hardware = 'circt-rb-examples/gems/circt-riscv/lib/circt/examples/riscv/hdl/';

export default {
  id: 'risc-v', name: 'RISC-V', level: 'System', demo: 'riscv', preset: 'echo',
  title: 'A RISC-V system from reset to the xv6 shell',
  description: 'Trace a byte through an RV32 processor, its memory system and an interrupt controller. Follow the same serial interface into a running kernel.',
  goal: 'Explain each machine instruction and bus transaction behind a console echo. Diagnose a stalled loop, a blocked store and a missing interrupt from the first incorrect signal.',
  prerequisites: 'Read Ruby methods and hexadecimal numbers. Familiarity with registers, clock edges and pointers helps. No previous RISC-V or operating systems experience is required.',
  program: 'Ten instructions poll a serial port, read a byte, transmit it and repeat. Run the same loop under virtual memory, service input by interrupt and execute an echo command in xv6.',
  blocks: [
    { id: 'memory', label: 'Instruction and data memory', chapter: 'risc-v-system',
      detail: 'The board supplies a word at the fetch address and routes data accesses to RAM or a device. Code begins at 0x80000000.',
      source: hardware + 'ir_harness.rb#L376-L390' },
    { id: 'fetch', label: 'Instruction fetch', chapter: 'risc-v-fetch',
      detail: 'The PC selects the next instruction. Expansion produces a 32-bit operation and a sequential step of two or four bytes.',
      source: hardware + 'compressed_decoder.rb#L29-L48' },
    { id: 'decode', label: 'Instruction decoder', chapter: 'risc-v-fetch',
      detail: 'The decoder extracts register indices, selects the ALU operation and requests a register write, a memory access or a redirect.',
      source: hardware + 'decoder.rb#L25-L46' },
    { id: 'mmu', label: 'Address translation', chapter: 'risc-v-sv32',
      detail: 'Sv32 maps virtual pages to physical memory. A failed permission check blocks the data access and raises a page fault.',
      source: hardware + 'cpu.rb#L1416-L1438' },
    { id: 'execute', label: 'ALU and branch unit', chapter: 'risc-v',
      detail: 'The ALU computes addresses and masks status bits. The branch condition and instruction type select a target or the next sequential PC.',
      source: hardware + 'cpu.rb#L1749-L1762' },
    { id: 'regs', label: 'Integer register file', chapter: 'risc-v-registers',
      detail: 'Register indices select 32-bit operands. A rising edge commits a result to the destination unless its index is zero.',
      source: hardware + 'register_file.rb#L46-L60' },
    { id: 'uart', label: 'Serial port', chapter: 'risc-v-receive',
      detail: 'A byte arrives through the receive input. Reading the buffer consumes it. A write to the same address produces a transmit event.',
      source: hardware + 'uart.rb#L97-L122' },
    { id: 'plic', label: 'External interrupt controller', chapter: 'risc-v-interrupts',
      detail: 'The PLIC ranks pending disk and serial requests, raises one external interrupt line and returns a source ID on claim.',
      source: hardware + 'plic.rb#L149-L169' },
    { id: 'trap', label: 'Privilege and trap control', chapter: 'risc-v-privilege',
      detail: 'On a trap the core saves the interrupted PC, cause, status and fault value. The selected handler runs at the target privilege level.',
      source: hardware + 'cpu.rb#L1715-L1734' }
  ],
  links: [
    ['fetch', 'memory', 'PC · 32'], ['memory', 'fetch', 'Word · 32'], ['fetch', 'decode', 'Inst · 32'],
    ['decode', 'regs', 'Index · 5'], ['regs', 'execute', 'Data · 32'], ['execute', 'mmu', 'VA · 32'],
    ['mmu', 'memory', 'PA · 32'], ['mmu', 'uart', 'MMIO · 8'], ['uart', 'plic', 'IRQ'],
    ['plic', 'trap', 'IRQ'], ['trap', 'fetch', 'Vector · 32']
  ],
  chapters: [
    {
      slug: 'risc-v-system', title: 'The RV32 board and its serial console', checkpoint: 'entry',
      description: 'Map the processor, memory and peripherals. Define the input and output of a ten-instruction echo loop and load it at the reset vector.',
      mutation: { from: 'start = ENTRY', to: 'start = ENTRY + 4', failure: 'wrong bytes at entry',
        task: 'Move the program one word without changing the entry PC. Inspect the four bytes the core now fetches first.' }
    },
    {
      slug: 'risc-v-fetch', title: 'Instruction fetch, expansion and decode', checkpoint: 'fetch',
      description: 'Decode the first instruction from four bytes. Insert a compressed instruction and track how the next fetch address changes.',
      mutation: { from: 'compressed = 0x0001', to: 'compressed = 0x0003', failure: 'wrong instruction length',
        task: 'Set both low bits of the compressed prefix. Find the first skipped instruction boundary and explain the decoder’s length decision.' }
    },
    {
      slug: 'risc-v-registers', title: 'Register writeback and the UART base address', checkpoint: 'base',
      description: 'Build the address 0x10000000 in x11 and read it on the next instruction. Test write enable, signed immediates and the hardwired zero register.',
      mutation: { from: 'base_we = 1', to: 'base_we = 0', failure: 'missing UART base',
        task: 'Suppress the base register write. Compare the result offered at the write port with the value available to the first load.' }
    },
    {
      slug: 'risc-v-load', title: 'Reading a memory-mapped status register', checkpoint: 'status',
      description: 'Follow a byte load from its offset through the ALU and board address decoder. Interpret the UART status bits before and after input arrives.',
      mutation: { from: 'offset = imm.get_output(:imm)', to: 'offset = imm.get_output(:imm) - 1', failure: 'wrong idle status',
        task: 'Address the register immediately below line status. Determine which UART register answered the read.' }
    },
    {
      slug: 'risc-v', title: 'Branch decisions in a polling loop', checkpoint: 'retry',
      description: 'Reconstruct a backward branch and explain the first fall-through. Compare signed and unsigned branch decisions with the same operands.',
      mutation: { from: 'poll_mask = imm.get_output(:imm)', to: 'poll_mask = 32', failure: 'wrong polling target',
        task: 'Test transmitter readiness in the receive loop. Identify the branch that releases the consumer while the receive buffer is empty.' }
    },
    {
      slug: 'risc-v-receive', title: 'Reading and consuming a received byte', checkpoint: 'receive',
      description: 'Trace the load into x10 and the side effect at the serial port. Queue two bytes to test acceptance, ordering and a zero-valued payload.',
      mutation: { from: 'buffer = UART', to: 'buffer = UART + 5', failure: 'first byte changed',
        task: 'Read status again instead of draining the receive buffer. Determine why the producer cannot deliver its second byte.' }
    },
    {
      slug: 'risc-v-transmit', title: 'From a byte store to a serial output event', checkpoint: 'transmit',
      description: 'Trace x10 through a store and count transmitted bytes. Test repeated values, an idle edge and the UART divisor latch.',
      mutation: { from: 'line_control = 3', to: 'line_control = 0x83', failure: 'wrong transmit events',
        task: 'Leave the divisor latch selected. Determine where the three writes go and why every transmit event disappears.' }
    },
    {
      slug: 'risc-v-pipeline', title: 'Running the loop on a five-stage pipeline', checkpoint: 'loop',
      description: 'Map the same dependencies onto overlapping instructions. Test a load-use stall, a conflicting redirect and two competing forwarding paths.',
      mutation: { from: 'load_in_ex = 1', to: 'load_in_ex = 0', failure: 'missing load-use stall',
        task: 'Remove the load indication from EX while preserving both register indices. Identify which instruction would advance too early.' }
    },
    {
      slug: 'risc-v-privilege', title: 'Entering supervisor mode and saving trap state', checkpoint: 'supervisor',
      description: 'Boot the echo loop at a lower privilege level. Track how the core selects a return PC, changes privilege and records a fault.',
      mutation: { from: 'return_enable = 1', to: 'return_enable = 0', failure: 'mode stayed in machine',
        task: 'Suppress the privilege register update during MRET. Explain why a correct return PC alone cannot verify a change of mode.' }
    },
    {
      slug: 'risc-v-sv32', title: 'Sv32 translation and a failed UART store', checkpoint: 'fault',
      description: 'Walk two page tables, reconstruct the physical address and revoke write permission. Verify that the store traps before a byte reaches the console.',
      mutation: { from: 'invalidate = 1', to: 'invalidate = 0', failure: 'stale translation',
        task: 'Change the leaf permission without flushing the TLB. Identify the cached permission that would let a revoked write through.' }
    },
    {
      slug: 'risc-v-interrupts', title: 'Servicing the UART through the interrupt controller', checkpoint: 'irq',
      description: 'Replace polling with a handler. Trace the external interrupt, source claim, byte transfer, completion and return to the interrupted PC.',
      mutation: { from: 'complete = first', to: 'complete = 1', failure: 'source 1 still blocked',
        task: 'Complete a different source from the one granted. Explain why a pending disk interrupt cannot be claimed afterward.' }
    },
    {
      slug: 'risc-v-xv6', title: 'Booting xv6 and tracing a shell command', checkpoint: 'complete',
      description: 'Follow a command from UART input through console buffering, process creation, file loading and system calls. Verify the reply in a running xv6 shell.',
      mutation: { from: 'input_base = UART', to: 'input_base = UART + 5', failure: 'wrong UART read address',
        task: 'Apply the status offset twice in the reconstruction of uartgetc. Compare the effective address with the one used by uartputc.' }
    }
  ]
};
