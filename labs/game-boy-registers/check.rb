# Run just the first iteration for three counter values.
def decrement(start)
  cpu = reset_cpu
  # The store at $0007 uses a second cycle to write (HL). Ignore input then.
  bytes = BOOT.first(8) + [0, BOOT.fetch(8)]
  bytes[4] = start
  before = nil
  bytes.each_with_index do |byte, cycle|
    4.times do |phase|
      edge(cpu, data_in: byte) do
        if cycle == 9 && phase == 2
          cpu.propagate # Let the decode and ALU settle with the clock still low.
          before = read_pins(cpu, :debug_b, :debug_alu_result)
        end
      end
    end
  end
  [before, read_pins(cpu, :debug_b, :debug_f)]
end

vectors = [[0x10, 0x0f, 0x60], [1, 0, 0xc0], [0, 0xff, 0x60]]
vectors.each do |start, result, flags|
  observed = decrement(start)
  raise 'wrong decrement or flags' unless observed == [[start, result], [result, flags]]
end
puts 'PASS · DEC B handles a low-nibble borrow, zero and eight-bit wrap.'
