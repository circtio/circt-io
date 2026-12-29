export const systemCases = {
  'game-boy-cpu': {
    task: 'Keep the line counter at 152 through T3 and present 153 one clock later in T4. Preserve the read-phase and accumulator checks. Report the byte in A and explain which edge captures the bus value.',
    from: 'tick.call(153)  # T3, last valid value\ntick.call(0xff) # T4, released bus',
    to: 'tick.call(152)  # T3, last valid value\ntick.call(153)  # T4, late update',
    failure: /wrong sampling edge/
  },
  'game-boy-joypad': {
    task: 'Change the final joystick input from 0xFE to 0xFF, leaving the eight wake-up clocks and assertions intact. Report the program counter and accumulator after those clocks. Explain how the active-low switch levels affect STOP.',
    from: 'board.set_input(:joystick, 0xfe)',
    to: 'board.set_input(:joystick, 0xff)',
    failure: /failed to wake/
  },
  'game-boy-lcd': {
    task: 'Change the background palette at 0x47 from 0xE6 to 0xE4. Keep the tile bytes and both assertions unchanged. Report the first two output shades and explain why the pixel window still passes while the shade comparison fails.',
    from: '[0x47, 0xe6]',
    to: '[0x47, 0xe4]',
    failure: /wrong shades/
  },
  'game-boy': {
    task: 'Replace Right (0xFE) with Left (0xFD) in the second replay. Keep the idle input and all expected values unchanged. Report the first differing dot and the two shades, then explain how the low bits of P1 select the new shade.',
    from: 'right = replay(0xfe)',
    to: 'right = replay(0xfd)',
    failure: /wrong shade/
  },
  'risc-v-registers': {
    task: 'Change the ADDI immediate from -1 to +1 for both destinations and keep the original assertions. Report the extended immediate and ALU result in hexadecimal. Explain why the first mismatch occurs before the register file sees a write edge.',
    from: 'rv::Assembler.addi(destination, 0, -1)',
    to: 'rv::Assembler.addi(destination, 0, 1)',
    failure: /bad sign extension/
  },
  'risc-v': {
    task: 'Change both BLT and BLTU displacements from +8 to -8 without changing the expected addresses. Explain why the bit-13 check still passes and report the first incorrect PC. Derive the fall-through address for the unsigned comparison.',
    from: 'signed = asm.blt(10, 11, 8)\nunsigned = asm.bltu(10, 11, 8)',
    to: 'signed = asm.blt(10, 11, -8)\nunsigned = asm.bltu(10, 11, -8)',
    failure: /wrong PC/
  },
  'risc-v-pipeline': {
    task: 'Change only the initial WB destination from x1 to x2 and keep both forwarding assertions. Report forward_a before and after the MEM write is disabled. Explain how the source register match determines which stage can supply the operand.',
    from: 'wb_rd_addr: 1',
    to: 'wb_rd_addr: 2',
    failure: /lost WB/
  },
  'risc-v-xv6': {
    task: 'Clear the write bit in the Sv32 leaf entry by changing 0x0400_0007 to 0x0400_0003. Leave the TLB lookup and all assertions unchanged. Report hit and perm_w, then explain why the permission check fails before the UART write.',
    from: 'pte = 0x0400_0007',
    to: 'pte = 0x0400_0003',
    failure: /read only/
  }
};
