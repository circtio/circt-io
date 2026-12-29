require 'circt/examples/apple2'

def pulse(keyboard)
  [0, 1].each do |level|
    keyboard.set_input(:clk_14m, level)
    keyboard.propagate
  end
end

def send_key(keyboard, scan)
  bits = 8.times.map { |i| scan[i] }
  parity = bits.sum.even? ? 1 : 0
  [0, *bits, parity, 1].each do |bit|
    keyboard.set_input(:ps2_data, bit)
    [1, 0, 1].each do |level|
      keyboard.set_input(:ps2_clk, level)
      5.times { pulse(keyboard) }
    end
  end
  20.times { pulse(keyboard) }
end

controller = CIRCT::Examples::Apple2::Keyboard
kbd = controller.new('kbd')
kbd.cache_combinational_behavior!(static_expressions: true)
kbd.set_input(:ps2_clk, 1)
kbd.set_input(:ps2_data, 1)
kbd.set_input(:read, 0)
kbd.set_input(:reset, 1)
pulse(kbd)
kbd.set_input(:reset, 0)

{ 0x1c => 'A', 0x32 => 'B', 0x1e => '2' }.each do |scan, char|
  send_key(kbd, scan)
  before = kbd.get_output(:k)
  kbd.set_input(:read, 1)
  pulse(kbd)
  kbd.set_input(:read, 0)
  after = kbd.get_output(:k)
  raise 'wrong key' unless before == (char.ord | 0x80)
  raise 'wrong strobe' unless after == char.ord
  puts format('%s  $%02X -> $%02X', char, before, after)
end
