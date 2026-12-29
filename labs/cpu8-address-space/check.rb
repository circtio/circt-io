# The harness resets the hardware before the loader selects an entry point.
blank = CIRCT::Examples::CPU8::Harness.new
check('PC after hardware reset', blank.pc, 0)

bytes = program
board = boot(bytes)
check('entry PC', board.pc, 0xfffe)
check('initial state', board.state, 0)
check('initial read', board.cpu.get_output(:mem_read_en), 0)
check('initial write', board.cpu.get_output(:mem_write_en), 0)

# Use literal addresses here so a loader boundary error cannot also move the test.
{ 0xfffe => 0xa0, 0xffff => 0x2a, 0x0000 => 0x2e, 0x0001 => 0xf0 }.each do |addr, byte|
  actual = board.read_memory(addr)
  puts format('$%04X  %02X', addr, actual)
  check(format('image at $%04X', addr), actual, byte)
end
check('initial destination', board.read_memory(0x0e), 0)

earlier = boot(bytes, entry: 0xfffd)
check('relocated STA', earlier.read_memory(0xffff), 0x2e)
check('relocated HLT', earlier.read_memory(0), 0xf0)
check('unused address', earlier.read_memory(1), 0)
puts 'PASS reset, entry PC and wrapping image at both placements'
