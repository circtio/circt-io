require 'circt/examples/mos6502'
require 'circt/test'

ir = CIRCT::Examples::MOS6502::InstructionRegister.new('ir')
rows = [
  # data  reset  op  lo  hi  expected opcode, operand
  [0x00,    1,   0,  0,  0,     0x00,   0x0000],
  [0x6c,    0,   1,  0,  0,     0x6c,   0x0000],
  [0xff,    0,   0,  0,  0,     0x6c,   0x0000],
  [0xff,    0,   0,  1,  0,     0x6c,   0x00ff],
  [0x12,    0,   0,  0,  1,     0x6c,   0x12ff],
  [0x56,    0,   0,  0,  0,     0x6c,   0x12ff]
]

vectors = rows.flat_map do |data, rst, op, lo, hi, opcode, operand|
  pins = { data_in: data, rst: rst, load_opcode: op,
           load_operand_lo: lo, load_operand_hi: hi }
  [
    { inputs: pins.merge(clk: 0), outputs: {} },
    { inputs: pins.merge(clk: 1), commit: true,
      outputs: { opcode: opcode, operand: operand } }
  ]
end
CIRCT::Test.check(ir, vectors)
puts format('opcode $%02X, operand $%04X',
            ir.get_output(:opcode), ir.get_output(:operand))
