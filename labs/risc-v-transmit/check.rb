uart = RV::Uart.new
pulse(uart, rst: 1)
def write_byte(uart, offset, value)
  pulse(uart, rst: 0, mem_write: 1, funct3: RV::Funct3::BYTE,
        addr: UART + offset, write_data: value)
  uart.get_output(:tx_valid)
end

# With DLAB set, offset zero is the low divisor latch.
write_byte(uart, RV::Uart::REG_LCR, 0x83)
raise 'divisor leaked to TX' unless write_byte(uart, 0, 3).zero?
drive(uart, mem_write: 0, mem_read: 1)
raise 'bad divisor' unless uart.get_output(:read_data) == 3
drive(uart, mem_read: 0)
line_control = 3
write_byte(uart, RV::Uart::REG_LCR, line_control)

sent = []
[0x141, 0x41, 0].each do |value|
  sent << uart.get_output(:tx_data) if write_byte(uart, 0, value) == 1
end
raise "wrong transmit events, expected [65, 65, 0], got #{sent.inspect}" unless sent == [65, 65, 0]
pulse(uart, mem_write: 0)
raise 'unrequested byte' unless uart.get_output(:tx_valid).zero?
puts "PASS  transmitted #{sent.inspect}, no event on idle clock"
