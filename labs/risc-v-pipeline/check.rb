pipe = RV::Pipeline
hazard = pipe::HazardUnit.new
forward = pipe::ForwardingUnit.new
front = pipe::IF_ID_Reg.new
load, mask, compare = echo[1, 3]
producer = (load >> 7) & 31
source = (mask >> 15) & 31
pulse(front, inst_in: mask, pc_in: ENTRY + 8)
# The LBU is in EX, ANDI in ID and BEQ in IF.
load_in_ex = 1
drive(hazard, ex_mem_read: load_in_ex, ex_rd_addr: producer, id_rs1_addr: source)
hold = hazard.get_output(:stall)
raise "missing load-use stall, expected stall=1, got #{hold}" unless hold == 1
raise 'EX must receive a bubble' unless hazard.get_output(:flush_id_ex) == 1
pulse(front, inst_in: compare, stall: hazard.get_output(:stall),
      flush: hazard.get_output(:flush_if_id))
raise 'mask escaped the hold' unless front.get_output(:inst_out) == mask

# If an older instruction redirects control, discard the held instruction.
drive(hazard, branch_taken: 1)
raise 'redirect blocked' unless hazard.get_output(:stall).zero?
pulse(front, stall: hazard.get_output(:stall), flush: hazard.get_output(:flush_if_id))
raise 'consumer survived redirect' unless front.get_output(:inst_out).zero?

# Isolate forwarding selection, including two writes to x1 in flight.
drive(forward, ex_rs1_addr: 1, mem_rd_addr: 1, mem_reg_write: 1,
      wb_rd_addr: 1, wb_reg_write: 1)
raise 'older write won' unless forward.get_output(:forward_a) == 1
drive(forward, mem_reg_write: 0)
raise 'lost WB result' unless forward.get_output(:forward_a) == 2
drive(forward, ex_rs1_addr: 0, wb_rd_addr: 0)
raise 'forwarded x0' unless forward.get_output(:forward_a).zero?
puts 'PASS  held ANDI, redirected through a bubble, selected MEM then WB'

# Optional, from a workspace with the native IR interpreter installed.
if ARGV.delete('--cores')
  require 'circt/sim/rust'
  require 'circt/examples/riscv/hdl/ir_harness'
  require 'circt/examples/riscv/hdl/pipeline/ir_harness'
  boards = [RV::IRHarness.new(backend: :interpreter),
            RV::Pipeline::IRHarness.new('pipeline_echo', backend: :interpreter)]
  boards.each_with_index do |board, index|
    board.load_program(echo, 0) # Both harnesses start at zero. Branches are PC-relative.
    board.reset!
    signals = %w[debug_pc data_addr data_re data_rdata data_we data_wdata]
    signals += %w[id_pc ex_pc stall forward_a flush_id_ex flush_if_id] if index == 1
    puts [board.class.name, *signals].join(' ')
    samples = (0..24).map do |clock|
      pins = signals.to_h { |name| [name, board.sim.peek(name)] }
      puts '%2d  %s' % [clock, pins.values.map { |v| '%x' % v }.join(' ')]
      sample = pins.merge('tx' => board.uart_tx_bytes.dup)
      board.uart_receive_byte(65) if clock == 4
      board.clock_cycle
      sample
    end
    writes = samples.each_index.select { |t| samples[t]['data_we'] == 1 }
    edge = [14, 19].fetch(index)
    raise 'unexpected store schedule' unless writes == [edge]
    raise 'wrong MMIO transfer' unless samples[edge].values_at('data_addr', 'data_wdata') == [UART, 65]
    raise 'early TX' unless samples[edge]['tx'].empty?
    raise 'lost TX' unless samples[edge + 1]['tx'] == [65] && samples.last['tx'] == [65]
    next if index.zero?

    raise 'missed hold' unless samples[3].values_at('id_pc', 'ex_pc', 'stall') == [8, 4, 1]
    raise 'missing bypass' unless samples[5]['forward_a'] == 2 && samples[6]['forward_a'] == 1
    raise 'missed flush' unless samples[6].values_at('flush_id_ex', 'flush_if_id') == [1, 1]
  end
  puts 'PASS  identical UART byte after 15 single-cycle or 20 pipeline clocks'
end
