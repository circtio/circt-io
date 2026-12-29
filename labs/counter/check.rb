# Present the inputs at low clock, then sample Q after one rising edge.
def rise(pc, **pins)
  drive(pc, clk: 0, **pins)
  drive(pc, clk: 1)
  pc.get_output(:q)
end

pc = CIRCT::HDL::ProgramCounter.new('pc', width: 16)
check('reset', rise(pc, rst: 1, en: 0, load: 0), 0)
check('load wins', rise(pc, rst: 0, load: 1, en: 1, d: 0xfffe, inc: 2), 0xfffe)
check('hold', rise(pc, load: 0, en: 0, d: 0x1234), 0xfffe)
check('increment by two', rise(pc, en: 1, inc: 2), 0)
check('zero increment selects one', rise(pc, inc: 0), 1)
check('reset wins', rise(pc, rst: 1, load: 1, d: 0x4567), 0)

# Compare a proposed address on one clock with Q on the following clock.
board = boot
3.times { board.clock_cycle }
[[0xfffe, 0, 1], [0, 0, 0], [0, 0, 0], [0, 1, 1]].each_with_index do |row, i|
  before = board.pc
  candidate = wire(board, :pc_next)
  load = wire(board, :pc_update_en)
  check("PC inputs at clock #{i + 3}", [before, candidate, load], row)
  board.clock_cycle
  check("PC after clock #{i + 4}", board.pc, load == 1 ? candidate : before)
end
puts 'PASS PC control priority, wrap, hold and both CPU8 updates'
