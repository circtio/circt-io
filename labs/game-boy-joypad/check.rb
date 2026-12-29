# Select directions and read P1, then read IF and execute STOP.
boot = POLL.first(6) + [0xf0, 0x0f, 0x10, 0, 0x3e, 0x5a, 0x76]
board = reset_board(boot)
advance = lambda do |dots, joystick|
  board.set_input(:joystick, joystick)
  dots.times { board_dot(board, boot) }
end

advance.call(23, 0xff)
advance.call(9, 0xfe)  # Right
raise 'wrong P1 byte' unless board.get_output(:debug_acc) == 0xee
advance.call(12, 0xff) # Release before reading IF.
raise 'joypad request lost' unless board.get_output(:debug_acc) == 0xf0

advance.call(8, 0xff)
advance.call(8, 0xef)  # A is on the other row.
stopped = read_pins(board, :debug_pc, :debug_clken)
raise 'unexpected wake' unless stopped == [10, 0]
advance.call(8, 0xfe)
resumed = read_pins(board, :debug_pc, :debug_clken, :debug_acc)
raise 'failed to resume' unless resumed == [12, 1, 0x5a]
puts 'PASS · Right latched IF bit 4 and restarted the stopped clock. A did neither.'
