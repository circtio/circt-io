base_low = 0x00
code = ECHO.dup
code[11] = base_low
writes = []
memory = run_board(code, ticks: 575, scans: [0x1c]) do |t, board, _memory|
  next if board.get_output(:ram_we).zero?

  address = board.get_output(:ram_addr)
  data = board.get_output(:d)
  raise 'wrong column index' unless board.get_output(:x_debug) == 39
  raise 'store data' unless data == 0xc1 && data == board.get_output(:a_debug)
  raise format('store address $%04X', address) unless address == 0x0427
  writes << t
end
raise 'write window' unless writes == (564..568).to_a
raise 'RAM contents' unless memory[0x0426, 3] == [0, 0xc1, 0]

# A low-byte carry makes the preparatory address visibly different.
carry = ECHO.dup
carry[11] = 0xf0
windows = []
memory = run_board(carry, ticks: 570, scans: [0x1c]) do |t, board, _|
  next unless t == 549 || t == 564

  windows << [board.get_output(:ram_addr), board.get_output(:ram_we)]
end
raise 'page correction' unless windows == [[0x0417, 0], [0x0517, 1]]
raise 'provisional address was written' unless memory[0x0417] == 0 && memory[0x0517] == 0xc1
puts "PASS one write to $0427, enable high during ticks #{writes.first}–#{writes.last}"
