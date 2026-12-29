# Stop CPU state changes while the board clock keeps running.
board = initialize_board
memory = Array.new(65_536, 0)
memory[0xfffc, 2] = [0, 2]
memory[ENTRY, ECHO.length] = ECHO
RESET_TICKS.times { tick_board(board, memory) }
board.set_input(:pause, 1)
board.set_input(:reset, 0)
addresses = []
clocks = []
84.times do
  tick_board(board, memory)
  addresses << board.get_output(:ram_addr)
  clocks << board.get_output(:clk_2m)
  raise 'CPU advanced during pause' unless board.get_output(:pc_debug).zero?
  raise 'unexpected write' unless board.get_output(:ram_we).zero?
end
raise 'stopped clock' unless clocks.uniq.sort == [0, 1]
raise 'missing scan addresses' unless addresses.uniq.length > 2 && addresses.include?(0xfffc)

board.set_input(:pause, 0)
84.times { tick_board(board, memory) }
raise 'CPU did not resume' unless board.get_output(:opcode_debug) == ECHO.first
puts "PASS paused CPU, #{addresses.uniq.length} distinct addresses, resumed BIT"
