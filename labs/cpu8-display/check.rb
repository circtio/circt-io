[[10, 10, 0x0b2a], [0, 0, 0x0800], [3, 15, 0x08ff],
 [3, 16, 0x0900], [23, 79, 0x0f7f]].each do |row, column, address|
  board = boot(checksum(cell: row * 80 + column))
  events = []
  trace(board, 48) do |clock|
    next unless clock >= 46
    events << [pin(board, :mem_read_en), pin(board, :mem_write_en), pin(board, :mem_addr)]
  end
  puts format('(%d, %d) writes to $%04X', row, column, events.last.last)
  expected = [[1, 0, 0x0e], [1, 0, 0x0f], [0, 1, address]]
  raise "indirect write #{events.inspect}" unless events == expected && pin(board, :mem_data_out) == 'Y'.ord
  raise 'early write' unless board.read_memory(address).zero?
  board.clock_cycle
  raise 'missing glyph' unless board.read_memory(address) == 'Y'.ord
  raise 'adjacent RAM changed' unless [address - 1, address + 1].all? { |a| board.read_memory(a).zero? }
end

# Replace HLT with LDA [$0E,$0F], HLT. Change RAM after STA so that
# an unchanged accumulator would fail the readback check.
code = checksum
code[-1, 1] = [0x10, 0x0e, 0x0f, 0xf0]
board = boot(code)
trace(board, 59) do |clock|
  case clock
  when 49 then board.write_memory(0x0b2a, '!'.ord)
  when 55
    raise 'indirect read' unless [board.state, pin(board, :mem_addr), pin(board, :mem_read_en)] == [13, 0x0b2a, 1]
  when 56
    raise 'load latch' unless [board.acc, wire(board, :mem_data_latched)] == ['Y'.ord, '!'.ord]
  end
end
raise 'load writeback' unless board.halted && board.acc == '!'.ord
puts 'PASS five cell addresses and independent indirect load readback'
