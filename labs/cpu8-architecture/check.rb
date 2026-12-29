board = boot
raise 'missing program' unless board.read_memory(0x0020) == 0xa0
raise 'unexpected reset state' unless [board.state, board.acc, board.sp] == [0, 0, 0xff]

writes = []
trace(board, 60) do |clock|
  address = pin(board, :mem_addr)
  read = pin(board, :mem_read_en)
  write = pin(board, :mem_write_en)
  raise "bus conflict at #{clock}" if read == 1 && write == 1
  if clock == 1
    raise 'first fetch address' unless read == 1 && address == 0x0020
    puts format('Clock %d reads opcode $%02X at $%04X', clock, board.read_memory(address), address)
  end
  writes << address if write == 1
end

raise 'unexpected writes' unless writes == [0x0e, 0x0f, 0x0c, 0x0d, 0x0b2a]
raise 'missing halt' unless board.halted && board.pc == 0x003a
raise 'checksum or verdict' unless [board.read_memory(0x0d), board.read_memory(0x0b2a)] == [0, 'Y'.ord]
puts 'PASS first fetch at $0020, five writes, Y at $0B2A and HLT at $003A'
