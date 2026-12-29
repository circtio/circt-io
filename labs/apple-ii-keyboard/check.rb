keyboard = Apple::Keyboard.new('keyboard')
{ reset: 1, ps2_clk: 1, ps2_data: 1, read: 0 }.each { |k, v| keyboard.set_input(k, v) }
4.times { pulse_chip(keyboard) }
keyboard.set_input(:reset, 0)

def transmit(keyboard, bits)
  bits.each do |bit|
    keyboard.set_input(:ps2_data, bit)
    [1, 0, 1].each do |level|
      keyboard.set_input(:ps2_clk, level)
      DWELL.times { pulse_chip(keyboard) }
    end
  end
  keyboard.get_output(:k)
end

def acknowledge(keyboard)
  keyboard.set_input(:read, 1)
  pulse_chip(keyboard)
  keyboard.set_input(:read, 0)
  keyboard.get_output(:k)
end

key_scan = 0x1c
bits = frame(key_scan)
raise 'early data' unless transmit(keyboard, bits.first(10)) == 0
raise 'expected pending A' unless transmit(keyboard, bits.last(1)) == 0xc1
raise 'acknowledgement' unless acknowledge(keyboard) == 0x41

# The receiver counts edges but does not reject a bad parity bit.
corrupt = frame(0x32)
corrupt[9] ^= 1
raise 'unexpected parity check' unless transmit(keyboard, corrupt) == 0xc2
acknowledge(keyboard)

# Left Shift changes the digit 2 to @. F0 12 releases Left Shift.
transmit(keyboard, frame(0x12))
raise 'shifted digit' unless transmit(keyboard, frame(0x1e)) == 0xc0
acknowledge(keyboard)
[0xf0, 0x12].each { |scan| transmit(keyboard, frame(scan)) }
raise 'modifier not released' unless transmit(keyboard, frame(0x1e)) == 0xb2
puts 'PASS keyboard A, acknowledgement, unchecked parity, Shift+2 and release'
