# Read all four rows, including the one that distinguishes OR from XOR.
gates = [CIRCT::HDL::AndGate.new, CIRCT::HDL::OrGate.new, CIRCT::HDL::XorGate.new]
truth = [[0, 0, 0], [0, 1, 1], [0, 1, 1], [1, 1, 0]]
[0, 1].product([0, 1]).each_with_index do |(a, b), i|
  outputs = gates.map do |gate|
    drive(gate, a0: a, a1: b)
    gate.get_output(:y)
  end
  check("gate row #{a}#{b}", outputs, truth.fetch(i))
end

board = boot
# Clock, decoded length, sequential request, PC write enable.
expected = { 2 => [2, 0, 0], 3 => [2, 1, 1], 6 => [1, 1, 1], 9 => [1, 0, 0] }
1.upto(9) do |tick|
  board.clock_cycle
  next unless expected.key?(tick)

  row = %i[dec_instr_length ctrl_pc_inc_en pc_update_en].map { |pin| wire(board, pin) }
  check("PC control at clock #{tick}", row, expected.fetch(tick))
end

# Hold the controller in DECODE. Changing inputs here takes no new clock.
ctrl = CIRCT::Examples::CPU8::ControlUnit.new
drive(ctrl, clk: 0, rst: 1)
drive(ctrl, clk: 1)
2.times do
  drive(ctrl, clk: 0, rst: 0)
  drive(ctrl, clk: 1)
end
check('controller state', ctrl.get_output(:state), 2)
[[2, 0, 0], [1, 0, 1], [1, 1, 0]].each do |length, halt, inc|
  drive(ctrl, instr_length: length, is_halt: halt)
  check("length #{length}, halt #{halt}", ctrl.get_output(:pc_inc_en), inc)
end

# Insert a short jump at $0001. It skips the byte at $0002 to reach HLT.
jump = boot(program.take(3) + [0xb3, 0x00, 0xf0])
10.times { jump.clock_cycle }
requests = %i[ctrl_pc_inc_en ctrl_pc_load_en pc_update_en].map { |pin| wire(jump, pin) }
check('jump requests', requests, [0, 1, 1])
check('jump target', wire(jump, :pc_next), 3)
jump.clock_cycle
check('PC after jump', jump.pc, 3)
2.times { jump.clock_cycle }
check('halt after jump', jump.halted, true)
puts 'PASS gate truth tables, PC controls, isolated decode and explicit jump'
