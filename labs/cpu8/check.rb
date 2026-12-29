# First reproduce the ambiguous case, then seed RAM with a distinct byte.
[[0xfd, 0, 0], [0xfd, 0xa5, 0], [5, 0, 8]].each do |data, before, after|
  board = boot(checksum(data: data))
  board.write_memory(0x0d, before)
  requests = []
  samples = {}
  trace(board, 60) do |clock|
    samples[clock] = board.read_memory(0x0d) if [32, 33].include?(clock)
    if pin(board, :mem_write_en) == 1 && pin(board, :mem_addr) == 0x0d
      requests << [clock, pin(board, :mem_data_out)]
    end
  end

  verdict = board.read_memory(0x0b2a).chr
  puts format('RAM $%02X → $%02X, verdict %s, requests %s',
              samples[32], samples[33], verdict, requests.inspect)
  raise 'verdict' unless verdict == (after.zero? ? 'Y' : 'N')
  raise "sum write #{requests.inspect}" unless requests == [[32, after]]
  raise 'RAM timing' unless samples == { 32 => before, 33 => after }
  raise 'program did not halt' unless board.halted
end
puts 'PASS exactly one store to $000D per run, including $00 written over $00'
