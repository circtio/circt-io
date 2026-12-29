# Resolve the target from the external vector. Check after reset has fallen.
vector = 0x0200
reads = {}
run_board(ECHO, ticks: 54, scans: [], entry: vector) do |t, board, memory|
  if [17, 31, 45].include?(t)
    address = board.get_output(:ram_addr)
    reads[t] = [address, memory[address]]
    raise 'write during reset sequence' unless board.get_output(:ram_we).zero?
  end
  if t == 45
    raise 'unexpected entry address' unless reads[45].first == ENTRY
    lo, hi = reads.values_at(17, 31)
    raise 'vector read order' unless [lo.first, hi.first] == [0xfffc, 0xfffd]
    raise 'vector value' unless (lo.last | (hi.last << 8)) == ENTRY
  end
  next unless t == 54

  raise 'first instruction' unless board.get_output(:opcode_debug) == 0x2c
  raise 'entry PC' unless board.get_output(:pc_debug) == ENTRY
end
puts 'PASS ' + reads.map { |t, (a, d)| format('t%d $%04X=$%02X', t, a, d) }.join('  ')
