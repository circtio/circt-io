require 'circt/examples/gameboy'

board = CIRCT::Examples::GameBoy::Gameboy.new
board.cache_combinational_behavior!(static_expressions: true)
board.set_input(:speedup, 1)
board.set_input(:joystick, 0xff)

boot = [
  0x3e, 1, 0xe0, 0x4d, # Request a speed switch
  0xf0, 0x4d,          # Read KEY1 on a monochrome board
  0x10, 0,             # STOP and its padding byte
  0x3e, 0x5a, 0x76     # LD A,$5A then HALT
]
dot = lambda do
  addr = board.get_output(:boot_rom_addr)
  board.set_input(:boot_rom_do, boot.fetch(addr, 0))
  [0, 1].each do |level|
    board.set_input(:clk_sys, level)
    board.propagate
  end
end

board.set_input(:reset, 1)
dot.call
board.set_input(:reset, 0)
40.times { dot.call }

128.times do
  raise 'clock enabled' unless board.get_output(:debug_clken).zero?
  raise 'PC moved' unless board.get_output(:debug_pc) == 8
  dot.call
end

board.set_input(:joystick, 0xfe)
8.times { dot.call }
pc = board.get_output(:debug_pc)
acc = board.get_output(:debug_acc)
raise 'failed to wake' unless [pc, acc] == [10, 0x5a]
puts format('Right woke the SM83. PC = $%04X, A = $%02X', pc, acc)
