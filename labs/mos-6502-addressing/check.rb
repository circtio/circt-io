code = CHECKSUM.dup
code[14] = 0xff
board, cpu = load_board(code)
edges = capture(board, cpu)
reads = edges.values_at(23, 40, 57, 74).map { |e| e.values_at(:x, :addr, :byte) }
reads.each { |row| puts 'X=%d  R $%04X = $%02X' % row }
addresses = [0x0303, 0x0302, 0x0301, 0x0300]
expected = [4, 3, 2, 1].zip(addresses, BUFFER.reverse)
raise "indexed read mismatch #{reads.inspect}" unless reads == expected

# LDX #4, LDA $FF,X. An eight-bit address wraps to $03.
board, cpu = load_board([0xa2, 4, 0xb5, 0xff])
board.write_mem(3, 0x39)
read = capture(board, cpu, 8)[8]
raise 'zero page did not wrap' unless read.values_at(:addr, :a) == [3, 0x39]

# Both forms read the same pointer. Which side of the lookup adds four?
[
  [[0xa2, 4, 0xa1, 0xfb], 0x0300, 0x02], # LDX #4, LDA ($FB,X)
  [[0xa0, 4, 0xb1, 0xff], 0x0304, 0xa1]  # LDY #4, LDA ($FF),Y
].each do |program, address, value|
  board, cpu = load_board(program)
  board.write_mem(0xff, 0)
  board.write_mem(0, 3)
  board.write_mem(0x0304, 0xa1)
  edges = capture(board, cpu, 10)
  path = edges.values_at(8, 9, 10).map { |e| e[:addr] }
  raise 'wrong pointer read' unless path == [0xff, 0, address] && board.a == value
end
puts 'PASS absolute indexed, zero page, indexed indirect and indirect indexed reads'
