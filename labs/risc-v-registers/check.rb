regs = RV::RegisterFile.new
imm = RV::ImmGen.new
decode = RV::Decoder.new
pulse(regs, rst: 1)
drive(imm, inst: echo[0])
drive(decode, inst: echo[0])
base_we = 1
drive(regs, rst: 0, clk: 0, rd_we: base_we,
      rd_addr: decode.get_output(:rd), rd_data: imm.get_output(:imm),
      rs1_addr: 11, rs2_addr: 0)
raise 'early write' unless regs.get_output(:rs1_data).zero?
drive(regs, clk: 1)
base_read = regs.get_output(:rs1_data)
raise format('missing UART base, expected 0x%08x, read 0x%08x', UART, base_read) unless base_read == UART

# A jump can offer a valid return PC and request a write to x0.
drive(decode, inst: echo.last)
pulse(regs, rd_addr: decode.get_output(:rd), rd_we: decode.get_output(:reg_write),
      rd_data: ENTRY + echo.size * 4)
raise 'x0 accepted link address' unless regs.get_output(:rs2_data).zero?
raise 'jump overwrote x11' unless regs.get_output(:debug_x11) == UART

# Compare the U immediate with the smallest signed I immediate.
drive(imm, inst: ASM.addi(10, 11, -2048))
raise 'bad sign extension' unless imm.get_output(:imm) == 0xffff_f800
puts 'PASS  x11 received the base, x0 discarded the link and -2048 sign-extended'
