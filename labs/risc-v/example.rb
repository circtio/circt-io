require 'circt/examples/riscv'

# A slice of the single-cycle core for 32-bit branches only.
class BranchPC < CIRCT::Component
  include CIRCT::DSL::Behavior

  input :pc, width: 32
  input :inst, width: 32
  input :left, width: 32
  input :right, width: 32
  output :next_pc, width: 32
  wire :offset, width: 32
  wire :condition, width: 3
  wire :taken

  instance :imm, CIRCT::Examples::RISCV::ImmGen
  instance :cmp, CIRCT::Examples::RISCV::BranchCond
  port :inst => [:imm, :inst]
  port [:imm, :imm] => :offset
  port :left => [:cmp, :rs1_data]
  port :right => [:cmp, :rs2_data]
  port :condition => [:cmp, :funct3]
  port [:cmp, :branch_taken] => :taken

  behavior do
    condition <= inst[14..12]
    next_pc <= mux(taken, pc + offset, pc + lit(4, width: 32))
  end
end

asm = CIRCT::Examples::RISCV::Assembler
branch = BranchPC.new
branch.set_input(:pc, 0x8000_000c)
branch.set_input(:left, 0xffff_ffff)
branch.set_input(:right, 1)
signed = asm.blt(10, 11, 8)
unsigned = asm.bltu(10, 11, 8)
raise 'wrong edit' unless (signed ^ unsigned) == 1 << 13

[[signed, 0x8000_0014], [unsigned, 0x8000_0010]].each do |word, expected|
  branch.set_input(:inst, word)
  branch.propagate
  actual = branch.get_output(:next_pc)
  raise 'wrong PC' unless actual == expected
  puts format('0x%08x selects 0x%08x', word, actual)
end
