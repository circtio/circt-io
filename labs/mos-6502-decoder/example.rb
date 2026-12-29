require 'circt/examples/mos6502'
require 'circt/test'

class JumpDecoder < CIRCT::Component
  include CIRCT::DSL::Behavior

  input :opcode, width: 8
  output :addr_mode, width: 4
  output :cycles_base, width: 3

  behavior do
    modes = { 0x4c => 6, 0x6c => 9 }
    costs = { 0x4c => 3, 0x6c => 5 }
    addr_mode <= case_select(opcode, modes, default: 0)
    cycles_base <= case_select(opcode, costs, default: 0)
  end
end

vectors = [
  { inputs: { opcode: 0x4c },
    outputs: { addr_mode: 6, cycles_base: 3 } },
  { inputs: { opcode: 0x6c },
    outputs: { addr_mode: 9, cycles_base: 5 } }
]
small = JumpDecoder.new('jumps')
CIRCT::Test.check(small, vectors)
# $6D has bit 5 set too. It must miss our two-entry table.
CIRCT::Test.check(small, [
  { inputs: { opcode: 0x6d },
    outputs: { addr_mode: 0, cycles_base: 0 } }
])

decoder = CIRCT::Examples::MOS6502::InstructionDecoder
vectors.each do |v|
  v[:outputs].merge!(instr_type: decoder::TYPE_JUMP, is_write: 0)
end
CIRCT::Test.check(decoder.new('all_opcodes'), vectors)
puts 'Both JMP entries match the full decoder.'
