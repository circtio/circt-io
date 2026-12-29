code = CHECKSUM.dup
code[17] = 0xd0
board, cpu = load_board(code)
edges = capture(board, cpu, 83)
destinations = edges.values.filter_map do |e|
  e[:addr] if e[:sync] == 1 && [0x800c, 0x8013].include?(e[:addr])
end
raise "unexpected loop path #{destinations.inspect}" unless destinations == [0x800c] * 4 + [0x8013]
[26, 43, 60, 77].each_with_index do |clock, i|
  x = 3 - i
  e = edges.fetch(clock)
  z = (e[:p] >> 1) & 1
  puts '%2d  X=%d  Z=%d' % [clock, e[:x], z]
  raise 'DEX did not set Z from X' unless [e[:x], z] == [x, x.zero? ? 1 : 0]
end

# Give ADC a zero result on iteration two. DEX must still keep the loop going.
board, cpu = load_board(code, bytes: [2, 0x7f, 0x7f, 0x81])
edges = capture(board, cpu, 50)
raise 'missing zero sum' unless edges[40][:a].zero? && (edges[40][:p] & 2) == 2
raise 'DEX did not clear Z' unless edges[43][:x] == 2 && (edges[43][:p] & 2).zero?
raise 'loop ended early' unless edges[50].values_at(:sync, :addr) == [1, 0x800c]
puts 'PASS three taken branches and one fall-through, including a zero accumulator'
