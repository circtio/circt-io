require 'circt/examples/mos6502'
require 'circt/test'

mos = CIRCT::Examples::MOS6502
calc = mos::IndirectAddressCalc.new('address')
# Check both sides of every page boundary.
vectors = (0..255).flat_map do |page|
  [0xfe, 0xff].map do |offset|
    base = page << 8
    { inputs: { mode: 9, operand_hi: page,
                operand_lo: offset, x_reg: 0 },
      outputs: { ptr_addr_lo: base + offset,
                 ptr_addr_hi: base + ((offset + 1) & 0xff) } }
  end
end
CIRCT::Test.check(calc, vectors)

# Now wire up the whole CPU and watch its external bus.
core = mos::CPU.new('cpu')
core.cache_combinational_behavior!(static_expressions: true)
board = mos::Harness.new(nil, cpu: core)
board.load_program([0x6c, 0xff, 0x12], 0x8000)
board.write_mem(0x12ff, 0x56)
board.write_mem(0x1200, 0x78)
board.write_mem(0x1300, 0x9a)

addresses = Array.new(7) do
  raise 'unexpected store' unless core.get_output(:rw) == 1
  address = core.get_output(:addr)
  board.clock_cycle
  address
end
expected = [0x8000, 0x8001, 0x8001, 0x8002,
            0x12ff, 0x1200, 0x8003]
raise 'wrong bus sequence' unless addresses == expected
raise 'missing next fetch' unless core.get_output(:sync) == 1
raise 'wrong target' unless board.pc == 0x7856
puts format('512 address pairs passed. PC = $%04X', board.pc)
