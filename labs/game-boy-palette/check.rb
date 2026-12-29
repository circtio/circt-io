# Shorten startup. Use a zero-filled tile so every pixel selects BGP bits 1:0.
# Run the real poll and store, then enable scanout and halt.
boot = BOOT[11, 4] + POLL.first(14) + BOOT[15, 4] + [0x76]
board = reset_board(boot, joystick: 0xfe)
pixels = {}
(1..205).each do |dot|
  board_dot(board, boot)
  if dot == 60
    raise 'button test failed' unless read_pins(board, :debug_acc, :debug_f) == [0, 0xa0]
  end
  if read_pins(board, :lcd_ce, :lcd_clkena) == [1, 1]
    pixels[dot] = board.get_output(:lcd_data_gb)
  end
end
raise 'LCD enable timing' unless pixels.keys == (198..205).to_a
raise 'wrong background shade' unless pixels.values == [0] * 8
raise 'CPU still executing' unless board.get_output(:debug_halt_n).zero?
puts 'PASS · a real P1 read changed the first eight pixels while the CPU halted.'
