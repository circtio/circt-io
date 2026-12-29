require 'circt/examples/apple2'

chip = CIRCT::Examples::Apple2::CPU6502
entry = chip::OPCODE_TABLE.fetch(0x9d)
[chip::OPC_ABSOLUTE, chip::OPC_INDEX_X,
 chip::OPC_WRITE, chip::OPC_IN_A].each do |bit|
  raise "missing control bit #{bit}" unless entry[bit] == 1
end

cpu = chip.new('cpu').cache_combinational_behavior!
ram = Array.new(65_536, 0)
ram[0xfffc, 2] = [0x00, 0x02] # reset vector
ram[0x0200, 10] = [
  0x2c, 0x51, 0xc0,  # BIT $C051
  0xa2, 0x27,        # LDX immediate
  0xa9, 0xaa,        # LDA immediate
  0x9d, 0x00, 0x04   # STA $0400,X
]
[:enable, :irq_n, :nmi_n, :so_n].each { |pin| cpu.set_input(pin, 1) }

store = nil
32.times do |tick|
  cpu.set_input(:reset, tick.zero? ? 1 : 0)
  cpu.set_input(:clk, 0)
  cpu.propagate
  addr = cpu.get_output(:addr)
  cpu.set_input(:di, ram.fetch(addr))
  cpu.propagate

  if cpu.get_output(:we) == 1
    store = [addr, cpu.get_output(:do_out), cpu.get_output(:debug_pc)]
  end
  cpu.set_input(:clk, 1)
  cpu.propagate
  break if store
end

raise 'wrong store' unless store == [0x0427, 0xaa, 0x020a]
ram[store[0]] = store[1]
puts format('$%02X written to $%04X', ram[0x0427], store[0])
