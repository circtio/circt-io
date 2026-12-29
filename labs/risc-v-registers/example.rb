require 'circt/examples/riscv'

rv = CIRCT::Examples::RISCV
imm = rv::ImmGen.new
alu = rv::ALU.new
rf = rv::RegisterFile.new
rf.set_input(:rd_we, 1)

# Both instructions request a write. Only one can change storage.
[0, 10].each do |destination|
  inst = rv::Assembler.addi(destination, 0, -1)
  imm.set_input(:inst, inst)
  imm.propagate

  rf.set_input(:clk, 0)
  rf.set_input(:rs1_addr, (inst >> 15) & 31)
  rf.set_input(:rs2_addr, destination)
  rf.set_input(:rd_addr, (inst >> 7) & 31)
  rf.propagate

  alu.set_input(:op, rv::AluOp::ADD)
  alu.set_input(:a, rf.get_output(:rs1_data))
  alu.set_input(:b, imm.get_output(:imm))
  alu.propagate
  result = alu.get_output(:result)
  raise 'bad sign extension' unless result == 0xffff_ffff

  rf.set_input(:rd_data, result)
  rf.propagate
  raise 'early write' unless rf.get_output(:rs2_data).zero?
  rf.set_input(:clk, 1)
  rf.propagate
  actual = rf.get_output(:rs2_data)
  expected = destination.zero? ? 0 : 0xffff_ffff
  raise 'write failed' unless actual == expected
  puts format('x%d = 0x%08x', destination, actual)
end
