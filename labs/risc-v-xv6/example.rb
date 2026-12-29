require 'circt/examples/riscv'

rv = CIRCT::Examples::RISCV
tlb = rv::Sv32Tlb.new
uart = rv::Uart.new

def pulse(chip, **inputs)
  inputs.each { |pin, value| chip.set_input(pin, value) }
  [0, 1].each do |level|
    chip.set_input(:clk, level)
    chip.propagate
  end
end

pulse(tlb, rst: 1)
pulse(uart, rst: 1)
# Fill a TLB entry from the writable leaf used in the lab.
va = 0x1000
pte = 0x0400_0007
vpn = va >> 12
pulse(tlb, rst: 0, fill_en: 1, fill_root_ppn: 1, fill_vpn: vpn,
      fill_ppn: pte >> 10, fill_perm_r: pte[1], fill_perm_w: pte[2])
pulse(tlb, fill_en: 0, lookup_en: 1, lookup_root_ppn: 1, lookup_vpn: vpn)
raise 'miss' unless tlb.get_output(:hit) == 1
raise 'read only' unless tlb.get_output(:perm_w) == 1

pa = (tlb.get_output(:ppn) << 12) | (va & 0xfff)
raise 'wrong device' unless pa == rv::Uart::BASE_ADDR
pulse(uart, rst: 0, addr: pa, funct3: rv::Funct3::BYTE,
      mem_write: 1, write_data: 'Y'.ord)
raise 'missing byte' unless uart.get_output(:tx_valid) == 1
byte = uart.get_output(:tx_data)
raise 'wrong byte' unless byte == 'Y'.ord
puts format('VA 0x%08x → PA 0x%08x → %c', va, pa, byte)

pulse(tlb, lookup_root_ppn: 2)
raise 'crossed address spaces' unless tlb.get_output(:hit).zero?
pulse(tlb, lookup_root_ppn: 1, flush: 1)
raise 'stale translation' unless tlb.get_output(:hit).zero?
