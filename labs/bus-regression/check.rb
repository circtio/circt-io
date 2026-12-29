# Record every write, including writes that leave RAM unchanged.
def capture(bytes, entry:, limit:)
  board = boot(bytes, entry: entry)
  writes = []
  opcodes = {}
  0.upto(limit) do |tick|
    if board.cpu.get_output(:mem_write_en) == 1
      writes << [tick, board.cpu.get_output(:mem_addr), board.cpu.get_output(:mem_data_out)]
    end
    opcodes[tick] = wire(board, :instruction_reg) if board.state == 2
    return [board, tick, opcodes, writes] if board.halted

    board.clock_cycle if tick < limit
  end
  raise "no halt in #{limit} clocks"
end

image = program(destination: 0x0e)
[0xfffe, 0xfffd].each do |entry|
  board, ticks, decoded, writes = capture(image, entry: entry, limit: 10)
  check('decode at clock 6', decoded[6], 0x2e)
  check('instruction sequence', decoded, { 2 => 0xa0, 6 => 0x2e, 9 => 0xf0 })
  check('all direct writes', writes, [[7, 0x0e, 0x2a]])
  check('result and neighbor', [board.read_memory(14), board.read_memory(13)], [42, 0])
  check('stopped PC', board.pc, entry == 0xfffe ? 1 : 0)
  check('halt clock', ticks, 10)
end

board, ticks, decoded, writes = capture(DISPLAY, entry: 0, limit: 28)
check('display opcodes', decoded.values, [0xa0, 0x2e, 0xa0, 0x2f, 0xa0, 0x20, 0xf0])
check('all display writes', writes, [[7, 14, 8], [14, 15, 0], [25, 0x0800, 0x23]])
check('top left', board.read_memory(0x0800), '#'.ord)
check('display stop', [board.pc, ticks], [11, 28])
writes.each { |tick, addr, byte| puts format('clock %2d  $%04X <- $%02X', tick, addr, byte) }
puts 'PASS two placements and the complete display program'
