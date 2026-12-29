# Make IF pending in software to exercise the vector without a 66,107-dot wait.
boot = BOOT.dup
boot[0, 7] = [0x3e, 1, 0xe0, 0x0f, 0xc3, 0xfc, 0] # IF = 1 and JP $00FC
cart = Array.new(0x8000, 0)
cart[0x40, VBLANK.length] = VBLANK
cart[0x100, INTERRUPTS.length] = INTERRUPTS
board = reset_board(boot, joystick: 0xfe)
checks = {
  115 => [0x010d, 0xfffe, 1],    # EI has been followed by NOP
  135 => [0x0040, 0xfffc, 1],    # stack frame allocated
  151 => [0x0043, 0xfffc, 0xee], # sample P1
  207 => [0x010d, 0xfffe, 0xe4], # RETI restored the PC before HALT
  212 => [0x010e, 0xfffe, 0xe4]  # HALT retired
}
(1..212).each do |dot|
  board_dot(board, boot, cart)
  next unless checks.key?(dot)

  state = read_pins(board, :debug_pc, :debug_sp, :debug_acc)
  raise "interrupt sequence at dot #{dot}" unless state == checks.fetch(dot)
end
raise 'unexpected wake after RETI' unless board.get_output(:debug_halt_n).zero?
puts 'PASS · handled the pending interrupt, restored the stack and entered HALT.'
