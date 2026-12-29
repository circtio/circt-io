# Supply each byte for a full machine cycle, even if PC has already changed.
cpu = reset_cpu
bytes = BOOT.first(3)
reads = []
bytes.each_with_index do |byte, index|
  4.times do |phase|
    edge(cpu, data_in: byte)
    if phase == 1
      reads << read_pins(cpu, :debug_m_cycle, :debug_t_state, :addr_bus, :rd_n)
      raise 'opcode changed' unless cpu.get_output(:debug_ir) == 0x21
    end
  end
  raise 'PC did not advance' unless cpu.get_output(:debug_pc) == index + 1
end
raise 'read outside T3' unless reads == [[1, 3, 0, 0], [2, 3, 1, 0], [3, 3, 2, 0]]
raise 'bad byte order' unless read_pins(cpu, :debug_h, :debug_l) == [0x80, 0]
puts 'PASS · three reads in twelve T-states loaded HL with $8000.'
