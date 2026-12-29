csr = RV::CSRFile.new
mode = RV::PrivModeReg.new
pulse(csr, rst: 1)
pulse(mode, rst: 1)
raise 'wrong reset mode' unless mode.get_output(:mode) == 3
# Present the same values as the boot stub. Read back both before returning.
pulse(csr, rst: 0, write_we: 1, write_addr: 0x300, write_data: 1 << 11)
pulse(csr, write_addr: 0x341, write_data: ENTRY + 40)
drive(csr, write_we: 0, read_addr: 0x300, read_addr2: 0x341)
mpp = (csr.get_output(:read_data) >> 11) & 3
resume = csr.get_output(:read_data2)
raise 'missed supervisor entry' unless resume == ENTRY + 40 && mpp == 1
return_enable = 1
pulse(mode, rst: 0, mode_we: return_enable, mode_next: mpp)
pulse(csr, write_we: 1, write_addr: 0x300, write_data: 0x80)
level = mode.get_output(:mode)
raise "mode stayed in machine, expected S (1), got #{level}" unless level == 1
pulse(mode, mode_we: 0, mode_next: 3)
raise 'ordinary instruction changed mode' unless mode.get_output(:mode) == 1

# Emulate the register inputs on a store page fault at the supervisor SB.
fault_pc = ENTRY + supervisor.index(echo[8]) * 4
pulse(csr, write_addr: 0x341, write_data: fault_pc, write_we: 1,
      write_addr2: 0x342, write_data2: 15, write_we2: 1,
      write_addr3: 0x300, write_data3: 0x800, write_we3: 1,
      write_addr4: 0x343, write_data4: 0x1000, write_we4: 1)
pulse(mode, mode_we: 1, mode_next: 3)
drive(csr, read_addr: 0x341, read_addr2: 0x342, read_addr3: 0x343, read_addr4: 0x300)
state = %i[read_data read_data2 read_data3].map { |port| csr.get_output(port) }
raise 'incomplete trap record' unless state == [ENTRY + 0x54, 15, 0x1000]
raise 'previous mode lost' unless csr.get_output(:read_data4) == 0x800
raise 'wrong trap mode' unless mode.get_output(:mode) == 3
puts 'PASS  saved mepc 0x%08x, mcause %d, mtval 0x%08x' % state
