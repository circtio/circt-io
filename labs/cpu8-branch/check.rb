# The two paths must separate at the PC input before either writes text.
[[0xfd, 1, 2, 0x35, 51, 'Y'], [5, 0, 0, 0x30, 56, 'N']].each do |data, z, source, target, clocks, verdict|
  board = boot(checksum(data: data))
  trace(board, 60) do |clock|
    if clock == 37
      selected = [board.zero_flag_value, wire(board, :dec_pc_src), wire(board, :pc_next)]
      raise "branch selection #{selected.inspect}" unless selected == [z, source, target]
    end
    raise 'PC load' if clock == 38 && board.pc != target
    raise 'halt timing' if board.halted != (clock == clocks)
  end
  raise 'wrong verdict' unless board.halted && board.read_memory(0x0b2a) == verdict.ord
  puts format('Z=%d selects $%04X, %s in %d clocks', z, target, verdict, clocks)
end

# CALL $40 from two pages. Place a halt at both possible return addresses.
[0x0020, 0x0120].each do |origin|
  board = boot([0xc0, 0x40, 0xf0], entry: origin)
  board.load_program([0xa0, 0x42, 0xd0], 0x40) # LDI $42, RET
  board.write_memory(0x22, 0xf0)
  trace(board, 16) do |clock|
    case clock
    when 4
      raise 'stack push' unless [pin(board, :mem_write_en), pin(board, :mem_addr), pin(board, :mem_data_out)] == [1, 0xff, 0x22]
    when 12
      raise 'stack pop' unless [board.sp, pin(board, :mem_read_en), pin(board, :mem_addr)] == [0xfe, 1, 0xff]
    end
  end
  raise 'return address' unless board.halted && [board.pc, board.sp, board.acc] == [0x22, 0xff, 0x42]
  puts format('CALL from $%04X returns to $%04X', origin, board.pc)
end

empty = boot([0xd0])
trace(empty, 3)
raise 'empty RET' unless empty.halted && empty.sp == 0xff
puts 'PASS both branch paths, eight-bit return addresses and empty-stack halt'
