imm = RV::ImmGen.new
decoder = RV::Decoder.new
alu = RV::ALU.new
uart = RV::Uart.new
pulse(uart, rst: 1)
drive(imm, inst: echo[1])
drive(decoder, inst: echo[1])
offset = imm.get_output(:imm)
drive(alu, a: UART, b: offset, op: decoder.get_output(:alu_op))
address = alu.get_output(:result)
drive(uart, rst: 0, addr: address, mem_read: decoder.get_output(:mem_read),
      funct3: decoder.get_output(:funct3))
idle = uart.get_output(:read_data)
raise format('wrong idle status at 0x%08x, expected 0x60, got 0x%02x', address, idle) unless idle == 0x60
pulse(uart, rx_valid: 1, rx_data: 0xff)
raise 'missing receive flag' unless uart.get_output(:read_data) == 0x61
pulse(uart, rx_valid: 0)
raise 'status read consumed input' unless uart.get_output(:read_data) == 0x61

# Compare load widths without clocking a destructive buffer read.
drive(uart, addr: UART, clk: 0, funct3: RV::Funct3::BYTE)
raise 'signed byte lost sign' unless uart.get_output(:read_data) == 0xffff_ffff
drive(uart, funct3: RV::Funct3::BYTE_U)
raise 'unsigned byte gained sign' unless uart.get_output(:read_data) == 255
puts 'PASS  LSR 0x60 then 0x61, LB 0xffffffff and LBU 0x000000ff'
