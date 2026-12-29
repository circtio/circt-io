ack_low = 0x10
code = ECHO.dup
code[14] = ack_low
writes = []
acknowledgements = []
previous_we = previous_read = 0
memory = run_board(code, ticks: 1510) do |t, board, _memory|
  we = board.get_output(:ram_we)
  read = board.get_output(:read_key)
  if we == 1 && previous_we == 0
    writes << [t, board.get_output(:ram_addr), board.get_output(:d)]
    if writes.size == 2 && writes.last != [1419, 0x0400, 0xc2]
      raise "duplicate or misplaced key at tick #{t}"
    end
  end
  acknowledgements << t if read == 1 && previous_read == 0
  previous_we = we
  previous_read = read
end
raise 'missing acknowledgement' unless acknowledgements == [613, 1468]
raise 'store order' unless writes == [[564, 0x0427, 0xc1], [1419, 0x0400, 0xc2]]
raise 'cursor position' unless memory[0x0400, 2] == [0xc2, 0] && memory[0x0427] == 0xc1
puts "PASS two stores, acknowledgement edges at #{acknowledgements.inspect}"
