wait_opcode = 0x10
code = ECHO.dup
code[8] = wait_opcode
polls = []
last_address = nil
run_board(code, ticks: 518, scans: [0x1c]) do |t, board, _memory|
  address = board.get_output(:ram_addr)
  polls << t if address == 0xc000 && last_address != address
  last_address = address
  if t < 370 && board.get_output(:opcode_debug) == 0x9d
    raise "poll loop exited before the stop bit at tick #{t}"
  end
  if [185, 283, 381, 479].include?(t)
    accumulator = board.get_output(:a_debug)
    negative = board.get_output(:p_debug)[7]
    raise 'flag source' unless negative == accumulator[7]
    raise 'load result' unless accumulator == (t == 479 ? 0xc1 : 0)
  end
  raise 'missing store' if t == 518 && board.get_output(:opcode_debug) != 0x9d
end
raise 'poll addresses' unless polls == [171, 269, 367, 465]
puts "PASS keyboard reads at #{polls.inspect}, first accepted byte $C1"
