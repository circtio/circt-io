require 'circt/examples/riscv'

pipe = CIRCT::Examples::RISCV::Pipeline
asm = CIRCT::Examples::RISCV::Assembler
forward = pipe::ForwardingUnit.new
hazard = pipe::HazardUnit.new
decode = pipe::IF_ID_Reg.new

def drive(chip, **pins)
  pins.each { |name, value| chip.set_input(name, value) }
  chip.propagate
end

# A younger x1 write in MEM wins. With it disabled, WB wins.
drive(forward, ex_rs1_addr: 1, mem_rd_addr: 1, mem_reg_write: 1,
      wb_rd_addr: 1, wb_reg_write: 1)
raise 'bad priority' unless forward.get_output(:forward_a) == 1
drive(forward, mem_reg_write: 0)
raise 'lost WB' unless forward.get_output(:forward_a) == 2
drive(forward, ex_rs1_addr: 0, wb_rd_addr: 0)
raise 'bypassed x0' unless forward.get_output(:forward_a).zero?

# Clock a consumer into IF/ID, then offer a new instruction.
consumer = asm.addi(2, 1, 8)
drive(decode, clk: 0, inst_in: consumer)
drive(decode, clk: 1)
source = (decode.get_output(:inst_out) >> 15) & 31
drive(hazard, id_rs1_addr: source, ex_mem_read: 1, ex_rd_addr: 1)

[0, 1].each do |redirect|
  drive(hazard, branch_taken: redirect)
  stall = hazard.get_output(:stall)
  flush = hazard.get_output(:flush_if_id)
  raise 'missing EX bubble' unless hazard.get_output(:flush_id_ex) == 1
  drive(decode, clk: 0, inst_in: asm.nop, stall: stall, flush: flush)
  drive(decode, clk: 1)
  actual = decode.get_output(:inst_out)
  expected = redirect.zero? ? consumer : 0
  raise 'wrong instruction in decode' unless actual == expected
  puts format('stall=%d flush=%d IF/ID=0x%08x', stall, flush, actual)
end
