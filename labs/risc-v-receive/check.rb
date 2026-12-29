uart = RV::Uart.new
pulse(uart, rst: 1)
buffer = UART
status = UART + RV::Uart::REG_LSR
pulse(uart, rst: 0, addr: status, mem_read: 1, funct3: RV::Funct3::BYTE_U,
      rx_valid: 1, rx_data: 0)
raise 'lost NUL' unless uart.get_output(:rx_accept) == 1
raise 'NUL looked empty' unless uart.get_output(:read_data) == 0x61

# The producer keeps presenting B until the receiver acknowledges it.
pulse(uart, rx_data: 66)
raise 'overwrote unread byte' unless uart.get_output(:rx_accept).zero?
pulse(uart, addr: buffer)
first_byte = uart.get_output(:read_data)
raise format('first byte changed, expected 0x00, got 0x%02x', first_byte) unless first_byte.zero?
raise 'accepted on pop edge' unless uart.get_output(:rx_accept).zero?
pulse(uart, addr: status)
raise 'retry rejected' unless uart.get_output(:rx_accept) == 1
pulse(uart, addr: buffer, rx_valid: 0)
raise 'second byte lost' unless uart.get_output(:read_data) == 66
pulse(uart, addr: status)
raise 'receiver still full' unless uart.get_output(:read_data) == 0x60
puts 'PASS  accepted 0x00 and 0x42 in order, receiver empty'
