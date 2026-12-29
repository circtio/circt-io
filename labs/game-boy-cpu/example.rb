require 'circt/examples/gameboy'

cpu = CIRCT::Examples::GameBoy::SM83.new
cpu.cache_combinational_behavior!(static_expressions: true)
%i[clken wait_n int_n nmi_n busrq_n].each do |pin|
  cpu.set_input(pin, 1)
end

tick = lambda do |byte|
  cpu.set_input(:data_in, byte)
  [0, 1].each do |level|
    cpu.set_input(:clk, level)
    cpu.propagate
  end
end

cpu.set_input(:reset_n, 0)
tick.call(0)
cpu.set_input(:reset_n, 1)

# LD HL,$FF44 then LD A,(HL). Each byte gets one machine cycle.
[0x21, 0x44, 0xff, 0x7e].each do |byte|
  4.times { tick.call(byte) }
end

# Change the line counter while the read is in flight.
2.times { tick.call(152) }
pins = %i[debug_m_cycle debug_t_state addr_bus rd_n]
sample = pins.map { |pin| cpu.get_output(pin) }
raise 'wrong read phase' unless sample == [2, 3, 0xff44, 0]

tick.call(153)  # T3, last valid value
tick.call(0xff) # T4, released bus
acc = cpu.get_output(:debug_acc)
raise 'wrong sampling edge' unless acc == 153
puts "M2 T3 read $FF44, A = #{acc}"
