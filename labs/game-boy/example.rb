require 'circt/examples/gameboy'

def replay(joystick)
  board = CIRCT::Examples::GameBoy::Gameboy.new
  board.cache_combinational_behavior!(static_expressions: true)
  board.set_input(:speedup, 1)
  board.set_input(:joystick, joystick)
  boot = [
    0xf0, 0x00,            # LDH A,($00) reads P1
    0xe0, 0x47,            # LDH ($47),A writes the palette
    0x3e, 0x91, 0xe0, 0x40, # Turn on the background
    0x76                   # HALT
  ]

  pixels = {}
  (0..141).each do |dot|
    board.set_input(:reset, dot.zero? ? 1 : 0)
    addr = board.get_output(:boot_rom_addr)
    board.set_input(:boot_rom_do, boot.fetch(addr, 0))
    [0, 1].each do |level|
      board.set_input(:clk_sys, level)
      board.propagate
    end
    if board.get_output(:lcd_ce) == 1 && board.get_output(:lcd_clkena) == 1
      pixels[dot] = board.get_output(:lcd_data_gb)
    end
  end
  pixels
end

idle = replay(0xff)
right = replay(0xfe)
raise 'timing changed' unless idle.keys == right.keys
changed = idle.keys.select { |dot| idle[dot] != right[dot] }
raise 'unexpected pixels' unless changed == (134..141).to_a
raise 'wrong shade' unless idle[134] == 3 && right[134] == 2
puts "First difference at dot #{changed.first}. Eight pixels changed."
