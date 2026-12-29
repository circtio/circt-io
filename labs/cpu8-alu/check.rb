# Carry and overflow are outputs of the ALU instance inside this CPU.
cases = [
  # data, check, sum, carry, overflow, Z
  [0xfd, 3, 0x00, 1, 0, 1],
  [0x00, 0, 0x00, 0, 0, 1],
  [0x7f, 1, 0x80, 0, 1, 0],
  [0x80, 0x80, 0x00, 1, 1, 1],
  [0x05, 3, 0x08, 0, 0, 0]
]

cases.each do |data, check_byte, sum, carry, overflow, zero|
  board = boot(checksum(data: data, check_byte: check_byte))
  alu = board.cpu.instance_variable_get(:@alu)
  trace(board, 29)
  operands = [board.acc, wire(board, :mem_data_latched)]
  raise 'ADD operands' unless operands == [check_byte, data]
  raise 'ACC disabled' unless wire(board, :ctrl_acc_load_en) == 1

  measured = [:result, :cout, :overflow].map { |name| alu.get_output(name) }
  raise "ADD result #{measured.inspect}" unless measured == [sum, carry, overflow]
  board.clock_cycle
  raise 'registered result' unless [board.acc, board.zero_flag_value] == [sum, zero]
  puts format('$%02X + $%02X → $%02X  C=%d V=%d Z=%d', check_byte, data, *measured, board.zero_flag_value)
end

[[0x42, 1], [0x43, 0]].each do |operand, expected_z|
  board = boot([0xa0, 0x42, 0xf3, 0x0c, 0xf0]) # LDI $42, CMP $0C, HLT
  board.write_memory(0x0c, operand)
  trace(board, 9)
  enables = [wire(board, :ctrl_acc_load_en), wire(board, :ctrl_zero_flag_load_en)]
  raise 'CMP enables' unless enables == [0, 1]
  board.clock_cycle
  raise 'CMP writeback' unless [board.acc, board.zero_flag_value] == [0x42, expected_z]
end
puts 'PASS five additions and two compares that update Z without changing ACC'
