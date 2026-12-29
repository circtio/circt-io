board = boot
boundaries = []
trace(board, 60) do |clock|
  next unless board.state == 2 # S_DECODE
  opcode = wire(board, :instruction_reg)
  length = wire(board, :dec_instr_length)
  addr = board.pc
  raise 'wrong instruction latch' unless opcode == board.read_memory(addr)
  boundaries << [addr, length]
  bytes = Array.new(length) { |i| format('%02X', board.read_memory(addr + i)) }
  puts format('%2d  $%04X  %s', clock, addr, bytes.join(' '))
end

expected = [
  [0x20, 2], [0x22, 1], [0x23, 2], [0x25, 1],
  [0x26, 2], [0x28, 1], [0x29, 2], [0x2b, 1], [0x2c, 1],
  [0x2d, 3], [0x35, 2], [0x37, 3], [0x3a, 1]
]
raise "instruction boundaries changed #{boundaries.inspect}" unless boundaries == expected
raise 'unexpected image length' unless checksum.length == 27
raise 'missing halt' unless board.halted
puts 'PASS 13 decoded instructions on the zero path, 27 bytes in the complete image'
