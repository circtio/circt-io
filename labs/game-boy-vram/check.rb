# Drive the CPU's address and data into port A. Keep the LCD off.
cpu = reset_cpu
ram = device(DMG::DPRAM)
writes = []
408.times do |dot|
  break if cpu.get_output(:debug_pc) == 0x000b && cpu.get_output(:debug_b).zero?
  address, value, wr_n = read_pins(cpu, :addr_bus, :data_out, :wr_n)
  if wr_n.zero?
    raise 'store outside VRAM' unless (0x8000...0xa000).cover?(address)
    writes << [dot, address]
    edge(ram, :clock_a, wren_a: 1, address_a: address & 0x1fff, data_a: value)
  end
  edge(cpu, data_in: BOOT.fetch(address, 0))
end
expected = 16.times.flat_map do |i|
  [33, 34].map { |t| [t + 24 * i, 0x8000 + i] }
end
raise 'tile store sequence' unless writes == expected

# Port B supplies the PPU. Verify the whole tile plus the next byte.
bytes = 17.times.map do |address|
  edge(ram, :clock_b, wren_a: 0, address_b: address)
  ram.get_output(:q_b)
end
raise 'bad tile data' unless bytes == [0x55] * 16 + [0]
puts 'PASS · sixteen two-dot writes appeared on the video port. Byte 17 is intact.'
