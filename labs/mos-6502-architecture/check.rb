# Change the store operand without touching the sum routine.
code = CHECKSUM.dup
code[4] = 0x20
board, cpu = load_board(code)
edges = capture(board, cpu)

writes = edges.filter_map do |clock, e|
  [clock, e[:addr], e[:byte]] if e[:rw] == 0
end
sum = BUFFER.sum & 0xff
expected = [[5, 0x01fd, 0x80], [6, 0x01fc, 2], [90, 0x0020, sum]]
writes.each { |clock, address, byte| puts '%2d  W $%04X = $%02X' % [clock, address, byte] }
raise "unexpected bus writes #{writes.inspect}" unless writes == expected
raise 'RAM did not retain the result' unless board.read_mem(0x20) == sum
raise 'fetch count changed' unless edges.values.count { |e| e[:sync] == 1 } == 22
raise 'wrong dispatch boundary' unless cpu.get_output(:sync) == 1 && board.pc == 0x7856 && !board.halted?
puts 'PASS 97 clocks, 22 opcode fetches, 3 writes and a checksum of $%02X' % sum
