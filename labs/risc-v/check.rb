imm = RV::ImmGen.new
cond = RV::BranchCond.new
alu = RV::ALU.new
drive(imm, inst: echo[2])
poll_mask = imm.get_output(:imm)
branch_pc = ENTRY + 12
# Two visits to the same instruction with different status bytes.
[[0x60, ENTRY + 4], [0x61, ENTRY + 16]].each do |status, expected|
  drive(alu, a: status, b: poll_mask, op: RV::AluOp::AND)
  drive(cond, rs1_data: alu.get_output(:result), rs2_data: 0,
        funct3: (echo[3] >> 12) & 7)
  drive(imm, inst: echo[3])
  delta = cond.get_output(:branch_taken) == 1 ? imm.get_output(:imm) : 4
  target = (branch_pc + delta) & 0xffff_ffff
  unless target == expected
    raise format('wrong polling target for status 0x%02x, expected 0x%08x, got 0x%08x', status, expected, target)
  end
  puts "LSR 0x%02x  next PC 0x%08x" % [status, target]
end

signed = ASM.blt(10, 11, 8)
unsigned = ASM.bltu(10, 11, 8)
raise 'encoding drift' unless (signed ^ unsigned) == (1 << 13)
[[signed, 1], [unsigned, 0]].each do |word, expected|
  drive(cond, rs1_data: 0xffff_ffff, rs2_data: 1, funct3: (word >> 12) & 7)
  raise 'wrong comparison' unless cond.get_output(:branch_taken) == expected
end
puts 'PASS  polling destinations and signed versus unsigned comparisons'
