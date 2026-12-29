code = CHECKSUM.dup
code[12] = 0x18
board, cpu = load_board(code)
edges = capture(board, cpu)
{
  23 => [0x81, 0xa4],
  40 => [0x01, 0x65],
  51 => [0x01, 0x64],
  57 => [0x80, 0xe4],
  74 => [0x82, 0xa4]
}.each do |clock, expected|
  actual = edges.fetch(clock).values_at(:a, :p)
  puts '%2d  A=$%02X  P=$%02X' % [clock, *actual]
  raise "status mismatch at clock #{clock}" unless actual == expected
end
raise 'wrong low byte' unless board.read_mem(0x20) == (BUFFER.sum & 0xff)

# Compare the model's binary and packed decimal paths using valid digits.
# CLD or SED, then CLC, LDA #$45, ADC #$55.
[[0xd8, 0x9a, 0], [0xf8, 0x00, 1]].each do |mode, sum, carry|
  board, cpu = load_board([mode, 0x18, 0xa9, 0x45, 0x69, 0x55])
  capture(board, cpu, 14)
  raise 'mode mismatch' unless [board.a, board.p & 1] == [sum, carry]
end
puts 'PASS independent byte additions and the decimal-mode control case'
