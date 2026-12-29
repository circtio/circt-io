require 'circt/examples/cpu8'

[5, 253].each do |lhs|
  cpu = CIRCT::Examples::CPU8::Harness.new
  cpu.load_program([
    0xa0, lhs, 0x2e,  # Load lhs, save in $0E
    0xa0, 3,   0x3e,  # Load 3, add [$0E]
    0x2f, 0xf0         # Store at $0F, halt
  ], 0x20)
  cpu.pc = 0x20

  writes = []
  sum = (lhs + 3) & 0xff
  1.upto(21) do |clock|
    cpu.clock_cycle
    if cpu.cpu.get_output(:mem_write_en) == 1
      addr = cpu.cpu.get_output(:mem_addr)
      byte = cpu.cpu.get_output(:mem_data_out)
      writes << [clock, addr, byte]
    end

    if clock == 16
      raise 'wrong accumulator' unless cpu.acc == sum
      raise 'early write' unless cpu.read_memory(15).zero?
    end
    raise 'early halt' if cpu.halted && clock < 21
  end

  expected = [[7, 14, lhs], [18, 15, sum]]
  raise 'bus trace failed' unless writes == expected
  raise 'wrong RAM' unless cpu.read_memory(15) == sum
  raise 'missing halt' unless cpu.halted
  puts "clock, address, data = #{writes.inspect}"
end
