board = boot
board.clock_cycle
check('read address', board.cpu.get_output(:mem_addr), 0xfffe)
check('read request', board.cpu.get_output(:mem_read_en), 1)
check('instruction enable', wire(board, :ctrl_instr_latch_en), 1)
check('before capture', wire(board, :instruction_reg), 0)

board.clock_cycle
check('opcode after capture', wire(board, :instruction_reg), 0xa0)
check('instruction enable after capture', wire(board, :ctrl_instr_latch_en), 0)

2.times { board.clock_cycle }
check('opcode during execute', wire(board, :instruction_reg), 0xa0)
check('immediate during execute', wire(board, :operand_lo), 0x2a)

# Exercise the same register class in isolation. Change just one input at a time.
ir = CIRCT::HDL::Register.new('ir', width: 8)
drive(ir, clk: 0, rst: 0, en: 1, d: 0xa0)
drive(ir, clk: 1)
check('rising edge', ir.get_output(:q), 0xa0)
drive(ir, d: 0x2a)
check('held high', ir.get_output(:q), 0xa0)
drive(ir, clk: 0)
check('falling edge', ir.get_output(:q), 0xa0)
drive(ir, en: 0)
drive(ir, clk: 1)
check('disabled edge', ir.get_output(:q), 0xa0)
drive(ir, clk: 0, en: 1)
drive(ir, clk: 1)
check('enabled edge', ir.get_output(:q), 0x2a)
puts 'PASS CPU8 fetch and enabled, disabled, held and falling register inputs'
