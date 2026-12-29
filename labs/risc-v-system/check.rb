# Sparse storage preserves all 32 address bits without allocating 4 GiB.
memory = RV::Memory.new(size: 1 << 32, sparse: true)
start = ENTRY
memory.load_program(echo, start)
first = (0...4).map { |lane| memory.read_byte(ENTRY + lane) }
raise "wrong bytes at entry, expected b7 05 00 10, read #{first.pack('C*').unpack1('H*')}" unless first == [0xb7, 0x05, 0x00, 0x10]
raise 'aliased address zero' unless memory.read_word(0).zero?

# Check the clocked PC with its own reset value, then install the entry.
pc = RV::ProgramCounter.new
pulse(pc, rst: 1)
raise 'unexpected reset value' unless pc.get_output(:pc).zero?
pulse(pc, rst: 0, pc_we: 1, pc_next: ENTRY)
pulse(pc, pc_we: 0, pc_next: 0)
raise 'lost entry' unless pc.get_output(:pc) == ENTRY

echo.each_with_index do |word, index|
  address = pc.get_output(:pc)
  drive(memory, addr: address, mem_read: 1, funct3: RV::Funct3::WORD)
  raise "bad instruction at index #{index}" unless memory.get_output(:read_data) == word
  pulse(pc, pc_we: 1, pc_next: address + 4)
end
puts "PASS  #{echo.size} words loaded at 0x%08x, first word 0x%08x" % [ENTRY, first.pack('C*').unpack1('V')]
