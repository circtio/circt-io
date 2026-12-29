// Each exercise changes only the stimulus or design in a disposable copy.
// Keep the expected values intact so the test must detect the regression.
export const processorCases = {
  gates: {
    task: 'Replace XOR with OR in xor_out. Identify the input pair that breaks equality and explain why the other three cases still pass.',
    from: 'xor_out <= a ^ b', to: 'xor_out <= a | b', failure: /xor_out\(1, 1\)/
  },
  'full-adder': {
    task: 'Drive cout from generate_bit alone. Find the first failing vector and identify the carry term needed when exactly one data input is high.',
    from: 'cout <= generate_bit | carry_in_bit', to: 'cout <= generate_bit', failure: /cout expected=1 actual=0/
  },
  counter: {
    task: 'Change the counter to synchronous reset by adding reset_kind: :sync. Report the clock level and count at the first mismatch and explain when the register actually clears.',
    from: 'reset: :rst,', to: 'reset: :rst, reset_kind: :sync,', failure: /count=2, expected 0/
  },
  'cpu8-alu': {
    task: 'Drive cout from bit 7 of total instead of bit 8. Identify the first failing operand pair and explain which of the two bits represents unsigned carry.',
    from: 'cout <= total[8]', to: 'cout <= total[7]', failure: /cout expected=0 actual=1/
  },
  cpu8: {
    task: 'For the 253 + 3 program only, replace the store opcode 0x2f with 0x2d. Compare the observed and expected address at clock 18 and explain why a final RAM value of zero cannot verify the write.',
    from: '0x2f, 0xf0', to: '(lhs == 253 ? 0x2d : 0x2f), 0xf0', failure: /bus trace failed/
  },
  'cpu8-display': {
    task: 'Swap the two pointer operands of the indirect store instruction. Identify the first incorrect address on the bus and explain how the CPU assembles the display address.',
    from: '0x20, 0x0e, 0x0f', to: '0x20, 0x0f, 0x0e', failure: /wrong address/
  },
  'mos-6502-decoder': {
    task: 'Assign mode 6 to opcode 0x6c in the modes table. Identify which jump the decoder now misclassifies and explain why cycle count alone cannot detect this error.',
    from: '0x6c => 9', to: '0x6c => 6', failure: /addr_mode expected=9 actual=6/
  },
  'mos-6502-fetch': {
    task: 'Change the fourth data byte from 0xff to 0xa5 while the low-byte load is enabled. Identify which operand bit positions change and why the preceding read cannot overwrite them.',
    from: '[0xff,    0,   0,  1,  0,', to: '[0xa5,    0,   0,  1,  0,', failure: /operand expected=255 actual=165/
  },
  'mos-6502': {
    task: 'Change only the byte at $1200 from $78 to $9A. Explain why the address sequence still passes while the final program counter changes. Identify the source of the high byte.',
    from: 'board.write_mem(0x1200, 0x78)', to: 'board.write_mem(0x1200, 0x9a)', failure: /wrong target/
  },
  'apple-ii-bus': {
    task: 'Load X with $FF instead of $27 before the indexed store. Report the effective address, data and program counter, then identify which field failed the store assertion.',
    from: '0xa2, 0x27', to: '0xa2, 0xff', failure: /wrong store/
  },
  'apple-ii': {
    task: 'Change the offset for row group 1 from 40 to 39. Find the first mismatched character cell and compare its calculated and expected addresses in hexadecimal.',
    from: '1 => 40, 2 => 80', to: '1 => 39, 2 => 80', failure: /address expected=1064 actual=1063/
  },
  'apple-ii-keyboard': {
    task: 'Remove the clock pulse while read is high. Report the key byte before and after the read and explain why the strobe stays set.',
    from: '  pulse(kbd)\n  kbd.set_input(:read, 0)', to: '  kbd.set_input(:read, 0)', failure: /wrong strobe/
  }
};
