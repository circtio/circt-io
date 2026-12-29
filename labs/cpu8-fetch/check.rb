# Record the control outputs after each edge, before the harness services RAM.
def first_load(code)
  board = boot(code)
  board.write_memory(0x0b, 0x7c)
  rows = []
  trace(board, 9) do |clock|
    rows << [board.state, board.pc, board.acc, pin(board, :mem_addr),
             pin(board, :mem_read_en), pin(board, :mem_write_en), board.read_memory(0x0e)]
    puts format('%d  state=%02X PC=%04X ACC=%02X addr=%04X R=%d W=%d [$0E]=%02X', clock, *rows.last)
  end
  rows
end

immediate = first_load(checksum)
raise 'immediate path' unless immediate[4] == [6, 0x22, 0, 0x22, 0, 0, 0]
raise 'LDI writeback' unless immediate[5][2] == 0x0b
raise 'store request' unless immediate[7] == [7, 0x23, 0x0b, 0x0e, 0, 1, 0]
raise 'store commit' unless immediate[8].last == 0x0b

# Keep the operand byte and instruction length. LDA reads that address.
direct = first_load(checksum.tap { |code| code[0] = 0x11 })
raise 'direct read' unless direct[4] == [5, 0x22, 0, 0x0b, 1, 0, 0]
raise 'LDA writeback' unless direct[6][2] == 0x7c
raise 'delayed store' unless direct[8][5] == 1 && direct[9].last == 0x7c
puts 'PASS LDI commits $0B at clock 8, direct LDA commits $7C at clock 9'
