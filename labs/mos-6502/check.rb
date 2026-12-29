code = CHECKSUM.dup
code[6] = 0xff
board, cpu = load_board(code)
edges = capture(board, cpu)
pulls = edges.values_at(85, 86).map { |e| e.values_at(:addr, :byte, :sp) }
raise 'wrong return bytes' unless pulls == [[0x01fc, 2, 0xfc], [0x01fd, 0x80, 0xfd]]
raise 'RTS did not advance' unless edges[86][:pc] == 0x8003
raise 'lost store' unless edges[90].values_at(:rw, :addr, :byte) == [0, 0x20, 0x82]
reads = edges.values_at(95, 96).map { |e| e.values_at(:addr, :byte) }
raise "wrong pointer reads #{reads.inspect}" unless reads == [[0x12ff, 0x56], [0x1200, 0x78]]
raise 'wrong destination' unless board.pc == 0x7856 && cpu.get_output(:sync) == 1

# Vary the high byte at the wrapped address, then shift the pointer back.
[[0xff, 0x4256], [0xfe, 0x5634]].each do |low, target|
  code[6] = low
  board, cpu = load_board(code)
  board.write_mem(0x1200, 0x42)
  capture(board, cpu)
  raise 'target mismatch' unless board.pc == target && board.read_mem(0x20) == 0x82
end

# INC $20 reads, modifies and writes a byte while leaving A unchanged.
board, cpu = load_board([0xe6, 0x20])
board.write_mem(0x20, 0x7f)
edges = capture(board, cpu, 6)
transfer = edges.values_at(4, 6).map { |e| e.values_at(:rw, :addr, :byte) }
raise 'bad read-modify-write' unless transfer == [[1, 0x20, 0x7f], [0, 0x20, 0x80]] && board.a == 0
puts 'PASS restored PC, zero-page store, indirect targets and read-modify-write'
