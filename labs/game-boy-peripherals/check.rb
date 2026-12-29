# Program TMA, TIMA and TAC in three successive enabled cycles.
timer = device(DMG::Timer, ce: 1, cpu_sel: 1)
edge(timer, :clk_sys, reset: 1)
[[2, 0xbc], [1, 0xff], [3, 5]].each do |reg, byte|
  edge(timer, :clk_sys, reset: 0, cpu_wr: 1, cpu_addr: reg, cpu_di: byte)
end
observed = Array.new(11) do
  edge(timer, :clk_sys, cpu_wr: 0, cpu_addr: 1)
  read_pins(timer, :cpu_do, :irq)
end
expected = [[0xff, 0]] * 5 + [[0, 0]] * 4 + [[0xbc, 1], [0xbc, 0]]
raise 'timer reload delay' unless observed == expected

# Use an external peer on the isolated Link component.
link = device(DMG::Link, ce: 1)
edge(link, :clk_sys, rst: 1)
edge(link, :clk_sys, rst: 0, cpu_wr_n: 0, sel_sb: 1, sb_in: 0xa5)
edge(link, :clk_sys, sel_sb: 0, sel_sc: 1, sc_start_in: 1, sc_int_clock_in: 0)
sent = 0
7.downto(0) do |bit|
  edge(link, :clk_sys, sel_sc: 0, cpu_wr_n: 1, serial_clk_in: 1)
  sent = (sent << 1) | link.get_output(:serial_data_out)
  edge(link, :clk_sys, serial_clk_in: 0, serial_data_in: 0x36[bit])
end
raise 'outgoing order' unless sent == 0xa5
raise 'serial completion' unless read_pins(link, :sb, :serial_irq, :sc_start) == [0x36, 1, 0]
puts 'PASS · timer reloaded after four cycles. The link exchanged $A5 for $36.'

# Check the signed nine-bit DAC transfer function at the sign boundary.
dac = device(DMG::AudioDac, ce: 1, active: 1, remove_pops: 0)
edge(dac, reset: 1)
levels = [0, 7, 8, 15].map do |sample|
  edge(dac, reset: 0, sample: sample)
  raw = dac.get_output(:level)
  raw >= 256 ? raw - 512 : raw
end
raise 'DAC polarity' unless levels == [224, 0, -32, -256]
puts 'PASS · four DAC codes produced the expected signed levels.'
