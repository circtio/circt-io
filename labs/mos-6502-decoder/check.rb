call = CHECKSUM.dup
call[0] = 0x20
board, cpu = load_board(call)
edges = capture(board, cpu, 7)
pushes = edges.values.filter_map { |e| e.values_at(:addr, :byte, :sp) if e[:rw] == 0 }
raise "missing call frame #{pushes.inspect}" unless pushes == [[0x01fd, 0x80, 0xfc], [0x01fc, 2, 0xfb]]
raise 'bad call target' unless board.pc == 0x8008 && cpu.get_output(:sync) == 1

# Keep both operand bytes and replace JSR with an absolute JMP.
jump = call.dup
jump[0] = 0x4c
board, cpu = load_board(jump)
edges = capture(board, cpu, 5)
raise 'JMP wrote the stack' unless edges.values.all? { |e| e[:rw] == 1 } && board.sp == 0xfd
raise 'bad jump target' unless board.pc == 0x8008 && cpu.get_output(:sync) == 1

# LDX #0, TXS, JSR $8008, two padding bytes, RTS
board, cpu = load_board([0xa2, 0, 0x9a, 0x20, 8, 0x80, 0, 0, 0x60])
edges = capture(board, cpu, 18)
addresses = edges.values_at(12, 13, 17, 18).map { |e| e[:addr] }
raise 'stack escaped page one' unless addresses == [0x0100, 0x01ff, 0x01ff, 0x0100]
raise 'return across stack wrap failed' unless [board.pc, board.sp] == [0x8006, 0]
puts 'PASS JSR and JMP reach $8008 with different stack effects. SP wraps within page one.'
