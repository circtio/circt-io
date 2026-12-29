# The third row uses a nonzero sentinel to make a store of zero visible.
[[0x2a, 0x0e, 0], [0xff, 0x0d, 0], [0, 0x0e, 0xa5], [0, 0x0d, 0]].each do |value, addr, prior|
  board = boot(program(immediate: value, destination: addr))
  board.write_memory(addr, prior)
  7.times { board.clock_cycle }

  check('accumulator', board.acc, value)
  check('zero flag', board.zero_flag, value.zero?)
  pins = %i[mem_read_en mem_write_en mem_addr mem_data_out]
  request = pins.map { |pin| board.cpu.get_output(pin) }
  check('store request', request, [0, 1, addr, value])
  check('memory before service', board.read_memory(addr), prior)

  board.clock_cycle
  check('write released', board.cpu.get_output(:mem_write_en), 0)
  check('memory after service', board.read_memory(addr), value)
  neighbor = addr == 0x0e ? 0x0d : 0x0e
  check('neighbor', board.read_memory(neighbor), 0)
  puts format('RAM[$%02X]  $%02X -> $%02X', addr, prior, value)
end

# The two-byte direct STA can select any address in the first 256 bytes.
extended = boot([0xa0, 0x2a, 0x21, 0xce, 0xf0])
7.times { extended.clock_cycle }
check('address byte read', extended.cpu.get_output(:mem_read_en), 1)
check('address byte location', extended.cpu.get_output(:mem_addr), 1)
extended.clock_cycle
check('extended destination', extended.cpu.get_output(:mem_addr), 0xce)
check('extended write', extended.cpu.get_output(:mem_write_en), 1)
extended.clock_cycle
check('extended result', extended.read_memory(0xce), 0x2a)
check('low nibble alone', extended.read_memory(0x0e), 0)
puts 'PASS four short stores and one two-byte direct store'
