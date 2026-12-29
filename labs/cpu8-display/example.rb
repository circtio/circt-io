require 'circt/examples/cpu8'

def draw(row, column, char)
  raise 'outside the screen' unless (0...24).cover?(row) &&
                                    (0...80).cover?(column)
  target = 0x0800 + 80 * row + column
  high, low = target.divmod(256)
  cpu = CIRCT::Examples::CPU8::Harness.new
  cpu.load_program([
    0xa0, high, 0x2e,  # RAM[$0E] = high
    0xa0, low,  0x2f,  # RAM[$0F] = low
    0xa0, char.ord,    # ACC = character
    0x20, 0x0e, 0x0f,  # store through the pointer
    0xf0               # halt
  ])

  22.times { cpu.clock_cycle }
  [0x0e, 0x0f, target].each do |addr|
    cpu.clock_cycle
    raise 'wrong address' unless cpu.cpu.get_output(:mem_addr) == addr
  end
  raise 'missing store' unless cpu.cpu.get_output(:mem_write_en) == 1
  raise 'early store' unless cpu.read_memory(target).zero?
  cpu.clock_cycle
  raise 'wrong glyph' unless cpu.read_memory(target) == char.ord
  raise 'missing halt' unless cpu.run(3) == 2 && cpu.halted
  puts format('%s at $%04X', char, target)
end

draw(0, 0, '#')
draw(10, 10, 'X')
draw(23, 79, '!')
